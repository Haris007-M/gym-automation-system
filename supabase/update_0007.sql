-- RUN ONCE in Supabase SQL Editor. Adds migration 0007 (read-only switch view for the super admin, renewals, owner reports).
-- (Needs 0001-0006 already run.)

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
