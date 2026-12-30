-- ALL-IN-ONE setup: 0001..0010 in order.
-- Fresh project: paste the whole file into Supabase SQL Editor and Run once.
-- Already ran earlier files? Run ONLY the newest ones (see update_*.sql).

-- =================== 0001_schema.sql ===================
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

-- =================== 0002_security.sql ===================
-- ============================================================================
--  0002_security.sql — privileges, Row Level Security and file storage rules.
--
--  Defence in depth, three layers:
--    1. GRANTs   : which tables / columns a logged-in user may even try to touch.
--    2. RLS      : which ROWS each role can see or change.
--    3. Triggers : (0001) which CHANGES are legal.
--  The "anon" role (not logged in) gets nothing at all.
--  The browser never receives the service-role key; it is server-only.
-- ============================================================================

-- ---- 1. start from zero ------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from public, anon, authenticated;

-- private helpers are callable only by logged-in users (needed inside policies)
revoke all on all functions in schema private from public, anon;
grant execute on function
  private.today(), private.current_user_role(), private.is_admin(), private.is_staff(), private.my_member_id()
  to authenticated;

-- ---- 2. table / column privileges (authenticated only) ---------------------------
grant select on public.gym_settings, public.profiles, public.members, public.packages,
                public.memberships, public.invoices, public.payments, public.attendance,
                public.membership_requests, public.visitors, public.audit_logs,
                public.members_overview
  to authenticated;

grant update (name, phone, email, address, timezone, currency, renewal_reminder_days)
  on public.gym_settings to authenticated;

grant update (full_name, phone, avatar_url, role, status) on public.profiles to authenticated;

grant insert (profile_id, full_name, phone, email, gender, date_of_birth, address,
              emergency_contact_name, emergency_contact_phone, fitness_goals,
              photo_path, id_document_path, terms_accepted_at, notes)
  on public.members to authenticated;
grant update (profile_id, full_name, phone, email, gender, date_of_birth, address,
              emergency_contact_name, emergency_contact_phone, fitness_goals,
              photo_path, id_document_path, terms_accepted_at, notes, is_archived)
  on public.members to authenticated;

grant insert, update, delete on public.packages to authenticated;

grant insert (member_id, package_id) on public.memberships to authenticated;
grant update (status, start_date, end_date) on public.memberships to authenticated;

grant insert (member_id, membership_id, description, amount, discount, due_date, notes)
  on public.invoices to authenticated;
grant update (description, amount, discount, due_date, notes, status) on public.invoices to authenticated;

grant insert (invoice_id, amount, method, reference, note) on public.payments to authenticated;

grant insert (member_id, membership_id, type, reason) on public.membership_requests to authenticated;
grant update (status, review_note) on public.membership_requests to authenticated;

grant insert, update, delete on public.visitors to authenticated;

-- RPC functions (each one re-checks the caller internally)
grant execute on function
  public.check_in_member(uuid, uuid, public.checkin_method),
  public.rotate_qr_token(uuid),
  public.expire_memberships()
  to authenticated;
grant execute on function public.expire_memberships() to service_role;

-- ---- 3. Row Level Security -----------------------------------------------------------
alter table public.gym_settings        enable row level security;
alter table public.profiles            enable row level security;
alter table public.members             enable row level security;
alter table public.packages            enable row level security;
alter table public.memberships         enable row level security;
alter table public.invoices            enable row level security;
alter table public.payments            enable row level security;
alter table public.attendance          enable row level security;
alter table public.membership_requests enable row level security;
alter table public.visitors            enable row level security;
alter table public.audit_logs          enable row level security;

-- gym_settings: everyone logged in can read, owners change
create policy settings_read   on public.gym_settings for select to authenticated using (true);
create policy settings_update on public.gym_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- profiles: see yourself; owners see everyone; reception sees members only
create policy profiles_read on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or (select private.is_admin())
  or ((select private.is_staff()) and role = 'member')
);
create policy profiles_update on public.profiles for update to authenticated
  using (
    (id = (select auth.uid()) and (select private.current_user_role()) is not null)
    or (select private.is_admin())
  )
  with check (
    (id = (select auth.uid()) and (select private.current_user_role()) is not null)
    or (select private.is_admin())
  );

-- members: staff manage everyone, a member sees / edits only their own row. Nobody deletes.
create policy members_read   on public.members for select to authenticated
  using ((select private.is_staff()) or id = (select private.my_member_id()));
create policy members_insert on public.members for insert to authenticated
  with check ((select private.is_staff()));
create policy members_update on public.members for update to authenticated
  using ((select private.is_staff()) or id = (select private.my_member_id()))
  with check ((select private.is_staff()) or id = (select private.my_member_id()));

-- packages: members see active plans, staff see all, owners manage
create policy packages_read on public.packages for select to authenticated
  using ((select private.is_staff()) or (is_active and (select private.current_user_role()) is not null));
create policy packages_insert on public.packages for insert to authenticated
  with check ((select private.is_admin()));
create policy packages_update on public.packages for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy packages_delete on public.packages for delete to authenticated
  using ((select private.is_admin()));

-- memberships
create policy memberships_read on public.memberships for select to authenticated
  using ((select private.is_staff()) or member_id = (select private.my_member_id()));
create policy memberships_insert on public.memberships for insert to authenticated
  with check ((select private.is_staff()));
create policy memberships_update on public.memberships for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- invoices
create policy invoices_read on public.invoices for select to authenticated
  using ((select private.is_staff()) or member_id = (select private.my_member_id()));
create policy invoices_insert on public.invoices for insert to authenticated
  with check ((select private.is_staff()));
create policy invoices_update on public.invoices for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- payments: read + insert only (there is no update / delete policy or privilege)
create policy payments_read on public.payments for select to authenticated using (
  (select private.is_staff())
  or exists (select 1 from public.invoices i
             where i.id = payments.invoice_id and i.member_id = (select private.my_member_id()))
);
create policy payments_insert on public.payments for insert to authenticated
  with check ((select private.is_staff()));

-- attendance: read only (rows are written by public.check_in_member)
create policy attendance_read on public.attendance for select to authenticated
  using ((select private.is_staff()) or member_id = (select private.my_member_id()));

-- membership requests: members file their own, owners decide
create policy requests_read on public.membership_requests for select to authenticated
  using ((select private.is_staff()) or member_id = (select private.my_member_id()));
create policy requests_insert on public.membership_requests for insert to authenticated
  with check ((select private.is_staff()) or member_id = (select private.my_member_id()));
create policy requests_update on public.membership_requests for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- visitors: reception's CRM
create policy visitors_read   on public.visitors for select to authenticated using ((select private.is_staff()));
create policy visitors_insert on public.visitors for insert to authenticated with check ((select private.is_staff()));
create policy visitors_update on public.visitors for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy visitors_delete on public.visitors for delete to authenticated using ((select private.is_admin()));

-- audit log: owners read, nobody writes from the API
create policy audit_read on public.audit_logs for select to authenticated using ((select private.is_admin()));

-- ---- 4. Storage: one PRIVATE bucket for photos and ID documents ----------------------
-- Object path convention:  <member_id>/photo.jpg   <member_id>/id-document.pdf
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-files', 'member-files', false, 3145728,
        array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy member_files_read on storage.objects for select to authenticated using (
  bucket_id = 'member-files'
  and ((select private.is_staff()) or (storage.foldername(name))[1] = (select private.my_member_id())::text)
);
create policy member_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'member-files' and (select private.is_staff()));
create policy member_files_update on storage.objects for update to authenticated
  using (bucket_id = 'member-files' and (select private.is_staff()))
  with check (bucket_id = 'member-files' and (select private.is_staff()));
create policy member_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'member-files' and (select private.is_admin()));

-- =================== 0003_seed.sql ===================
-- ============================================================================
--  0003_seed.sql — starter data. Safe to edit (prices, plan names).
--  Packages mirror the sample plans on the landing page (src/config/site-data.ts).
-- ============================================================================

insert into public.packages (name, description, duration_days, price, sort_order) values
  ('Monthly',   'Full gym access for 30 days',  30,   5000.00, 1),
  ('Quarterly', 'Full gym access + workout plan for 3 months', 90, 13500.00, 2),
  ('Yearly',    'Best value: full access for a year', 365, 48000.00, 3)
on conflict (name) do nothing;

update public.gym_settings set name = 'FitCore Gym' where id = true;

-- =================== 0004_force_password_change.sql ===================
-- ============================================================================
--  0004_force_password_change.sql
--  Accounts created by staff start with a temporary password. This flag makes the
--  app force a new password at first login.
--  Only the server (service-role key) can set or clear it: it is deliberately NOT
--  in the column privileges of the "authenticated" role, so nobody can clear
--  their own flag from the browser.
-- ============================================================================
alter table public.profiles
  add column must_change_password boolean not null default false;

-- =================== 0005_dashboard_stats.sql ===================
-- ============================================================================
--  0005_dashboard_stats.sql — summary numbers for the dashboard charts.
--  Aggregating in the database keeps dashboards fast (no row limits, no big downloads).
--  Each function checks the caller's role itself:
--    staff (reception, owner, super admin) : check-ins, collections, new members, status, plans
--    admin (owner, super admin)            : revenue per month, audit activity
--    member                                : own visits per week
--  Days / months with no data come back as 0 so charts have no gaps.
-- ============================================================================

create function private.gym_tz() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select timezone from public.gym_settings limit 1), 'UTC')
$$;

-- ---- staff ------------------------------------------------------------------
create function public.stats_checkins_by_day(p_days integer default 14)
returns table (bucket date, visits integer, denied integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  p_days := least(greatest(p_days, 1), 90);
  return query
    select d.bucket,
           (count(a.id) filter (where a.allowed))::integer,
           (count(a.id) filter (where not a.allowed))::integer
      from (select private.today() - g as bucket from generate_series(p_days - 1, 0, -1) g) d
      left join public.attendance a on a.attended_on = d.bucket
     group by d.bucket order by d.bucket;
end $$;

create function public.stats_collections_by_day(p_days integer default 7)
returns table (bucket date, total numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  p_days := least(greatest(p_days, 1), 90);
  return query
    select d.bucket, coalesce(sum(p.amount), 0)::numeric
      from (select private.today() - g as bucket from generate_series(p_days - 1, 0, -1) g) d
      left join public.payments p on (p.received_at at time zone private.gym_tz())::date = d.bucket
     group by d.bucket order by d.bucket;
end $$;

create function public.stats_new_members_by_month(p_months integer default 6)
returns table (bucket date, members integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  p_months := least(greatest(p_months, 1), 24);
  return query
    select m.bucket, count(x.id)::integer
      from (select (date_trunc('month', private.today()::timestamp) - make_interval(months => g))::date as bucket
              from generate_series(p_months - 1, 0, -1) g) m
      left join public.members x
        on date_trunc('month', x.created_at at time zone private.gym_tz())::date = m.bucket
     group by m.bucket order by m.bucket;
end $$;

create function public.stats_membership_breakdown()
returns table (status text, members integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select o.membership_status::text, count(*)::integer
      from public.members_overview o
     where not o.is_archived
     group by o.membership_status
     order by 2 desc;
end $$;

create function public.stats_members_by_package()
returns table (package text, members integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select pk.name::text, count(*)::integer
      from public.memberships ms
      join public.packages pk on pk.id = ms.package_id
     where ms.status = 'active' and ms.start_date <= private.today() and ms.end_date >= private.today()
     group by pk.name
     order by 2 desc;
end $$;

-- ---- owner / super admin --------------------------------------------------------
create function public.stats_revenue_by_month(p_months integer default 6)
returns table (bucket date, total numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  p_months := least(greatest(p_months, 1), 24);
  return query
    select m.bucket, coalesce(sum(p.amount), 0)::numeric
      from (select (date_trunc('month', private.today()::timestamp) - make_interval(months => g))::date as bucket
              from generate_series(p_months - 1, 0, -1) g) m
      left join public.payments p
        on date_trunc('month', p.received_at at time zone private.gym_tz())::date = m.bucket
     group by m.bucket order by m.bucket;
end $$;

create function public.stats_activity_by_day(p_days integer default 14)
returns table (bucket date, changes integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  p_days := least(greatest(p_days, 1), 90);
  return query
    select d.bucket, count(l.id)::integer
      from (select private.today() - g as bucket from generate_series(p_days - 1, 0, -1) g) d
      left join public.audit_logs l on (l.created_at at time zone private.gym_tz())::date = d.bucket
     group by d.bucket order by d.bucket;
end $$;

-- ---- member (own data only) ---------------------------------------------------------
create function public.stats_my_visits_by_week(p_weeks integer default 8)
returns table (bucket date, visits integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if private.current_user_role() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  p_weeks := least(greatest(p_weeks, 1), 52);
  return query
    select w.bucket, count(a.id)::integer
      from (select (date_trunc('week', private.today()::timestamp) - make_interval(weeks => g))::date as bucket
              from generate_series(p_weeks - 1, 0, -1) g) w
      left join public.attendance a
        on a.allowed
       and a.member_id = private.my_member_id()
       and date_trunc('week', a.attended_on::timestamp)::date = w.bucket
     group by w.bucket order by w.bucket;
end $$;

-- ---- privileges ----------------------------------------------------------------------
revoke all on function
  public.stats_checkins_by_day(integer), public.stats_collections_by_day(integer),
  public.stats_new_members_by_month(integer), public.stats_membership_breakdown(),
  public.stats_members_by_package(), public.stats_revenue_by_month(integer),
  public.stats_activity_by_day(integer), public.stats_my_visits_by_week(integer)
  from public, anon;
grant execute on function
  public.stats_checkins_by_day(integer), public.stats_collections_by_day(integer),
  public.stats_new_members_by_month(integer), public.stats_membership_breakdown(),
  public.stats_members_by_package(), public.stats_revenue_by_month(integer),
  public.stats_activity_by_day(integer), public.stats_my_visits_by_week(integer)
  to authenticated;
revoke all on function private.gym_tz() from public, anon;
grant execute on function private.gym_tz() to authenticated;

-- =================== 0006_admission.sql ===================
-- ============================================================================
--  0006_admission.sql — the front-desk admission, done in ONE database transaction.
--
--  public.admit_member() creates the member, the (pending) membership, the invoice and — if the
--  member pays at the desk — the payment. Either everything is saved or nothing is, so a failure
--  half-way can never leave an orphan member or an unpaid invoice behind.
--
--  It is SECURITY INVOKER on purpose: it runs with the receptionist's own privileges, so the
--  column grants, Row Level Security and all business-rule triggers still apply to every row.
--  The price always comes from the package row, never from the browser.
--  Activation is not done here: paying the invoice in full activates the membership (existing trigger).
-- ============================================================================

create function public.admit_member(
  p_full_name       text,
  p_phone           text,
  p_email           text,
  p_gender          text,
  p_date_of_birth   date,
  p_address         text,
  p_emergency_name  text,
  p_emergency_phone text,
  p_goals           text,
  p_notes           text,
  p_terms_accepted  boolean,
  p_package_id      uuid,
  p_discount        numeric default 0,
  p_pay_amount      numeric default null,   -- null or 0 = pay later
  p_method          public.payment_method default 'cash',
  p_reference       text default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  c_staff_max_discount constant numeric := 0.20;   -- receptionists: up to 20 %, owners: any amount below the price
  v_pkg      public.packages;
  v_dup      text;
  v_member   record;
  v_ms       uuid;
  v_inv      record;
  v_paid     numeric(12, 2) := 0;
  v_discount numeric(12, 2) := coalesce(p_discount, 0);
begin
  if not private.is_staff() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not coalesce(p_terms_accepted, false) then
    raise exception 'the member must accept the gym rules' using errcode = '23514';
  end if;

  p_full_name := btrim(coalesce(p_full_name, ''));
  p_phone     := btrim(coalesce(p_phone, ''));
  if p_full_name = '' then raise exception 'full name is required' using errcode = '23514'; end if;
  if char_length(p_phone) < 5 then raise exception 'a valid phone number is required' using errcode = '23514'; end if;

  select member_code into v_dup from public.members where phone = p_phone and not is_archived limit 1;
  if found then
    raise exception 'a member with this phone number already exists (%)', v_dup using errcode = '23505';
  end if;

  select * into v_pkg from public.packages where id = p_package_id and is_active;
  if not found then
    raise exception 'this package is not available' using errcode = '23503';
  end if;

  if v_discount < 0 or v_discount >= v_pkg.price then
    raise exception 'discount must be at least 0 and less than the package price' using errcode = '23514';
  end if;
  if v_discount > v_pkg.price * c_staff_max_discount and not private.is_admin() then
    raise exception 'a discount above 20 percent needs an owner' using errcode = '42501';
  end if;

  insert into public.members (full_name, phone, email, gender, date_of_birth, address,
                              emergency_contact_name, emergency_contact_phone, fitness_goals, notes, terms_accepted_at)
  values (p_full_name, p_phone, nullif(btrim(p_email), ''), nullif(p_gender, ''), p_date_of_birth,
          nullif(btrim(p_address), ''), nullif(btrim(p_emergency_name), ''), nullif(btrim(p_emergency_phone), ''),
          nullif(btrim(p_goals), ''), nullif(btrim(p_notes), ''), now())
  returning id, member_code into v_member;

  insert into public.memberships (member_id, package_id) values (v_member.id, v_pkg.id) returning id into v_ms;

  insert into public.invoices (member_id, membership_id, description, amount, discount, due_date)
  values (v_member.id, v_ms,
          'Membership: ' || v_pkg.name || ' (' || v_pkg.duration_days || ' days)',
          v_pkg.price, v_discount, private.today())
  returning id, invoice_no, total into v_inv;

  if coalesce(p_pay_amount, 0) > 0 then
    insert into public.payments (invoice_id, amount, method, reference)
    values (v_inv.id, p_pay_amount, p_method, nullif(btrim(p_reference), ''));
    v_paid := p_pay_amount;
  end if;

  return jsonb_build_object(
    'member_id',         v_member.id,
    'member_code',       v_member.member_code,
    'membership_id',     v_ms,
    'membership_status', (select status::text from public.memberships where id = v_ms),
    'invoice_id',        v_inv.id,
    'invoice_no',        v_inv.invoice_no,
    'invoice_status',    (select status::text from public.invoices where id = v_inv.id),
    'total',             v_inv.total,
    'paid',              v_paid,
    'package',           v_pkg.name
  );
end $$;

revoke all on function public.admit_member(text, text, text, text, date, text, text, text, text, text, boolean, uuid, numeric, numeric, public.payment_method, text) from public, anon;
grant execute on function public.admit_member(text, text, text, text, date, text, text, text, text, text, boolean, uuid, numeric, numeric, public.payment_method, text) to authenticated;



-- ============================================================================
--  0007_read_only_views.sql — "switch view" is READ ONLY for the super admin.
--
--  Reception and owner work (admission, payments, invoices, check-in, visitors, packages,
--  membership requests) can only be WRITTEN by the gym owner or a receptionist. The super admin
--  keeps full READ access to all of it (and still manages users + gym settings), but the database
--  itself refuses every operational write — a bug or a tampered request cannot get around it.
--
--  Also adds report_summary() for the owner's reports page.
-- ============================================================================

create function private.is_operator() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_user_role() in ('gym_owner', 'receptionist'), false)
$$;
create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_user_role() = 'gym_owner', false)
$$;
revoke all on function private.is_operator(), private.is_owner() from public, anon;
grant execute on function private.is_operator(), private.is_owner() to authenticated;

-- ---- row level security: writes need an operator / the owner --------------------------
drop policy members_insert on public.members;
drop policy members_update on public.members;
create policy members_insert on public.members for insert to authenticated
  with check ((select private.is_operator()));
create policy members_update on public.members for update to authenticated
  using ((select private.is_operator()) or id = (select private.my_member_id()))
  with check ((select private.is_operator()) or id = (select private.my_member_id()));

drop policy packages_insert on public.packages;
drop policy packages_update on public.packages;
drop policy packages_delete on public.packages;
create policy packages_insert on public.packages for insert to authenticated with check ((select private.is_owner()));
create policy packages_update on public.packages for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));
create policy packages_delete on public.packages for delete to authenticated using ((select private.is_owner()));

drop policy memberships_insert on public.memberships;
drop policy memberships_update on public.memberships;
create policy memberships_insert on public.memberships for insert to authenticated with check ((select private.is_operator()));
create policy memberships_update on public.memberships for update to authenticated
  using ((select private.is_operator())) with check ((select private.is_operator()));

drop policy invoices_insert on public.invoices;
drop policy invoices_update on public.invoices;
create policy invoices_insert on public.invoices for insert to authenticated with check ((select private.is_operator()));
create policy invoices_update on public.invoices for update to authenticated
  using ((select private.is_operator())) with check ((select private.is_operator()));

drop policy payments_insert on public.payments;
create policy payments_insert on public.payments for insert to authenticated with check ((select private.is_operator()));

drop policy requests_insert on public.membership_requests;
drop policy requests_update on public.membership_requests;
create policy requests_insert on public.membership_requests for insert to authenticated
  with check ((select private.is_operator()) or member_id = (select private.my_member_id()));
create policy requests_update on public.membership_requests for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

drop policy visitors_insert on public.visitors;
drop policy visitors_update on public.visitors;
drop policy visitors_delete on public.visitors;
create policy visitors_insert on public.visitors for insert to authenticated with check ((select private.is_operator()));
create policy visitors_update on public.visitors for update to authenticated
  using ((select private.is_operator())) with check ((select private.is_operator()));
create policy visitors_delete on public.visitors for delete to authenticated using ((select private.is_owner()));

-- ---- functions that write on the caller's behalf ---------------------------------------
create or replace function public.check_in_member(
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
  if not private.is_operator() then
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

create or replace function public.rotate_qr_token(p_member_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_token uuid := gen_random_uuid();
begin
  if not private.is_operator() then
    raise exception 'only staff can issue a new QR pass' using errcode = '42501';
  end if;
  perform set_config('app.allow_qr_rotation', 'on', true);
  update public.members set qr_token = v_token where id = p_member_id;
  if not found then
    raise exception 'member not found' using errcode = '23503';
  end if;
  return v_token;
end $$;

create or replace function public.admit_member(
  p_full_name       text,
  p_phone           text,
  p_email           text,
  p_gender          text,
  p_date_of_birth   date,
  p_address         text,
  p_emergency_name  text,
  p_emergency_phone text,
  p_goals           text,
  p_notes           text,
  p_terms_accepted  boolean,
  p_package_id      uuid,
  p_discount        numeric default 0,
  p_pay_amount      numeric default null,   -- null or 0 = pay later
  p_method          public.payment_method default 'cash',
  p_reference       text default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  c_staff_max_discount constant numeric := 0.20;   -- receptionists: up to 20 %, owners: any amount below the price
  v_pkg      public.packages;
  v_dup      text;
  v_member   record;
  v_ms       uuid;
  v_inv      record;
  v_paid     numeric(12, 2) := 0;
  v_discount numeric(12, 2) := coalesce(p_discount, 0);
begin
  if not private.is_operator() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not coalesce(p_terms_accepted, false) then
    raise exception 'the member must accept the gym rules' using errcode = '23514';
  end if;

  p_full_name := btrim(coalesce(p_full_name, ''));
  p_phone     := btrim(coalesce(p_phone, ''));
  if p_full_name = '' then raise exception 'full name is required' using errcode = '23514'; end if;
  if char_length(p_phone) < 5 then raise exception 'a valid phone number is required' using errcode = '23514'; end if;

  select member_code into v_dup from public.members where phone = p_phone and not is_archived limit 1;
  if found then
    raise exception 'a member with this phone number already exists (%)', v_dup using errcode = '23505';
  end if;

  select * into v_pkg from public.packages where id = p_package_id and is_active;
  if not found then
    raise exception 'this package is not available' using errcode = '23503';
  end if;

  if v_discount < 0 or v_discount >= v_pkg.price then
    raise exception 'discount must be at least 0 and less than the package price' using errcode = '23514';
  end if;
  if v_discount > v_pkg.price * c_staff_max_discount and not private.is_admin() then
    raise exception 'a discount above 20 percent needs an owner' using errcode = '42501';
  end if;

  insert into public.members (full_name, phone, email, gender, date_of_birth, address,
                              emergency_contact_name, emergency_contact_phone, fitness_goals, notes, terms_accepted_at)
  values (p_full_name, p_phone, nullif(btrim(p_email), ''), nullif(p_gender, ''), p_date_of_birth,
          nullif(btrim(p_address), ''), nullif(btrim(p_emergency_name), ''), nullif(btrim(p_emergency_phone), ''),
          nullif(btrim(p_goals), ''), nullif(btrim(p_notes), ''), now())
  returning id, member_code into v_member;

  insert into public.memberships (member_id, package_id) values (v_member.id, v_pkg.id) returning id into v_ms;

  insert into public.invoices (member_id, membership_id, description, amount, discount, due_date)
  values (v_member.id, v_ms,
          'Membership: ' || v_pkg.name || ' (' || v_pkg.duration_days || ' days)',
          v_pkg.price, v_discount, private.today())
  returning id, invoice_no, total into v_inv;

  if coalesce(p_pay_amount, 0) > 0 then
    insert into public.payments (invoice_id, amount, method, reference)
    values (v_inv.id, p_pay_amount, p_method, nullif(btrim(p_reference), ''));
    v_paid := p_pay_amount;
  end if;

  return jsonb_build_object(
    'member_id',         v_member.id,
    'member_code',       v_member.member_code,
    'membership_id',     v_ms,
    'membership_status', (select status::text from public.memberships where id = v_ms),
    'invoice_id',        v_inv.id,
    'invoice_no',        v_inv.invoice_no,
    'invoice_status',    (select status::text from public.invoices where id = v_inv.id),
    'total',             v_inv.total,
    'paid',              v_paid,
    'package',           v_pkg.name
  );
end $$;

-- ---- owner reports: one call, one JSON document ------------------------------------------
create function public.report_summary(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_result jsonb;
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'choose a valid date range (at most 13 months)' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'collected',      coalesce((select sum(p.amount) from public.payments p
                                 where (p.received_at at time zone private.gym_tz())::date between p_from and p_to), 0),
    'by_method',      coalesce((select jsonb_agg(jsonb_build_object('method', x.method, 'total', x.total) order by x.total desc)
                                  from (select p.method, sum(p.amount) as total from public.payments p
                                         where (p.received_at at time zone private.gym_tz())::date between p_from and p_to
                                         group by p.method) x), '[]'::jsonb),
    'invoiced',       coalesce((select sum(i.total) from public.invoices i
                                 where i.status <> 'void' and (i.created_at at time zone private.gym_tz())::date between p_from and p_to), 0),
    'outstanding',    coalesce((select sum(i.total - coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0))
                                  from public.invoices i where i.status = 'pending'), 0),
    'new_members',    (select count(*) from public.members m
                        where (m.created_at at time zone private.gym_tz())::date between p_from and p_to),
    'visits',         (select count(*) from public.attendance a where a.allowed and a.attended_on between p_from and p_to),
    'denied',         (select count(*) from public.attendance a where not a.allowed and a.attended_on between p_from and p_to),
    'active_members', (select count(distinct ms.member_id) from public.memberships ms
                        where ms.status = 'active' and ms.start_date <= private.today() and ms.end_date >= private.today()),
    'expiring_30',    (select count(*) from public.memberships ms
                        where ms.status = 'active' and ms.end_date between private.today() and private.today() + 30),
    'top_packages',   coalesce((select jsonb_agg(jsonb_build_object('name', y.name, 'count', y.cnt) order by y.cnt desc)
                                  from (select pk.name, count(*) as cnt from public.memberships ms
                                          join public.packages pk on pk.id = ms.package_id
                                         where (ms.created_at at time zone private.gym_tz())::date between p_from and p_to
                                         group by pk.name) y), '[]'::jsonb)
  ) into v_result;
  return v_result;
end $$;
revoke all on function public.report_summary(date, date) from public, anon;
grant execute on function public.report_summary(date, date) to authenticated;

-- ---- renewal: a new membership + invoice (+ optional payment) for an EXISTING member, one transaction ------
-- Like admit_member this is SECURITY INVOKER, so every table rule and trigger still applies.
create function public.renew_membership(
  p_member_id  uuid,
  p_package_id uuid,
  p_discount   numeric default 0,
  p_pay_amount numeric default null,
  p_method     public.payment_method default 'cash',
  p_reference  text default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  c_staff_max_discount constant numeric := 0.20;
  v_member   public.members;
  v_pkg      public.packages;
  v_ms       uuid;
  v_inv      record;
  v_paid     numeric(12, 2) := 0;
  v_discount numeric(12, 2) := coalesce(p_discount, 0);
begin
  if not private.is_operator() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_member from public.members where id = p_member_id;
  if not found then raise exception 'member not found' using errcode = '23503'; end if;
  if v_member.is_archived then raise exception 'this member is archived' using errcode = '23514'; end if;

  if exists (select 1 from public.memberships where member_id = p_member_id and status = 'pending') then
    raise exception 'this member already has an unpaid membership; pay or cancel it first' using errcode = '23505';
  end if;

  select * into v_pkg from public.packages where id = p_package_id and is_active;
  if not found then raise exception 'this package is not available' using errcode = '23503'; end if;

  if v_discount < 0 or v_discount >= v_pkg.price then
    raise exception 'discount must be at least 0 and less than the package price' using errcode = '23514';
  end if;
  if v_discount > v_pkg.price * c_staff_max_discount and not private.is_admin() then
    raise exception 'a discount above 20 percent needs an owner' using errcode = '42501';
  end if;

  insert into public.memberships (member_id, package_id) values (p_member_id, v_pkg.id) returning id into v_ms;

  insert into public.invoices (member_id, membership_id, description, amount, discount, due_date)
  values (p_member_id, v_ms,
          'Renewal: ' || v_pkg.name || ' (' || v_pkg.duration_days || ' days)',
          v_pkg.price, v_discount, private.today())
  returning id, invoice_no, total into v_inv;

  if coalesce(p_pay_amount, 0) > 0 then
    insert into public.payments (invoice_id, amount, method, reference)
    values (v_inv.id, p_pay_amount, p_method, nullif(btrim(p_reference), ''));
    v_paid := p_pay_amount;
  end if;

  return jsonb_build_object(
    'member_id',         p_member_id,
    'member_code',       v_member.member_code,
    'membership_id',     v_ms,
    'membership_status', (select status::text from public.memberships where id = v_ms),
    'invoice_id',        v_inv.id,
    'invoice_no',        v_inv.invoice_no,
    'invoice_status',    (select status::text from public.invoices where id = v_inv.id),
    'total',             v_inv.total,
    'paid',              v_paid,
    'package',           v_pkg.name
  );
end $$;
revoke all on function public.renew_membership(uuid, uuid, numeric, numeric, public.payment_method, text) from public, anon;
grant execute on function public.renew_membership(uuid, uuid, numeric, numeric, public.payment_method, text) to authenticated;

-- ============================================================================
--  0008_receptionist_access.sql — the owner (or super admin) chooses which owner-level pages a receptionist gets.
--
--  gym_settings.receptionist_access is a list of switches, EMPTY by default (= the receptionist works as before):
--    packages  Packages & pricing: create / edit / delete plans
--    requests  Member requests: approve or reject
--    reports   Reports + the money charts
--    audit     Audit logs
--    billing   Void invoices, discounts above 20 %, change membership status / dates
--  Creating or changing LOGINS (staff & roles) is never one of them, and only the owner / super admin can
--  change the list itself (the settings_update policy). The owner keeps full read access to everything.
--  Safe to run again (and to run on top of an earlier version of this file).
-- ============================================================================

alter table public.gym_settings add column if not exists receptionist_access text[] not null default '{}';
alter table public.gym_settings drop column if exists receptionist_full_access;
alter table public.gym_settings drop constraint if exists receptionist_access_valid;
alter table public.gym_settings add constraint receptionist_access_valid
  check (receptionist_access <@ array['packages', 'requests', 'reports', 'audit', 'billing']::text[]);
grant update (receptionist_access) on public.gym_settings to authenticated;

-- policies first (they depend on the helper functions replaced below)
drop policy if exists packages_insert on public.packages;
drop policy if exists packages_update on public.packages;
drop policy if exists packages_delete on public.packages;
drop policy if exists requests_update on public.membership_requests;
drop policy if exists visitors_delete on public.visitors;
drop policy if exists audit_read on public.audit_logs;
drop function if exists private.is_manager();
drop function if exists private.can_manage();

-- READ side: owner, super admin, or a receptionist who was given that feature.
create or replace function private.is_manager(p_feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.current_user_role() in ('super_admin', 'gym_owner')
    or (private.current_user_role() = 'receptionist'
        and p_feature = any (coalesce((select receptionist_access from public.gym_settings limit 1), '{}'))),
    false)
$$;
-- WRITE side: the same, but never the super admin (the switch view stays read-only).
create or replace function private.can_manage(p_feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    private.current_user_role() = 'gym_owner'
    or (private.current_user_role() = 'receptionist'
        and p_feature = any (coalesce((select receptionist_access from public.gym_settings limit 1), '{}'))),
    false)
$$;
revoke all on function private.is_manager(text), private.can_manage(text) from public, anon;
grant execute on function private.is_manager(text), private.can_manage(text) to authenticated;

-- ---- policies that were owner-only ---------------------------------------------------------------------
create policy packages_insert on public.packages for insert to authenticated with check ((select private.can_manage('packages')));
create policy packages_update on public.packages for update to authenticated
  using ((select private.can_manage('packages'))) with check ((select private.can_manage('packages')));
create policy packages_delete on public.packages for delete to authenticated using ((select private.can_manage('packages')));
create policy requests_update on public.membership_requests for update to authenticated
  using ((select private.can_manage('requests'))) with check ((select private.can_manage('requests')));
create policy visitors_delete on public.visitors for delete to authenticated using ((select private.is_owner()));
create policy audit_read on public.audit_logs for select to authenticated using ((select private.is_manager('audit')));

-- ---- functions that checked "owner" (is_admin) now check the matching feature --------------------------
create or replace function private.memberships_guard() returns trigger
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
    if not private.is_manager('billing') then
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
     and not private.is_manager('billing') then
    raise exception 'only an owner can change membership dates' using errcode = '42501';
  end if;
  return new;
end $$;

create or replace function private.invoices_guard() returns trigger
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
      if v_caller is not null and not private.is_manager('billing') then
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

create or replace function public.stats_revenue_by_month(p_months integer default 6)
returns table (bucket date, total numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_manager('reports') then raise exception 'not allowed' using errcode = '42501'; end if;
  p_months := least(greatest(p_months, 1), 24);
  return query
    select m.bucket, coalesce(sum(p.amount), 0)::numeric
      from (select (date_trunc('month', private.today()::timestamp) - make_interval(months => g))::date as bucket
              from generate_series(p_months - 1, 0, -1) g) m
      left join public.payments p
        on date_trunc('month', p.received_at at time zone private.gym_tz())::date = m.bucket
     group by m.bucket order by m.bucket;
end $$;

create or replace function public.stats_activity_by_day(p_days integer default 14)
returns table (bucket date, changes integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_manager('audit') then raise exception 'not allowed' using errcode = '42501'; end if;
  p_days := least(greatest(p_days, 1), 90);
  return query
    select d.bucket, count(l.id)::integer
      from (select private.today() - g as bucket from generate_series(p_days - 1, 0, -1) g) d
      left join public.audit_logs l on (l.created_at at time zone private.gym_tz())::date = d.bucket
     group by d.bucket order by d.bucket;
end $$;

create or replace function public.admit_member(
  p_full_name       text,
  p_phone           text,
  p_email           text,
  p_gender          text,
  p_date_of_birth   date,
  p_address         text,
  p_emergency_name  text,
  p_emergency_phone text,
  p_goals           text,
  p_notes           text,
  p_terms_accepted  boolean,
  p_package_id      uuid,
  p_discount        numeric default 0,
  p_pay_amount      numeric default null,   -- null or 0 = pay later
  p_method          public.payment_method default 'cash',
  p_reference       text default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  c_staff_max_discount constant numeric := 0.20;   -- receptionists: up to 20 %, owners: any amount below the price
  v_pkg      public.packages;
  v_dup      text;
  v_member   record;
  v_ms       uuid;
  v_inv      record;
  v_paid     numeric(12, 2) := 0;
  v_discount numeric(12, 2) := coalesce(p_discount, 0);
begin
  if not private.is_operator() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not coalesce(p_terms_accepted, false) then
    raise exception 'the member must accept the gym rules' using errcode = '23514';
  end if;

  p_full_name := btrim(coalesce(p_full_name, ''));
  p_phone     := btrim(coalesce(p_phone, ''));
  if p_full_name = '' then raise exception 'full name is required' using errcode = '23514'; end if;
  if char_length(p_phone) < 5 then raise exception 'a valid phone number is required' using errcode = '23514'; end if;

  select member_code into v_dup from public.members where phone = p_phone and not is_archived limit 1;
  if found then
    raise exception 'a member with this phone number already exists (%)', v_dup using errcode = '23505';
  end if;

  select * into v_pkg from public.packages where id = p_package_id and is_active;
  if not found then
    raise exception 'this package is not available' using errcode = '23503';
  end if;

  if v_discount < 0 or v_discount >= v_pkg.price then
    raise exception 'discount must be at least 0 and less than the package price' using errcode = '23514';
  end if;
  if v_discount > v_pkg.price * c_staff_max_discount and not private.is_manager('billing') then
    raise exception 'a discount above 20 percent needs an owner' using errcode = '42501';
  end if;

  insert into public.members (full_name, phone, email, gender, date_of_birth, address,
                              emergency_contact_name, emergency_contact_phone, fitness_goals, notes, terms_accepted_at)
  values (p_full_name, p_phone, nullif(btrim(p_email), ''), nullif(p_gender, ''), p_date_of_birth,
          nullif(btrim(p_address), ''), nullif(btrim(p_emergency_name), ''), nullif(btrim(p_emergency_phone), ''),
          nullif(btrim(p_goals), ''), nullif(btrim(p_notes), ''), now())
  returning id, member_code into v_member;

  insert into public.memberships (member_id, package_id) values (v_member.id, v_pkg.id) returning id into v_ms;

  insert into public.invoices (member_id, membership_id, description, amount, discount, due_date)
  values (v_member.id, v_ms,
          'Membership: ' || v_pkg.name || ' (' || v_pkg.duration_days || ' days)',
          v_pkg.price, v_discount, private.today())
  returning id, invoice_no, total into v_inv;

  if coalesce(p_pay_amount, 0) > 0 then
    insert into public.payments (invoice_id, amount, method, reference)
    values (v_inv.id, p_pay_amount, p_method, nullif(btrim(p_reference), ''));
    v_paid := p_pay_amount;
  end if;

  return jsonb_build_object(
    'member_id',         v_member.id,
    'member_code',       v_member.member_code,
    'membership_id',     v_ms,
    'membership_status', (select status::text from public.memberships where id = v_ms),
    'invoice_id',        v_inv.id,
    'invoice_no',        v_inv.invoice_no,
    'invoice_status',    (select status::text from public.invoices where id = v_inv.id),
    'total',             v_inv.total,
    'paid',              v_paid,
    'package',           v_pkg.name
  );
end $$;

create or replace function public.report_summary(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_result jsonb;
begin
  if not private.is_manager('reports') then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'choose a valid date range (at most 13 months)' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'collected',      coalesce((select sum(p.amount) from public.payments p
                                 where (p.received_at at time zone private.gym_tz())::date between p_from and p_to), 0),
    'by_method',      coalesce((select jsonb_agg(jsonb_build_object('method', x.method, 'total', x.total) order by x.total desc)
                                  from (select p.method, sum(p.amount) as total from public.payments p
                                         where (p.received_at at time zone private.gym_tz())::date between p_from and p_to
                                         group by p.method) x), '[]'::jsonb),
    'invoiced',       coalesce((select sum(i.total) from public.invoices i
                                 where i.status <> 'void' and (i.created_at at time zone private.gym_tz())::date between p_from and p_to), 0),
    'outstanding',    coalesce((select sum(i.total - coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id), 0))
                                  from public.invoices i where i.status = 'pending'), 0),
    'new_members',    (select count(*) from public.members m
                        where (m.created_at at time zone private.gym_tz())::date between p_from and p_to),
    'visits',         (select count(*) from public.attendance a where a.allowed and a.attended_on between p_from and p_to),
    'denied',         (select count(*) from public.attendance a where not a.allowed and a.attended_on between p_from and p_to),
    'active_members', (select count(distinct ms.member_id) from public.memberships ms
                        where ms.status = 'active' and ms.start_date <= private.today() and ms.end_date >= private.today()),
    'expiring_30',    (select count(*) from public.memberships ms
                        where ms.status = 'active' and ms.end_date between private.today() and private.today() + 30),
    'top_packages',   coalesce((select jsonb_agg(jsonb_build_object('name', y.name, 'count', y.cnt) order by y.cnt desc)
                                  from (select pk.name, count(*) as cnt from public.memberships ms
                                          join public.packages pk on pk.id = ms.package_id
                                         where (ms.created_at at time zone private.gym_tz())::date between p_from and p_to
                                         group by pk.name) y), '[]'::jsonb)
  ) into v_result;
  return v_result;
end $$;

create or replace function public.renew_membership(
  p_member_id  uuid,
  p_package_id uuid,
  p_discount   numeric default 0,
  p_pay_amount numeric default null,
  p_method     public.payment_method default 'cash',
  p_reference  text default null
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  c_staff_max_discount constant numeric := 0.20;
  v_member   public.members;
  v_pkg      public.packages;
  v_ms       uuid;
  v_inv      record;
  v_paid     numeric(12, 2) := 0;
  v_discount numeric(12, 2) := coalesce(p_discount, 0);
begin
  if not private.is_operator() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_member from public.members where id = p_member_id;
  if not found then raise exception 'member not found' using errcode = '23503'; end if;
  if v_member.is_archived then raise exception 'this member is archived' using errcode = '23514'; end if;

  if exists (select 1 from public.memberships where member_id = p_member_id and status = 'pending') then
    raise exception 'this member already has an unpaid membership; pay or cancel it first' using errcode = '23505';
  end if;

  select * into v_pkg from public.packages where id = p_package_id and is_active;
  if not found then raise exception 'this package is not available' using errcode = '23503'; end if;

  if v_discount < 0 or v_discount >= v_pkg.price then
    raise exception 'discount must be at least 0 and less than the package price' using errcode = '23514';
  end if;
  if v_discount > v_pkg.price * c_staff_max_discount and not private.is_manager('billing') then
    raise exception 'a discount above 20 percent needs an owner' using errcode = '42501';
  end if;

  insert into public.memberships (member_id, package_id) values (p_member_id, v_pkg.id) returning id into v_ms;

  insert into public.invoices (member_id, membership_id, description, amount, discount, due_date)
  values (p_member_id, v_ms,
          'Renewal: ' || v_pkg.name || ' (' || v_pkg.duration_days || ' days)',
          v_pkg.price, v_discount, private.today())
  returning id, invoice_no, total into v_inv;

  if coalesce(p_pay_amount, 0) > 0 then
    insert into public.payments (invoice_id, amount, method, reference)
    values (v_inv.id, p_pay_amount, p_method, nullif(btrim(p_reference), ''));
    v_paid := p_pay_amount;
  end if;

  return jsonb_build_object(
    'member_id',         p_member_id,
    'member_code',       v_member.member_code,
    'membership_id',     v_ms,
    'membership_status', (select status::text from public.memberships where id = v_ms),
    'invoice_id',        v_inv.id,
    'invoice_no',        v_inv.invoice_no,
    'invoice_status',    (select status::text from public.invoices where id = v_inv.id),
    'total',             v_inv.total,
    'paid',              v_paid,
    'package',           v_pkg.name
  );
end $$;

-- =================== 0009_member_care_and_fixes.sql ===================
-- ============================================================================
--  0009_member_care_and_fixes.sql
--
--  1. Phone numbers: members.phone keeps what was typed; members.phone_key holds the same number in ONE clean
--     format (digits only, with country code: 923001234567). "0300 1234567", "03001234567" and "+92-300-1234567"
--     are now the same person for check-in, search and the duplicate check.
--  2. Cancelling a membership that is still waiting for payment also closes its invoice, and an invoice of a
--     cancelled membership takes no more money. Payments already received stay in the ledger.
--  3. The 20 % discount limit (and the package price) is enforced on the invoice itself, not only in the
--     admission / renewal functions, so it cannot be bypassed by writing to the table directly.
--
--  Run it BEFORE publishing the matching app version. The older app keeps working with it. Safe to run again.
-- ============================================================================

-- ---- 1. phone numbers -------------------------------------------------------------------------------------
-- Same rules as normalizePhone() in src/lib/phone.ts. Numbers without a country code are Pakistani (+92).
create or replace function private.normalize_phone(p_phone text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  d      text    := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  v_plus boolean := btrim(coalesce(p_phone, '')) like '+%';
begin
  if v_plus or d like '00%' then
    if not v_plus then d := substr(d, 3); end if;
    if d ~ '^920[0-9]{9,10}$' then d := '92' || substr(d, 4); end if;   -- +92 (0)300 ...
    return d;
  end if;
  if d ~ '^920[0-9]{9,10}$' then return '92' || substr(d, 4); end if;
  if d ~ '^0[1-9][0-9]{8,9}$' then return '92' || substr(d, 2); end if;  -- 0300 1234567, 042 35123456
  if d ~ '^3[0-9]{9}$' then return '92' || d; end if;                    -- 300 1234567
  return d;
end $$;
revoke all on function private.normalize_phone(text) from public, anon;

alter table public.members add column if not exists phone_key text;

create or replace function private.members_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := (select auth.uid());
  v_dup    text;
  -- the only columns a member may edit about themselves (phone_key follows phone, see below)
  v_self_cols constant text[] := array['phone', 'phone_key', 'email', 'address', 'emergency_contact_name',
                                       'emergency_contact_phone', 'fitness_goals', 'updated_at'];
begin
  new.phone_key := private.normalize_phone(new.phone); -- always derived, whatever was sent

  if tg_op = 'INSERT' then
    new.member_code := 'M-' || lpad(nextval('private.member_code_seq')::text, 6, '0');
    new.qr_token    := gen_random_uuid();
    if v_caller is not null then
      new.created_by := v_caller;
      if not private.is_admin() then new.profile_id := null; end if;
    end if;
  else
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
  end if;

  -- One live member per phone number. Checked only when the number is new or the member comes back from the archive,
  -- so duplicates that already existed do not block unrelated edits.
  if not new.is_archived
     and (tg_op = 'INSERT'
          or new.phone_key is distinct from private.normalize_phone(old.phone)
          or old.is_archived) then
    if char_length(new.phone_key) < 5 then
      raise exception 'a valid phone number is required' using errcode = '23514';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('member-phone:' || new.phone_key, 0)); -- two desks at once
    select member_code into v_dup from public.members
     where phone_key = new.phone_key and id <> new.id and not is_archived limit 1;
    if found then
      if v_caller is not null and not private.is_staff() then
        raise exception 'this phone number is already in use' using errcode = '23505';
      end if;
      raise exception 'a member with this phone number already exists (%)', v_dup using errcode = '23505';
    end if;
  end if;
  return new;
end $$;

-- Fill the new column for existing members without writing one audit entry per member.
alter table public.members disable trigger user;
update public.members set phone_key = private.normalize_phone(phone)
 where phone_key is distinct from private.normalize_phone(phone);
alter table public.members enable trigger user;
create index if not exists members_phone_key_idx on public.members (phone_key);

-- Same view as before + phone_key as the last column (used by the search box).
create or replace view public.members_overview with (security_invoker = true) as
select
  m.id, m.member_code, m.full_name, m.phone, m.email, m.photo_path, m.is_archived, m.created_at,
  cur.plan_name,
  cur.start_date,
  cur.end_date,
  coalesce(cur.effective_status, 'none') as membership_status,
  (select coalesce(sum(i.total), 0) from public.invoices i where i.member_id = m.id and i.status = 'pending')
  - (select coalesce(sum(pay.amount), 0) from public.payments pay
       join public.invoices i on i.id = pay.invoice_id
      where i.member_id = m.id and i.status = 'pending') as balance_due,
  m.phone_key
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

-- ---- 2 + 3. invoices --------------------------------------------------------------------------------------
create or replace function private.invoices_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c_staff_max_discount constant numeric := 0.20; -- keep equal to admit_member() / renew_membership()
  v_caller uuid := (select auth.uid());
  v_price  numeric(12, 2);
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
    if v_caller is not null and not private.is_manager('billing') then
      if new.membership_id is not null then
        select p.price into v_price from public.memberships ms
          join public.packages p on p.id = ms.package_id where ms.id = new.membership_id;
        if new.amount <> v_price then
          raise exception 'a membership invoice must use the package price' using errcode = '42501';
        end if;
      end if;
      if new.discount > new.amount * c_staff_max_discount then
        raise exception 'a discount above 20 percent needs an owner' using errcode = '42501';
      end if;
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

  if new.amount is distinct from old.amount or new.discount is distinct from old.discount then
    if exists (select 1 from public.payments where invoice_id = old.id) then
      raise exception 'amounts cannot change after a payment was recorded' using errcode = '42501';
    end if;
    if v_caller is not null and not private.is_manager('billing') then
      raise exception 'only an owner can change the amount of an invoice' using errcode = '42501';
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'paid' then
      if pg_trigger_depth() = 1 then
        raise exception 'an invoice becomes paid only by recording payments' using errcode = '42501';
      end if;
    elsif new.status = 'void' and old.status = 'pending' then
      -- depth > 1: closed by the database itself because its membership was cancelled (memberships_after_cancel)
      if pg_trigger_depth() = 1 then
        if v_caller is not null and not private.is_manager('billing') then
          raise exception 'only an owner can void an invoice' using errcode = '42501';
        end if;
        if exists (select 1 from public.payments where invoice_id = old.id) then
          raise exception 'an invoice with payments cannot be voided' using errcode = '42501';
        end if;
      end if;
    else
      raise exception 'invoice cannot go from % to %', old.status, new.status using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- A membership cancelled before it was paid: nothing is owed for it any more.
create or replace function private.memberships_after_cancel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'cancelled' and old.status = 'pending' then
    update public.invoices set status = 'void' where membership_id = new.id and status = 'pending';
  end if;
  return null;
end $$;
drop trigger if exists memberships_after_cancel on public.memberships;
create trigger memberships_after_cancel after update of status on public.memberships
  for each row execute function private.memberships_after_cancel();

-- Second lock on the same door: never take money for a cancelled membership.
create or replace function private.payments_before_insert() returns trigger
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
  if exists (select 1 from public.memberships where id = v_inv.membership_id and status = 'cancelled') then
    raise exception 'the membership of invoice % was cancelled; sell a new package instead', v_inv.invoice_no
      using errcode = '23514';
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

-- A receptionist cannot sell a package that was taken off sale (it could be a cheaper, old one).
create or replace function private.memberships_package_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_manager('billing')
     and not exists (select 1 from public.packages where id = new.package_id and is_active) then
    raise exception 'this package is not available' using errcode = '23503';
  end if;
  return new;
end $$;
drop trigger if exists memberships_package_guard on public.memberships;
create trigger memberships_package_guard before insert on public.memberships
  for each row execute function private.memberships_package_guard();

revoke all on function private.memberships_after_cancel(), private.memberships_package_guard() from public, anon;

-- Close open invoices that were left behind by earlier cancellations.
alter table public.invoices disable trigger invoices_guard;
update public.invoices i set status = 'void'
  from public.memberships ms
 where ms.id = i.membership_id and ms.status = 'cancelled' and i.status = 'pending';
alter table public.invoices enable trigger invoices_guard;

-- Result list: members who paid in full for a membership that never started (the old problem).
-- Empty = nobody was affected. Anyone listed here still needs a membership or their money back.
select m.member_code, m.full_name, m.phone, i.invoice_no, i.total, i.paid_at
  from public.invoices i
  join public.memberships ms on ms.id = i.membership_id
  join public.members m on m.id = i.member_id
 where i.status = 'paid' and ms.status = 'cancelled' and ms.start_date is null
 order by i.paid_at;

-- =================== 0010_website_settings.sql ===================
-- ============================================================================
--  0010_website_settings.sql
--
--  The public website can be edited by the super admin (Super Admin → Website): colours, texts, lists and photos.
--  Nothing in the existing management tables or rules changes.
--
--  1. website_settings: one row with everything that was saved. Empty = the website shows its original texts.
--     Only the super admin can read or change it here; the public page reads it on the server.
--  2. A public storage bucket "website" for the photos. Only the super admin can add or remove files.
--  3. The sample gym name becomes "Fitness GYM". A name you chose yourself is left alone.
--
--  Run it BEFORE publishing the matching app version. Safe to run again.
-- ============================================================================

-- ---- 1. content -------------------------------------------------------------------------------------------
create table if not exists public.website_settings (
  id         boolean primary key default true check (id),
  content    jsonb not null default '{}' check (jsonb_typeof(content) = 'object' and length(content::text) <= 200000),
  updated_at timestamptz not null default now()
);
insert into public.website_settings (id) values (true) on conflict (id) do nothing;

revoke all on public.website_settings from public, anon, authenticated;
grant select on public.website_settings to authenticated, service_role;
grant update (content) on public.website_settings to authenticated;

alter table public.website_settings enable row level security;
drop policy if exists website_read on public.website_settings;
create policy website_read on public.website_settings for select to authenticated
  using ((select private.current_user_role()) = 'super_admin');
drop policy if exists website_update on public.website_settings;
create policy website_update on public.website_settings for update to authenticated
  using ((select private.current_user_role()) = 'super_admin')
  with check ((select private.current_user_role()) = 'super_admin');

drop trigger if exists touch_website_settings on public.website_settings;
create trigger touch_website_settings before update on public.website_settings
  for each row execute function private.touch_updated_at();
drop trigger if exists audit_website_settings on public.website_settings;
create trigger audit_website_settings after insert or update or delete on public.website_settings
  for each row execute function private.audit_row();

-- ---- 2. photos --------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('website', 'website', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists website_files_read on storage.objects;
create policy website_files_read on storage.objects for select to authenticated
  using (bucket_id = 'website' and (select private.current_user_role()) = 'super_admin');
drop policy if exists website_files_insert on storage.objects;
create policy website_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'website' and (select private.current_user_role()) = 'super_admin');
drop policy if exists website_files_delete on storage.objects;
create policy website_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'website' and (select private.current_user_role()) = 'super_admin');

-- ---- 3. name ----------------------------------------------------------------------------------------------
update public.gym_settings set name = 'Fitness GYM' where lower(btrim(name)) = 'fitcore gym';
