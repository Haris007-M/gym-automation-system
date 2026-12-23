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
