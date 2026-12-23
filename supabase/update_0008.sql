-- RUN ONCE in Supabase SQL Editor. Adds migration 0008 (choose which owner-level pages a receptionist gets).
-- (Needs 0001-0007 already run. Safe to run again.)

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
