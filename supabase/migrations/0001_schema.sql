-- ============================================================================
--  0001_schema.sql — tables, business rules (triggers) and RPC functions.
--  Single gym. Roles: super_admin, gym_owner, receptionist, member.
--  Run order: 0001 → 0002 → 0003.  Safe to read top to bottom.
--
--  Security model in one paragraph:
--    * Row Level Security (0002) decides WHO can see / touch which rows.
--    * Triggers in this file decide WHAT changes are legal, no matter who asks
--      (e.g. an invoice can only become "paid" through a recorded payment, a
--      payment can never be edited, role changes follow a strict hierarchy).
--    * Helper functions live in the "private" schema, which the API never
--      exposes. Only a few RPC functions live in "public" (check-in etc.).
--    * auth.uid() IS NULL means a trusted server context (service-role key or
--      the SQL editor). Browser users always carry a JWT, so auth.uid() is set.
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------- enums -----
create type public.user_role         as enum ('super_admin', 'gym_owner', 'receptionist', 'member');
create type public.account_status    as enum ('active', 'suspended');
create type public.membership_status as enum ('pending', 'active', 'expired', 'suspended', 'cancelled');
create type public.invoice_status    as enum ('pending', 'paid', 'void');
create type public.payment_method    as enum ('cash', 'bank_transfer', 'card', 'other');
create type public.request_type      as enum ('renewal', 'cancellation');
create type public.request_status    as enum ('pending', 'approved', 'rejected');
create type public.visitor_kind      as enum ('walk_in', 'trial', 'tour');
create type public.visitor_status    as enum ('new', 'booked', 'attended', 'no_show', 'converted', 'not_interested');
create type public.checkin_method    as enum ('qr', 'manual');

-- ------------------------------------------------------------ sequences -----
create sequence private.member_code_seq start 1;
create sequence private.invoice_no_seq  start 1;

-- ================================================================ TABLES =====

-- One row only (id is always true). Gym-wide settings.
create table public.gym_settings (
  id                    boolean primary key default true check (id),
  name                  text not null default 'FitCore Gym',
  phone                 text,
  email                 text,
  address               text,
  timezone              text not null default 'Asia/Karachi',
  currency              text not null default 'PKR',
  renewal_reminder_days integer not null default 7 check (renewal_reminder_days between 0 and 60),
  updated_at            timestamptz not null default now()
);
insert into public.gym_settings (id) values (true);

-- One profile per login (auth.users). Created automatically on sign-up.
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  role       public.user_role not null default 'member',
  status     public.account_status not null default 'active',
  full_name  text not null default '' check (char_length(full_name) <= 120),
  email      text,
  phone      text check (phone is null or char_length(phone) <= 30),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The people who train here. A member may exist before they ever log in
-- (profile_id stays null until the member portal is activated for them).
create table public.members (
  id                      uuid primary key default gen_random_uuid(),
  profile_id              uuid unique references public.profiles (id) on delete set null,
  member_code             text not null default '' unique,           -- M-000001, set by trigger
  qr_token                uuid not null default gen_random_uuid() unique, -- secret behind the QR pass
  full_name               text not null check (char_length(full_name) between 1 and 120),
  phone                   text not null check (char_length(phone) between 5 and 30),
  email                   text check (email is null or char_length(email) <= 254),
  gender                  text check (gender in ('male', 'female', 'other')),
  date_of_birth           date check (date_of_birth is null or date_of_birth <= current_date),
  address                 text check (address is null or char_length(address) <= 500),
  emergency_contact_name  text check (emergency_contact_name is null or char_length(emergency_contact_name) <= 120),
  emergency_contact_phone text check (emergency_contact_phone is null or char_length(emergency_contact_phone) <= 30),
  fitness_goals           text check (fitness_goals is null or char_length(fitness_goals) <= 1000),
  photo_path              text,   -- path inside the private "member-files" bucket
  id_document_path        text,   -- path inside the private "member-files" bucket
  terms_accepted_at       timestamptz,
  notes                   text check (notes is null or char_length(notes) <= 2000),
  is_archived             boolean not null default false,  -- "mark inactive, retain records"
  created_by              uuid references public.profiles (id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index members_full_name_idx on public.members (lower(full_name));
create index members_phone_idx     on public.members (phone);

create table public.packages (
  id            uuid primary key default gen_random_uuid(),
  name          text not null unique check (char_length(name) between 1 and 80),
  description   text check (description is null or char_length(description) <= 500),
  duration_days integer not null check (duration_days between 1 and 1830),
  price         numeric(12, 2) not null check (price >= 0),
  is_active     boolean not null default true,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- A membership is one purchased period. Renewals create a new row.
create table public.memberships (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.members (id) on delete restrict,
  package_id uuid not null references public.packages (id) on delete restrict,
  status     public.membership_status not null default 'pending',
  start_date date,
  end_date   date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint memberships_dates_chk check (end_date is null or start_date is null or end_date >= start_date),
  constraint memberships_dates_set_chk check (status in ('pending', 'cancelled') or (start_date is not null and end_date is not null))
);
create index memberships_member_idx on public.memberships (member_id, status, end_date);
create index memberships_end_idx    on public.memberships (end_date) where status = 'active';

create table public.invoices (
  id            uuid primary key default gen_random_uuid(),
  invoice_no    text not null default '' unique,                -- INV-000001, set by trigger
  member_id     uuid not null references public.members (id) on delete restrict,
  membership_id uuid references public.memberships (id) on delete restrict,
  description   text not null check (char_length(description) between 1 and 300),
  amount        numeric(12, 2) not null check (amount > 0),
  discount      numeric(12, 2) not null default 0 check (discount >= 0),
  total         numeric(12, 2) generated always as (amount - discount) stored,
  status        public.invoice_status not null default 'pending',
  due_date      date,
  notes         text check (notes is null or char_length(notes) <= 1000),
  paid_at       timestamptz,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint invoices_discount_chk check (discount < amount)
);
create index invoices_member_idx on public.invoices (member_id, status);

-- Payments are a ledger: insert only, never edited or deleted.
create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete restrict,
  amount      numeric(12, 2) not null check (amount > 0),
  method      public.payment_method not null,
  reference   text check (reference is null or char_length(reference) <= 120),
  note        text check (note is null or char_length(note) <= 500),
  received_by uuid references public.profiles (id) on delete restrict,
  received_at timestamptz not null default now(),
  created_at  timestamptz not null default now()
);
create index payments_invoice_idx on public.payments (invoice_id);
create index payments_received_idx on public.payments (received_at);

-- Every check-in attempt, allowed or denied.
create table public.attendance (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references public.members (id) on delete restrict,
  attended_on   date not null,
  checked_in_at timestamptz not null default now(),
  method        public.checkin_method not null,
  allowed       boolean not null,
  deny_reason   text,
  recorded_by   uuid references public.profiles (id) on delete set null
);
create unique index attendance_one_visit_per_day on public.attendance (member_id, attended_on) where allowed;
create index attendance_day_idx on public.attendance (attended_on);

-- Member asks to renew or cancel; the owner reviews.
create table public.membership_requests (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references public.members (id) on delete restrict,
  membership_id uuid references public.memberships (id) on delete restrict,
  type          public.request_type not null,
  status        public.request_status not null default 'pending',
  reason        text check (reason is null or char_length(reason) <= 1000),
  review_note   text check (review_note is null or char_length(review_note) <= 1000),
  reviewed_by   uuid references public.profiles (id) on delete set null,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index membership_requests_status_idx on public.membership_requests (status, created_at);

-- Walk-ins, trials and tours (potential members).
create table public.visitors (
  id           uuid primary key default gen_random_uuid(),
  full_name    text not null check (char_length(full_name) between 1 and 120),
  phone        text not null check (char_length(phone) between 5 and 30),
  email        text check (email is null or char_length(email) <= 254),
  kind         public.visitor_kind not null default 'walk_in',
  status       public.visitor_status not null default 'new',
  source       text check (source is null or char_length(source) <= 80),
  goals        text check (goals is null or char_length(goals) <= 1000),
  scheduled_at timestamptz,
  notes        text check (notes is null or char_length(notes) <= 2000),
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Append-only history of who changed what.
create table public.audit_logs (
  id         bigint generated always as identity primary key,
  actor_id   uuid,            -- no foreign key on purpose: history must outlive users
  actor_role public.user_role,
  action     text not null,   -- INSERT / UPDATE / DELETE
  table_name text not null,
  record_id  text,
  old_data   jsonb,
  new_data   jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_table_idx   on public.audit_logs (table_name, record_id);

-- ====================================================== HELPER FUNCTIONS =====
-- All SECURITY DEFINER + empty search_path so they cannot be hijacked.

-- Today's date in the gym's own time zone.
create function private.today() returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce((select timezone from public.gym_settings limit 1), 'UTC'))::date
$$;

-- Role of the logged-in user, or NULL when not logged in / account suspended.
create function private.current_user_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and status = 'active'
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_user_role() in ('super_admin', 'gym_owner'), false)
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_user_role() in ('super_admin', 'gym_owner', 'receptionist'), false)
$$;

-- The members row that belongs to the logged-in (active) user.
create function private.my_member_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id
  from public.members m
  join public.profiles p on p.id = m.profile_id
  where p.id = (select auth.uid()) and p.status = 'active'
$$;

-- ============================================================== TRIGGERS =====

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- New login → matching profile. The role ALWAYS starts as "member": anything
-- sent from the browser (user metadata) is never trusted for permissions.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---- profiles: nobody can raise their own role; owners cannot create owners
create function private.profiles_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_caller      uuid := (select auth.uid());
  v_caller_role public.user_role;
begin
  if new.id is distinct from old.id then
    raise exception 'profile id cannot change' using errcode = '42501';
  end if;

  if (new.role is distinct from old.role or new.status is distinct from old.status) and v_caller is not null then
    v_caller_role := private.current_user_role();
    if v_caller = old.id then
      raise exception 'you cannot change your own role or status' using errcode = '42501';
    elsif v_caller_role = 'super_admin' then
      null; -- may manage everyone
    elsif v_caller_role = 'gym_owner' then
      if old.role in ('super_admin', 'gym_owner') or new.role in ('super_admin', 'gym_owner') then
        raise exception 'only a super admin can manage owners and super admins' using errcode = '42501';
      end if;
    else
      raise exception 'not allowed to change roles' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function private.profiles_guard();

-- ---- members
create function private.members_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := (select auth.uid());
  -- the only columns a member may edit about themselves
  v_self_cols constant text[] := array['phone', 'email', 'address', 'emergency_contact_name',
                                       'emergency_contact_phone', 'fitness_goals', 'updated_at'];
begin
  if tg_op = 'INSERT' then
    new.member_code := 'M-' || lpad(nextval('private.member_code_seq')::text, 6, '0');
    new.qr_token    := gen_random_uuid();
    if v_caller is not null then
      new.created_by := v_caller;
      if not private.is_admin() then new.profile_id := null; end if;
    end if;
    return new;
  end if;

  -- UPDATE
  if new.id is distinct from old.id
     or new.member_code is distinct from old.member_code
     or new.created_at is distinct from old.created_at
     or new.created_by is distinct from old.created_by then
    raise exception 'member id, code and creation info are read-only' using errcode = '42501';
  end if;

  -- the QR secret changes only through public.rotate_qr_token()
  if new.qr_token is distinct from old.qr_token
     and coalesce(current_setting('app.allow_qr_rotation', true), '') <> 'on' then
    raise exception 'use rotate_qr_token() to issue a new QR pass' using errcode = '42501';
  end if;

  if v_caller is not null then
    if new.profile_id is distinct from old.profile_id and not private.is_admin() then
      raise exception 'only an owner can link a member to a login' using errcode = '42501';
    end if;
    if private.current_user_role() = 'member'
       and (to_jsonb(new) - v_self_cols) is distinct from (to_jsonb(old) - v_self_cols) then
      raise exception 'members may only edit their own contact details' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger members_guard before insert or update on public.members
  for each row execute function private.members_guard();

-- ---- memberships: activation is only possible through a fully paid invoice
create function private.memberships_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_caller   uuid := (select auth.uid());
  v_trusted  boolean := ((select auth.uid()) is null) or pg_trigger_depth() > 1; -- server or payment trigger
  v_expiring boolean;
begin
  if tg_op = 'INSERT' then
    if v_caller is not null and not v_trusted then
      new.status := 'pending'; new.start_date := null; new.end_date := null;
    end if;
    if v_caller is not null then new.created_by := v_caller; end if;
    return new;
  end if;

  if new.member_id is distinct from old.member_id
     or new.package_id is distinct from old.package_id
     or new.created_at is distinct from old.created_at
     or new.created_by is distinct from old.created_by then
    raise exception 'membership owner, package and creation info are read-only' using errcode = '42501';
  end if;

  if v_trusted then return new; end if;

  v_expiring := old.status = 'active' and new.status = 'expired' and old.end_date < private.today();

  if new.status is distinct from old.status and not v_expiring then
    if not private.is_admin() then
      raise exception 'only an owner can change a membership status' using errcode = '42501';
    end if;
    if not (
         (old.status = 'active'    and new.status = 'suspended')
      or (old.status = 'suspended' and new.status = 'active' and old.end_date >= private.today())
      or (old.status in ('pending', 'active', 'suspended') and new.status = 'cancelled')
    ) then
      raise exception 'membership cannot go from % to % (activation needs a paid invoice)', old.status, new.status
        using errcode = '42501';
    end if;
  end if;

  if (new.start_date is distinct from old.start_date or new.end_date is distinct from old.end_date)
     and not private.is_admin() then
    raise exception 'only an owner can change membership dates' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger memberships_guard before insert or update on public.memberships
  for each row execute function private.memberships_guard();

-- Starts a pending membership: new period begins today, or the day after the
-- member's current period ends (so renewals never waste paid days).
create function private.activate_membership(p_membership_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_ms    public.memberships;
  v_days  integer;
  v_start date;
begin
  select * into v_ms from public.memberships where id = p_membership_id for update;
  if not found or v_ms.status <> 'pending' then return; end if;

  select duration_days into v_days from public.packages where id = v_ms.package_id;
  select greatest(private.today(), coalesce(max(end_date) + 1, private.today()))
    into v_start
    from public.memberships
   where member_id = v_ms.member_id and id <> v_ms.id and status = 'active';

  update public.memberships
     set status = 'active', start_date = v_start, end_date = v_start + v_days - 1
   where id = v_ms.id;
end $$;

-- ---- invoices
create function private.invoices_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    new.invoice_no := 'INV-' || lpad(nextval('private.invoice_no_seq')::text, 6, '0');
    new.status     := 'pending';
    new.paid_at    := null;
    if v_caller is not null then new.created_by := v_caller; end if;
    if new.membership_id is not null and not exists (
         select 1 from public.memberships where id = new.membership_id and member_id = new.member_id) then
      raise exception 'membership does not belong to this member' using errcode = '23514';
    end if;
    return new;
  end if;

  -- UPDATE
  if new.invoice_no is distinct from old.invoice_no
     or new.member_id is distinct from old.member_id
     or new.membership_id is distinct from old.membership_id
     or new.created_at is distinct from old.created_at
     or new.created_by is distinct from old.created_by
     or (new.paid_at is distinct from old.paid_at and pg_trigger_depth() = 1) then
    raise exception 'invoice number, member, membership and paid date are read-only' using errcode = '42501';
  end if;

  if (new.amount is distinct from old.amount or new.discount is distinct from old.discount)
     and exists (select 1 from public.payments where invoice_id = old.id) then
    raise exception 'amounts cannot change after a payment was recorded' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if new.status = 'paid' then
      if pg_trigger_depth() = 1 then
        raise exception 'an invoice becomes paid only by recording payments' using errcode = '42501';
      end if;
    elsif new.status = 'void' and old.status = 'pending' then
      if v_caller is not null and not private.is_admin() then
        raise exception 'only an owner can void an invoice' using errcode = '42501';
      end if;
      if exists (select 1 from public.payments where invoice_id = old.id) then
        raise exception 'an invoice with payments cannot be voided' using errcode = '42501';
      end if;
    else
      raise exception 'invoice cannot go from % to %', old.status, new.status using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger invoices_guard before insert or update on public.invoices
  for each row execute function private.invoices_guard();

-- Voiding an unpaid invoice cancels the membership it was meant to activate.
create function private.invoices_after_void() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'void' and old.status <> 'void' and new.membership_id is not null then
    update public.memberships set status = 'cancelled'
     where id = new.membership_id and status = 'pending';
  end if;
  return null;
end $$;

create trigger invoices_after_void after update of status on public.invoices
  for each row execute function private.invoices_after_void();

-- ---- payments (ledger)
create function private.payments_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_inv  public.invoices;
  v_paid numeric(12, 2);
begin
  select * into v_inv from public.invoices where id = new.invoice_id for update; -- serialises concurrent payments
  if not found then
    raise exception 'invoice not found' using errcode = '23503';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'invoice % is %, it cannot take payments', v_inv.invoice_no, v_inv.status using errcode = '23514';
  end if;

  select coalesce(sum(amount), 0) into v_paid from public.payments where invoice_id = new.invoice_id;
  if v_paid + new.amount > v_inv.total then
    raise exception 'payment exceeds the amount due (due %, already paid %)', v_inv.total, v_paid
      using errcode = '23514';
  end if;

  new.received_at := now();
  if (select auth.uid()) is not null then new.received_by := (select auth.uid()); end if;
  return new;
end $$;

create trigger payments_before_insert before insert on public.payments
  for each row execute function private.payments_before_insert();

create function private.payments_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_inv  public.invoices;
  v_paid numeric(12, 2);
begin
  select * into v_inv from public.invoices where id = new.invoice_id;
  select coalesce(sum(amount), 0) into v_paid from public.payments where invoice_id = new.invoice_id;
  if v_paid >= v_inv.total then
    update public.invoices set status = 'paid', paid_at = now() where id = v_inv.id;
    if v_inv.membership_id is not null then
      perform private.activate_membership(v_inv.membership_id);
    end if;
  end if;
  return null;
end $$;

create trigger payments_after_insert after insert on public.payments
  for each row execute function private.payments_after_insert();

-- Ledger and audit log are immutable.
create function private.block_changes() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only: rows cannot be edited or deleted', tg_table_name using errcode = '42501';
end $$;

create trigger payments_immutable before update or delete on public.payments
  for each row execute function private.block_changes();
create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function private.block_changes();

-- ---- membership requests
create function private.requests_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.reviewed_by := null; new.reviewed_at := null; new.review_note := null;
    if new.membership_id is not null and not exists (
         select 1 from public.memberships where id = new.membership_id and member_id = new.member_id) then
      raise exception 'membership does not belong to this member' using errcode = '23514';
    end if;
    return new;
  end if;

  if new.member_id is distinct from old.member_id
     or new.membership_id is distinct from old.membership_id
     or new.type is distinct from old.type
     or new.reason is distinct from old.reason
     or new.created_at is distinct from old.created_at then
    raise exception 'only the review decision can change' using errcode = '42501';
  end if;
  if old.status <> 'pending' then
    raise exception 'this request was already reviewed' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    new.reviewed_by := coalesce(v_caller, new.reviewed_by);
    new.reviewed_at := now();
  end if;
  return new;
end $$;

create trigger requests_guard before insert or update on public.membership_requests
  for each row execute function private.requests_guard();

-- Approved cancellation closes the membership.
create function private.requests_after_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.type = 'cancellation' and new.status = 'approved' and old.status = 'pending' and new.membership_id is not null then
    update public.memberships set status = 'cancelled'
     where id = new.membership_id and status in ('pending', 'active', 'suspended');
  end if;
  return null;
end $$;

create trigger requests_after_review after update of status on public.membership_requests
  for each row execute function private.requests_after_review();

-- ---- visitors
create function private.visitors_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select auth.uid()) is not null then
    new.created_by := (select auth.uid());
  end if;
  return new;
end $$;

create trigger visitors_guard before insert on public.visitors
  for each row execute function private.visitors_guard();

-- ---- updated_at
create trigger touch_gym_settings before update on public.gym_settings for each row execute function private.touch_updated_at();
create trigger touch_profiles     before update on public.profiles     for each row execute function private.touch_updated_at();
create trigger touch_members      before update on public.members      for each row execute function private.touch_updated_at();
create trigger touch_packages     before update on public.packages     for each row execute function private.touch_updated_at();
create trigger touch_memberships  before update on public.memberships  for each row execute function private.touch_updated_at();
create trigger touch_invoices     before update on public.invoices     for each row execute function private.touch_updated_at();
create trigger touch_requests     before update on public.membership_requests for each row execute function private.touch_updated_at();
create trigger touch_visitors     before update on public.visitors     for each row execute function private.touch_updated_at();

-- ---- audit trail
create function private.audit_row() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_logs (actor_id, actor_role, action, table_name, record_id, old_data, new_data)
  values (
    (select auth.uid()),
    private.current_user_role(),
    tg_op,
    tg_table_name,
    v_row ->> 'id',
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return null;
end $$;

create trigger audit_gym_settings after insert or update or delete on public.gym_settings for each row execute function private.audit_row();
create trigger audit_profiles     after insert or update or delete on public.profiles     for each row execute function private.audit_row();
create trigger audit_members      after insert or update or delete on public.members      for each row execute function private.audit_row();
create trigger audit_packages     after insert or update or delete on public.packages     for each row execute function private.audit_row();
create trigger audit_memberships  after insert or update or delete on public.memberships  for each row execute function private.audit_row();
create trigger audit_invoices     after insert or update or delete on public.invoices     for each row execute function private.audit_row();
create trigger audit_payments     after insert on public.payments                         for each row execute function private.audit_row();
create trigger audit_requests     after insert or update or delete on public.membership_requests for each row execute function private.audit_row();

-- ============================================================ RPC FUNCTIONS ===
-- Called from the app as supabase.rpc('name', {...}). Each checks the caller itself.

-- Validate and record a check-in (QR scan or manual lookup). Staff only.
create function public.check_in_member(
  p_member_id uuid default null,
  p_qr_token  uuid default null,
  p_method    public.checkin_method default 'qr'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_member   public.members;
  v_ms       public.memberships;
  v_today    date := private.today();
  v_reason   text;
  v_inserted uuid;
begin
  if not private.is_staff() then
    raise exception 'only staff can check members in' using errcode = '42501';
  end if;
  if p_member_id is null and p_qr_token is null then
    raise exception 'give a member id or a QR token' using errcode = '22023';
  end if;

  select * into v_member from public.members
   where (p_member_id is not null and id = p_member_id)
      or (p_member_id is null and qr_token = p_qr_token);
  if not found then
    return jsonb_build_object('allowed', false, 'reason', 'unknown_member');
  end if;

  select * into v_ms from public.memberships
   where member_id = v_member.id and status = 'active'
     and start_date <= v_today and end_date >= v_today
   order by end_date desc limit 1;

  if v_member.is_archived then
    v_reason := 'member_archived';
  elsif not found then
    v_reason := case
      when exists (select 1 from public.memberships where member_id = v_member.id and status = 'pending') then 'payment_pending'
      when exists (select 1 from public.memberships where member_id = v_member.id and status = 'suspended') then 'membership_suspended'
      when exists (select 1 from public.memberships where member_id = v_member.id and status in ('active', 'expired') and end_date < v_today) then 'membership_expired'
      else 'no_membership'
    end;
  end if;

  if v_reason is not null then
    insert into public.attendance (member_id, attended_on, method, allowed, deny_reason, recorded_by)
    values (v_member.id, v_today, p_method, false, v_reason, (select auth.uid()));
    return jsonb_build_object('allowed', false, 'reason', v_reason,
      'member', jsonb_build_object('id', v_member.id, 'code', v_member.member_code, 'full_name', v_member.full_name, 'photo_path', v_member.photo_path));
  end if;

  insert into public.attendance (member_id, attended_on, method, allowed, recorded_by)
  values (v_member.id, v_today, p_method, true, (select auth.uid()))
  on conflict (member_id, attended_on) where allowed do nothing
  returning id into v_inserted;

  return jsonb_build_object('allowed', true, 'reason', null,
    'already_checked_in', v_inserted is null,
    'ends_on', v_ms.end_date,
    'days_left', v_ms.end_date - v_today,
    'member', jsonb_build_object('id', v_member.id, 'code', v_member.member_code, 'full_name', v_member.full_name, 'photo_path', v_member.photo_path));
end $$;

-- Issue a new QR pass (lost phone / leaked pass). Staff only.
create function public.rotate_qr_token(p_member_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_token uuid := gen_random_uuid();
begin
  if not private.is_staff() then
    raise exception 'only staff can issue a new QR pass' using errcode = '42501';
  end if;
  perform set_config('app.allow_qr_rotation', 'on', true);
  update public.members set qr_token = v_token where id = p_member_id;
  if not found then
    raise exception 'member not found' using errcode = '23503';
  end if;
  return v_token;
end $$;

-- Flip memberships whose end date has passed to "expired". Idempotent.
-- Check-in never depends on this running; it is for clean reports and reminders.
-- Call it from n8n / pg_cron nightly (server) or from the staff dashboard.
create function public.expire_memberships() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  if (select auth.uid()) is not null and not private.is_staff() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.memberships set status = 'expired'
   where status = 'active' and end_date < private.today();
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ================================================================== VIEW =====
-- One row per member with their current plan, effective status and balance due.
-- security_invoker: the caller's own RLS applies (a member only sees themself).
create view public.members_overview with (security_invoker = true) as
select
  m.id, m.member_code, m.full_name, m.phone, m.email, m.photo_path, m.is_archived, m.created_at,
  cur.plan_name,
  cur.start_date,
  cur.end_date,
  coalesce(cur.effective_status, 'none') as membership_status,
  (select coalesce(sum(i.total), 0) from public.invoices i where i.member_id = m.id and i.status = 'pending')
  - (select coalesce(sum(pay.amount), 0) from public.payments pay
       join public.invoices i on i.id = pay.invoice_id
      where i.member_id = m.id and i.status = 'pending') as balance_due
from public.members m
left join lateral (
  select p.name as plan_name, ms.start_date, ms.end_date,
    case
      when ms.status = 'active' and ms.start_date <= private.today() and ms.end_date >= private.today() then 'active'
      when ms.status = 'active' and ms.end_date < private.today() then 'expired'
      when ms.status = 'active' then 'upcoming'
      else ms.status::text
    end as effective_status
  from public.memberships ms
  join public.packages p on p.id = ms.package_id
  where ms.member_id = m.id
  -- most relevant first: valid > suspended > pending > upcoming > expired > cancelled
  order by case
             when ms.status = 'active' and ms.start_date <= private.today() and ms.end_date >= private.today() then 0
             when ms.status = 'suspended' then 1
             when ms.status = 'pending' then 2
             when ms.status = 'active' and ms.start_date > private.today() then 3
             when ms.status in ('active', 'expired') then 4
             else 5
           end,
           ms.created_at desc
  limit 1
) cur on true;
