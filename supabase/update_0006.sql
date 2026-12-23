-- RUN ONCE in Supabase SQL Editor. Adds migration 0006 (front-desk admission).
-- (Needs 0001-0005 already run.)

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
