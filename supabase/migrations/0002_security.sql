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
