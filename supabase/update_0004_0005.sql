-- RUN ONCE in Supabase SQL Editor (you already ran 0001-0003). Adds migrations 0004 + 0005.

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
