-- RUN ONCE in Supabase SQL Editor, BEFORE publishing the new app version. Adds migration 0009.
-- (Needs 0001-0008 already run. Safe to run again.)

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
