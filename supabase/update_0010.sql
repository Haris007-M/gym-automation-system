-- RUN ONCE in Supabase SQL Editor, BEFORE publishing the new app version. Adds migration 0010.
-- (Needs 0001-0009 already run. Safe to run again.)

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
