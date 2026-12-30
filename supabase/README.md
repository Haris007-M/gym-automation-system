# Supabase setup

Database for the gym system: single gym, roles `super_admin`, `gym_owner`, `receptionist`, `member`.

## 1. Create the project and connect the app

1. Create a project at <https://supabase.com> (any region close to you).
2. **Project Settings → API**: copy the *Project URL*, the *anon / publishable* key and the *service_role* key.
3. Copy `.env.example` to `.env.local` and fill the three values.
   - The `service_role` key bypasses all security. It is used **only on the server** and must never be pasted into browser code, chat or a public repository.

## 2. Lock down sign-ups (important)

**Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up".
Accounts are created by staff from inside the app (a later step), so strangers cannot register themselves.
Also turn on "Confirm email" and keep password length at 8 or more.

## 3. Run the migrations in order

Open **SQL Editor → New query**, paste each file completely, press **Run**:

1. `migrations/0001_schema.sql` — tables, business rules, check-in functions
2. `migrations/0002_security.sql` — privileges, Row Level Security, private file bucket
3. `migrations/0003_seed.sql` — sample packages (edit the prices if you like)
4. `migrations/0004_force_password_change.sql` — "temporary password" flag (users must choose their own password at first login)
5. `migrations/0005_dashboard_stats.sql` — summary functions that feed the dashboard charts
6. `migrations/0006_admission.sql` — the front-desk admission (member + membership + invoice + payment in one transaction)
7. `migrations/0007_read_only_views.sql` — super admin is read-only in the owner/reception views, renewals, owner reports
8. `migrations/0008_receptionist_full_access.sql` — the owner picks which owner-level pages (packages, requests, reports, audit logs, billing controls) a receptionist gets; safe to re-run
9. `migrations/0009_member_care_and_fixes.sql` — one clean format for phone numbers, cancelled memberships close their invoice, the discount limit is enforced on the invoice itself; safe to re-run. Run it **before** publishing the matching app version
10. `migrations/0010_website_settings.sql` — the super admin edits the public website (colours, texts, photos); safe to re-run

(`setup_all.sql` is 1–10 in one file, for a brand-new project. If you already ran 1–3, run only the newer ones in order; `update_0006.sql` / `update_0007.sql` / `update_0008.sql` / `update_0009.sql` / `update_0010.sql` are just files 6, 7, 8, 9 and 10.)

(With the Supabase CLI: `supabase link` then `supabase db push` does the same.)

## 4. Create the first Super Admin

1. **Authentication → Users → Add user** → enter your email and a strong password (tick *Auto Confirm User*).
2. In the **SQL Editor** run (use your email):

```sql
update public.profiles set role = 'super_admin', full_name = 'Your Name'
where email = 'you@example.com';
```

Everything else (owner, receptionists, members) is created from the app afterwards.

## What the database enforces by itself

| Rule | How |
| --- | --- |
| Not logged in → no access at all | `anon` has no privileges |
| A user can never raise their own role | trigger `profiles_guard` |
| Owners manage receptionists/members; only a super admin manages owners | trigger `profiles_guard` |
| Members see only their own profile, invoices, payments, attendance | Row Level Security |
| An invoice becomes *paid* only by recording payments | trigger `invoices_guard` |
| No overpayment; payments can never be edited or deleted | triggers on `payments` |
| A membership activates only after its invoice is fully paid; renewals continue after the current end date | `payments_after_insert` + `activate_membership` |
| Check-in is validated on the server (active, paid, not expired/suspended), one visit per day | `check_in_member()` |
| QR pass can be re-issued, never edited by hand | `rotate_qr_token()` |
| Every important change is logged and the log cannot be edited | `audit_logs` + `audit_row()` |
| Photos and ID documents are private; members see only their own | private `member-files` bucket policies |
| Records are never deleted (members are *archived*) | no delete privilege / policy |

## Tables

`gym_settings` · `profiles` · `members` · `packages` · `memberships` · `invoices` · `payments` · `attendance` · `membership_requests` · `visitors` · `audit_logs` · view `members_overview`

Storage paths: `member-files/<member_id>/photo`, `member-files/<member_id>/id-document` (no extension: a new upload replaces the old file).

## Daily job

`select public.expire_memberships();` marks finished memberships as *expired*. Check-in does **not** depend on it
(it checks dates itself), it just keeps reports tidy. Run it nightly from n8n or `pg_cron` later.

## Testing the rules locally

```powershell
npm run db:test
```

Runs all migrations in an in-memory Postgres and checks 230+ security scenarios (each role, each forbidden action).
Run it again after any change to the SQL files.

## Good to know

- Corrections to payments: payments are an append-only ledger. A wrong, **unpaid** invoice is voided by the owner; refunds/adjustments will be added as their own feature if you need them.
- Rows are never hard-deleted. To remove a member from lists, set `is_archived = true`; to stop a staff login, set the profile `status = 'suspended'`.
- Adding Trainer / Accountant roles later is one line: `alter type public.user_role add value 'trainer';` plus policies.

## Login settings (Supabase dashboard → Authentication → URL Configuration)

- **Site URL**: your site address (`http://localhost:3000` while developing, your https domain in production).
- **Redirect URLs**: add `http://localhost:3000/auth/callback` (and the same path on your production domain).
  Password-reset e-mails only work for addresses on this list.
- Set `NEXT_PUBLIC_SITE_URL` in `.env.local` to the same site address.
