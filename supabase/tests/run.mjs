// Runs all migrations on an in-memory Postgres (PGlite) with a tiny stand-in for
// Supabase's auth / storage schemas, then checks the security rules from every role's view.
//   npm run db:test
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { memberSearchFilter, normalizePhone } from "../../src/lib/phone.ts"; // plain TypeScript: needs Node 22.18 or newer

const dir = dirname(fileURLToPath(import.meta.url));
const migration = (f) => readFileSync(join(dir, "..", "migrations", f), "utf8");

const db = new PGlite();

// ---- stand-in for the parts of Supabase the migrations rely on -------------------------
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated, service_role;
  grant select, insert, update, delete on storage.objects to authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable
    as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
`);
for (const f of ["0001_schema.sql", "0002_security.sql", "0003_seed.sql", "0004_force_password_change.sql", "0005_dashboard_stats.sql", "0006_admission.sql", "0007_read_only_views.sql", "0008_receptionist_full_access.sql", "0008_receptionist_full_access.sql", "0009_member_care_and_fixes.sql", "0009_member_care_and_fixes.sql", "0010_website_settings.sql", "0010_website_settings.sql"]) await db.exec(migration(f)); // 0008 to 0010 twice: they must be re-runnable

// ---- tiny test toolkit --------------------------------------------------------------------
let passed = 0;
const failures = [];
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const U = { super: id(1), owner: id(2), recep: id(3), m1: id(4), m2: id(5), recep2: id(6) };

const q = async (sql, params = []) => (await db.query(sql, params)).rows;

async function as(user, fn) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${user}', false)`);
  await db.exec("set role authenticated");
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.exec("select set_config('request.jwt.claim.sub', '', false)");
  }
}
async function asAnon(fn) {
  await db.exec("set role anon");
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}
function ok(name, cond, extra = "") {
  if (cond) passed++;
  else failures.push(`${name} ${extra}`);
}
async function denied(name, fn, pattern = /./) {
  try {
    await fn();
    failures.push(`${name} — expected an error but it succeeded`);
  } catch (e) {
    if (pattern.test(e.message)) passed++;
    else failures.push(`${name} — wrong error: ${e.message}`);
  }
}

// ---- people --------------------------------------------------------------------------------
for (const [k, uid] of Object.entries(U)) {
  await db.query("insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)", [
    uid,
    `${k}@test.local`,
    JSON.stringify({ full_name: k, role: "super_admin" }), // a hostile client tries to self-assign a role
  ]);
}
ok("new sign-ups always start as member (metadata role ignored)",
  (await q("select count(*)::int c from public.profiles where role = 'member'"))[0].c === 6);
await db.exec(`
  update public.profiles set role = 'super_admin'  where id = '${U.super}';
  update public.profiles set role = 'gym_owner'    where id = '${U.owner}';
  update public.profiles set role = 'receptionist' where id in ('${U.recep}', '${U.recep2}');
`);

const pkg = async (name) => (await q("select id from public.packages where name = $1", [name]))[0].id;
const monthly = await pkg("Monthly");
const quarterly = await pkg("Quarterly");

// ---- anonymous visitors get nothing ----------------------------------------------------------
for (const t of ["members", "profiles", "invoices", "payments", "packages", "audit_logs", "members_overview"]) {
  await denied(`anon cannot read ${t}`, () => asAnon(() => q(`select * from public.${t}`)), /permission denied/);
}
await denied("anon cannot call check-in", () => asAnon(() => q("select public.check_in_member(null, gen_random_uuid())")), /permission denied/);

// ---- reception: admission → invoice → payment → activation --------------------------------------
const hackToken = id(999);
const m1 = await as(U.recep, async () =>
  (await q(
    `insert into public.members (full_name, phone, email, profile_id, qr_token, member_code)
     values ('Ali Khan', '03001234567', 'ali@test.local', $1, $2, 'HACK') returning id, member_code, qr_token`,
    [U.m1, hackToken],
  ))[0],
).catch((e) => ({ error: e.message }));
ok("receptionist cannot set member_code / qr_token (column privilege)", !!m1.error && /permission denied/.test(m1.error), m1.error);

const mk = async (name, phone) =>
  as(U.recep, async () =>
    (await q(`insert into public.members (full_name, phone) values ($1, $2) returning id, member_code, qr_token`, [name, phone]))[0]);
const ali = await mk("Ali Khan", "03001234567");
const sara = await mk("Sara Ahmed", "03007654321");
ok("member code is generated", /^M-\d{6}$/.test(ali.member_code));
ok("member codes are unique and sequential", ali.member_code !== sara.member_code);
await db.exec(`update public.members set profile_id = '${U.m1}' where id = '${ali.id}';
               update public.members set profile_id = '${U.m2}' where id = '${sara.id}';`);

const ms1 = await as(U.recep, async () =>
  (await q("insert into public.memberships (member_id, package_id) values ($1, $2) returning id, status::text", [ali.id, monthly]))[0]);
ok("new membership starts pending", ms1.status === "pending");
await denied("receptionist cannot insert an already-active membership",
  () => as(U.recep, () => q("insert into public.memberships (member_id, package_id, status) values ($1, $2, 'active')", [ali.id, monthly])),
  /permission denied/);

const inv1 = await as(U.recep, async () =>
  (await q(
    `insert into public.invoices (member_id, membership_id, description, amount, discount)
     values ($1, $2, 'Monthly plan', 5000, 500) returning id, invoice_no, total::float8 as total, status::text`,
    [ali.id, ms1.id],
  ))[0]);
ok("invoice total = amount - discount", inv1.total === 4500);
ok("invoice number generated", /^INV-\d{6}$/.test(inv1.invoice_no));
ok("invoice starts pending", inv1.status === "pending");
await denied("receptionist cannot mark an invoice paid by hand",
  () => as(U.recep, () => q("update public.invoices set status = 'paid' where id = $1", [inv1.id])), /becomes paid only by recording payments/);
await denied("receptionist cannot void an invoice",
  () => as(U.recep, () => q("update public.invoices set status = 'void' where id = $1", [inv1.id])), /only an owner can void/);
await denied("overpayment is rejected",
  () => as(U.recep, () => q("insert into public.payments (invoice_id, amount, method) values ($1, 5000, 'cash')", [inv1.id])), /exceeds the amount due/);

await as(U.recep, () => q("insert into public.payments (invoice_id, amount, method, reference) values ($1, 2000, 'cash', 'r1')", [inv1.id]));
ok("partial payment keeps invoice pending",
  (await q("select status::text s from public.invoices where id = $1", [inv1.id]))[0].s === "pending");
ok("partial payment keeps membership pending",
  (await q("select status::text s from public.memberships where id = $1", [ms1.id]))[0].s === "pending");
const denyPending = await as(U.recep, async () => (await q("select public.check_in_member($1, null, 'manual') r", [ali.id]))[0].r);
ok("check-in denied while payment is pending", denyPending.allowed === false && denyPending.reason === "payment_pending", JSON.stringify(denyPending));

await as(U.recep, () => q("insert into public.payments (invoice_id, amount, method) values ($1, 2500, 'bank_transfer')", [inv1.id]));
ok("full payment marks invoice paid",
  (await q("select status::text s, paid_at is not null p from public.invoices where id = $1", [inv1.id]))[0].s === "paid");
const act = (await q(
  `select status::text s, start_date::text sd, end_date::text ed, (end_date - start_date) len,
          (start_date = private.today()) today from public.memberships where id = $1`, [ms1.id]))[0];
ok("full payment activates membership from today for the plan length", act.s === "active" && act.today && act.len === 29, JSON.stringify(act));
ok("received_by is stamped from the JWT, not the client",
  (await q("select received_by::text r from public.payments limit 1"))[0].r === U.recep);
await denied("paid invoice takes no more payments",
  () => as(U.recep, () => q("insert into public.payments (invoice_id, amount, method) values ($1, 1, 'cash')", [inv1.id])), /cannot take payments/);

await denied("payments cannot be edited (privilege)", () => as(U.recep, () => q("update public.payments set amount = 1")), /permission denied/);
await denied("payments cannot be deleted (privilege)", () => as(U.owner, () => q("delete from public.payments")), /permission denied/);
await denied("payments are immutable even for the server", () => q("update public.payments set amount = 1"), /append-only/);
await denied("audit log is immutable even for the server", () => q("delete from public.audit_logs"), /append-only/);

// ---- check-in ----------------------------------------------------------------------------------------
const tokenOf = async (mid) => (await q("select qr_token::text t from public.members where id = $1", [mid]))[0].t;
const ci1 = await as(U.recep, async () => (await q("select public.check_in_member(null, $1) r", [await tokenOf(ali.id)]))[0].r);
ok("valid QR check-in allowed", ci1.allowed === true && ci1.already_checked_in === false && ci1.days_left === 29, JSON.stringify(ci1));
const ci2 = await as(U.recep, async () => (await q("select public.check_in_member(null, $1) r", [await tokenOf(ali.id)]))[0].r);
ok("second check-in the same day is flagged, not duplicated", ci2.allowed === true && ci2.already_checked_in === true);
ok("only one allowed attendance row per member per day",
  (await q("select count(*)::int c from public.attendance where allowed and member_id = $1", [ali.id]))[0].c === 1);
const unknown = await as(U.recep, async () => (await q("select public.check_in_member(null, gen_random_uuid()) r"))[0].r);
ok("unknown QR is rejected", unknown.allowed === false && unknown.reason === "unknown_member");
await denied("a member cannot run check-in", () => as(U.m1, () => q("select public.check_in_member($1, null, 'manual')", [ali.id])), /only staff/);

// ---- renewal extends instead of overlapping ---------------------------------------------------------------
const ms2 = await as(U.recep, async () => (await q("insert into public.memberships (member_id, package_id) values ($1, $2) returning id", [ali.id, quarterly]))[0]);
const inv2 = await as(U.recep, async () =>
  (await q("insert into public.invoices (member_id, membership_id, description, amount) values ($1, $2, 'Quarterly', 13500) returning id", [ali.id, ms2.id]))[0]);
await as(U.recep, () => q("insert into public.payments (invoice_id, amount, method) values ($1, 13500, 'card')", [inv2.id]));
const ren = (await q(
  `select b.start_date = a.end_date + 1 as chained, (b.end_date - b.start_date) len
     from public.memberships a, public.memberships b where a.id = $1 and b.id = $2`, [ms1.id, ms2.id]))[0];
ok("renewal starts the day after the current period ends", ren.chained && ren.len === 89, JSON.stringify(ren));

// ---- reception limits ---------------------------------------------------------------------------------------
await denied("receptionist cannot change a membership status",
  () => as(U.recep, () => q("update public.memberships set status = 'suspended' where id = $1", [ms1.id])), /only an owner/);
await denied("receptionist cannot change membership dates",
  () => as(U.recep, () => q("update public.memberships set end_date = end_date + 100 where id = $1", [ms1.id])), /only an owner/);
await denied("receptionist cannot delete members", () => as(U.recep, () => q("delete from public.members")), /permission denied/);
ok("receptionist cannot change roles (RLS: 0 rows touched)",
  (await as(U.recep, () => q("update public.profiles set role = 'gym_owner' where id = $1 returning id", [U.recep2]))).length === 0
  && (await q("select role::text r from public.profiles where id = $1", [U.recep2]))[0].r === "receptionist");
ok("receptionist sees an empty audit log", (await as(U.recep, () => q("select 1 from public.audit_logs"))).length === 0);
await denied("receptionist cannot create packages",
  () => as(U.recep, () => q("insert into public.packages (name, duration_days, price) values ('Free', 30, 0)")), /row-level security/);
await denied("nobody can edit qr_token directly (only rotate_qr_token)",
  () => as(U.recep, () => q("update public.members set qr_token = gen_random_uuid() where id = $1", [ali.id])), /permission denied/);
const oldTok = await tokenOf(ali.id);
const newTok = await as(U.recep, async () => (await q("select public.rotate_qr_token($1)::text t", [ali.id]))[0].t);
ok("rotate_qr_token issues a different pass", newTok !== oldTok && newTok === (await tokenOf(ali.id)));
const oldScan = await as(U.recep, async () => (await q("select public.check_in_member(null, $1) r", [oldTok]))[0].r);
ok("old QR pass stops working after rotation", oldScan.allowed === false && oldScan.reason === "unknown_member");

// ---- member self-service & isolation ---------------------------------------------------------------------------
const mine = await as(U.m1, () => q("select id from public.members"));
ok("member sees only their own member row", mine.length === 1 && mine[0].id === ali.id);
ok("member sees only their own invoices", (await as(U.m1, () => q("select id from public.invoices"))).length === 2);
ok("member sees only their own payments", (await as(U.m1, () => q("select id from public.payments"))).length === 3);
ok("other member sees none of Ali's invoices/payments/memberships",
  (await as(U.m2, () => q("select id from public.invoices"))).length === 0
  && (await as(U.m2, () => q("select id from public.payments"))).length === 0
  && (await as(U.m2, () => q("select id from public.memberships"))).length === 0);
ok("member cannot see audit log", (await as(U.m1, () => q("select 1 from public.audit_logs"))).length === 0);
ok("member sees only their own profile", (await as(U.m1, () => q("select 1 from public.profiles"))).length === 1);
ok("member sees active plans", (await as(U.m1, () => q("select 1 from public.packages"))).length === 3);
ok("member can read their own attendance", (await as(U.m1, () => q("select 1 from public.attendance"))).length >= 1);
await as(U.m1, () => q("update public.members set phone = '03111111111' where id = $1", [ali.id]));
ok("member can update their own phone", (await q("select phone from public.members where id = $1", [ali.id]))[0].phone === "03111111111");
await denied("member cannot edit their name", () => as(U.m1, () => q("update public.members set full_name = 'Hacker' where id = $1", [ali.id])), /only edit their own contact/);
await denied("member cannot archive / unarchive themselves", () => as(U.m1, () => q("update public.members set is_archived = true where id = $1", [ali.id])), /only edit their own contact/);
await denied("member cannot create members", () => as(U.m1, () => q("insert into public.members (full_name, phone) values ('x', '03000000000')")), /row-level security/);
await denied("member cannot create invoices", () => as(U.m1, () => q("insert into public.invoices (member_id, description, amount) values ($1, 'free', 1)", [ali.id])), /row-level security/);
await denied("member cannot record payments", () => as(U.m1, () => q("insert into public.payments (invoice_id, amount, method) values ($1, 1, 'cash')", [inv1.id])), /row-level security|cannot take payments|permission/);
await denied("member cannot promote themselves", () => as(U.m1, () => q("update public.profiles set role = 'super_admin' where id = $1", [U.m1])), /cannot change your own role/);
ok("member cannot suspend another user (RLS: 0 rows touched)",
  (await as(U.m1, () => q("update public.profiles set status = 'suspended' where id = $1 returning id", [U.m2]))).length === 0
  && (await q("select status::text s from public.profiles where id = $1", [U.m2]))[0].s === "active");
ok("member cannot modify someone else's profile (0 rows)",
  (await as(U.m1, () => q("update public.profiles set full_name = 'x' where id = $1 returning id", [U.m2]))).length === 0);
ok("member cannot edit another member's contact (0 rows)",
  (await as(U.m1, () => q("update public.members set phone = '03999999999' where id = $1 returning id", [sara.id]))).length === 0);
const ov = await as(U.m1, () => q("select member_code, membership_status, balance_due::float8 b from public.members_overview"));
ok("members_overview respects RLS and shows status", ov.length === 1 && ov[0].membership_status === "active" && ov[0].b === 0, JSON.stringify(ov));
ok("reception sees everyone in members_overview", (await as(U.recep, () => q("select 1 from public.members_overview"))).length === 2);

// ---- cancellation request ---------------------------------------------------------------------------------------------
const req = await as(U.m1, async () => (await q("insert into public.membership_requests (member_id, membership_id, type, reason) values ($1, $2, 'cancellation', 'moving') returning id, status::text s", [ali.id, ms2.id]))[0]);
ok("request starts pending", req.s === "pending");
await denied("member cannot file a request against someone else's membership",
  () => as(U.m2, () => q("insert into public.membership_requests (member_id, membership_id, type) values ($1, $2, 'cancellation')", [sara.id, ms2.id])), /does not belong/);
await denied("member cannot file a request as another member",
  () => as(U.m2, () => q("insert into public.membership_requests (member_id, type) values ($1, 'renewal')", [ali.id])), /row-level security/);
ok("member cannot approve own request (0 rows)",
  (await as(U.m1, () => q("update public.membership_requests set status = 'approved' where id = $1 returning id", [req.id]))).length === 0);
ok("receptionist cannot approve a request (0 rows)",
  (await as(U.recep, () => q("update public.membership_requests set status = 'approved' where id = $1 returning id", [req.id]))).length === 0);
await as(U.owner, () => q("update public.membership_requests set status = 'approved', review_note = 'ok' where id = $1", [req.id]));
ok("approved cancellation closes the membership and stamps the reviewer",
  (await q("select status::text s from public.memberships where id = $1", [ms2.id]))[0].s === "cancelled"
  && (await q("select reviewed_by::text r from public.membership_requests where id = $1", [req.id]))[0].r === U.owner);
await denied("a reviewed request cannot be changed again",
  () => as(U.owner, () => q("update public.membership_requests set status = 'rejected' where id = $1", [req.id])), /already reviewed/);

// ---- owner powers -----------------------------------------------------------------------------------------------------------
await as(U.owner, () => q("update public.memberships set status = 'suspended' where id = $1", [ms1.id]));
const sus = await as(U.recep, async () => (await q("select public.check_in_member($1, null, 'manual') r", [ali.id]))[0].r);
ok("suspended membership is blocked at the door", sus.allowed === false && sus.reason === "membership_suspended", JSON.stringify(sus));
await as(U.owner, () => q("update public.memberships set status = 'active' where id = $1", [ms1.id]));
await denied("owner cannot activate a pending membership by hand",
  async () => {
    const m = await as(U.recep, async () => (await q("insert into public.memberships (member_id, package_id) values ($1, $2) returning id", [sara.id, monthly]))[0]);
    await as(U.owner, () => q("update public.memberships set status = 'active' where id = $1", [m.id]));
  }, /activation needs a paid invoice/);
const inv3 = await as(U.recep, async () => {
  const m = (await q("select id from public.memberships where member_id = $1 and status = 'pending'", [sara.id]))[0];
  return (await q("insert into public.invoices (member_id, membership_id, description, amount) values ($1, $2, 'x', 5000) returning id", [sara.id, m.id]))[0];
});
await as(U.owner, () => q("update public.invoices set status = 'void' where id = $1", [inv3.id]));
ok("voiding an unpaid invoice cancels its pending membership",
  (await q("select count(*)::int c from public.memberships where member_id = $1 and status = 'cancelled'", [sara.id]))[0].c === 1);
await denied("a paid invoice cannot be voided", () => as(U.owner, () => q("update public.invoices set status = 'void' where id = $1", [inv1.id])), /cannot go from paid/);
await denied("invoice amounts are locked after payment",
  () => as(U.owner, () => q("update public.invoices set amount = 1 where id = $1", [inv1.id])), /cannot change after a payment/);
await as(U.owner, () => q("insert into public.packages (name, duration_days, price) values ('Student', 30, 3500)"));
ok("owner can create packages", (await q("select 1 from public.packages where name = 'Student'")).length === 1);
await as(U.owner, () => q("update public.gym_settings set name = 'Iron House'"));
ok("owner can update gym settings", (await q("select name from public.gym_settings"))[0].name === "Iron House");
await denied("receptionist cannot update gym settings (0 rows)",
  async () => { if ((await as(U.recep, () => q("update public.gym_settings set name = 'x' returning id"))).length === 0) throw new Error("blocked"); }, /blocked/);

// role hierarchy
await denied("owner cannot create another owner", () => as(U.owner, () => q("update public.profiles set role = 'gym_owner' where id = $1", [U.m2])), /only a super admin/);
await denied("owner cannot touch the super admin", () => as(U.owner, () => q("update public.profiles set status = 'suspended' where id = $1", [U.super])), /only a super admin/);
await as(U.owner, () => q("update public.profiles set role = 'receptionist' where id = $1", [U.m2]));
ok("owner can make a receptionist", (await q("select role::text r from public.profiles where id = $1", [U.m2]))[0].r === "receptionist");
await as(U.super, () => q("update public.profiles set role = 'member' where id = $1", [U.m2]));
await as(U.super, () => q("update public.profiles set role = 'gym_owner' where id = $1", [U.recep2]));
ok("super admin can manage owners", (await q("select role::text r from public.profiles where id = $1", [U.recep2]))[0].r === "gym_owner");
await as(U.super, () => q("update public.profiles set role = 'receptionist' where id = $1", [U.recep2]));

// suspended staff lose everything immediately
await db.exec(`update public.profiles set status = 'suspended' where id = '${U.recep2}'`);
await denied("suspended receptionist cannot create members", () => as(U.recep2, () => q("insert into public.members (full_name, phone) values ('x', '03000000000')")), /row-level security/);
ok("suspended receptionist sees no members", (await as(U.recep2, () => q("select 1 from public.members"))).length === 0);
await db.exec(`update public.profiles set status = 'active' where id = '${U.recep2}'`);

// ---- expiry -------------------------------------------------------------------------------------------------------------------
await db.exec(`update public.memberships set start_date = start_date - 400, end_date = end_date - 400 where member_id = '${ali.id}' and status = 'active'`);
const exp = await as(U.recep, async () => (await q("select public.check_in_member($1, null, 'manual') r", [ali.id]))[0].r);
ok("expired membership is denied even before the nightly job", exp.allowed === false && exp.reason === "membership_expired", JSON.stringify(exp));
ok("members_overview shows expired", (await q("select membership_status s from public.members_overview where id = $1", [ali.id]))[0].s === "expired");
const flipped = await as(U.recep, async () => (await q("select public.expire_memberships() n"))[0].n);
ok("expire_memberships flips old memberships", flipped >= 1 && (await q("select count(*)::int c from public.memberships where status = 'active' and member_id = $1", [ali.id]))[0].c === 0);
await denied("members cannot run expire_memberships", () => as(U.m1, () => q("select public.expire_memberships()")), /not allowed/);

// ---- audit trail --------------------------------------------------------------------------------------------------------------------
const aud = await as(U.owner, () => q("select table_name, action, actor_id::text a from public.audit_logs"));
ok("owner can read the audit trail", aud.length > 20);
ok("audit trail records who acted", aud.some((r) => r.a === U.recep) && aud.some((r) => r.table_name === "payments"));

// ---- forced password change flag (only the server may touch it) ---------------------------------------------------------------------------
ok("must_change_password defaults to false", (await q("select must_change_password m from public.profiles where id = $1", [U.m1]))[0].m === false);
await db.exec(`update public.profiles set must_change_password = true where id = '${U.m1}'`); // server / service role
ok("server can force a password change", (await q("select must_change_password m from public.profiles where id = $1", [U.m1]))[0].m === true);
await denied("a user cannot clear their own flag from the browser",
  () => as(U.m1, () => q("update public.profiles set must_change_password = false where id = $1", [U.m1])), /permission denied/);
await denied("an owner cannot clear someone else's flag either",
  () => as(U.owner, () => q("update public.profiles set must_change_password = false where id = $1", [U.m1])), /permission denied/);
ok("a user can read their own flag", (await as(U.m1, () => q("select must_change_password m from public.profiles where id = $1", [U.m1])))[0].m === true);

// ---- dashboard chart summaries -----------------------------------------------------------------------------------------------------------
{
const statRows = (user, fn, ...args) => as(user, () => q(`select * from public.${fn}(${args.join(", ")})`));
const sum = (rows, key) => rows.reduce((s, r) => s + Number(r[key]), 0);

const daily = await statRows(U.recep, "stats_checkins_by_day", 14);
ok("check-in chart returns one row per day (gaps filled with 0)", daily.length === 14);
const allowedTotal = (await q("select count(*)::int c from public.attendance where allowed and attended_on >= private.today() - 13"))[0].c;
ok("check-in chart totals match the attendance table", sum(daily, "visits") === allowedTotal, `${sum(daily, "visits")} vs ${allowedTotal}`);
ok("days are returned oldest → newest", String(daily[0].bucket) < String(daily[13].bucket) || daily[0].bucket < daily[13].bucket);
ok("day count is capped at 90", (await statRows(U.recep, "stats_checkins_by_day", 5000)).length === 90);

const paid = (await q("select coalesce(sum(amount),0)::float8 s from public.payments"))[0].s;
const coll = await statRows(U.recep, "stats_collections_by_day", 7);
ok("collections chart has 7 days and matches recorded payments", coll.length === 7 && sum(coll, "total") === paid, `${sum(coll, "total")} vs ${paid}`);

const rev = await statRows(U.owner, "stats_revenue_by_month", 6);
ok("revenue chart has 6 months and matches recorded payments", rev.length === 6 && sum(rev, "total") === paid);
ok("super admin can read revenue", (await statRows(U.super, "stats_revenue_by_month", 3)).length === 3);
const activityRows = await statRows(U.owner, "stats_activity_by_day", 14);
ok("activity chart has 14 days", activityRows.length === 14);

const newMembers = await statRows(U.recep, "stats_new_members_by_month", 6);
const memberCount = (await q("select count(*)::int c from public.members"))[0].c;
ok("new-members chart counts every member", newMembers.length === 6 && sum(newMembers, "members") === memberCount);
const breakdown = await statRows(U.recep, "stats_membership_breakdown");
const liveMembers = (await q("select count(*)::int c from public.members where not is_archived"))[0].c;
ok("membership status breakdown covers every member", sum(breakdown, "members") === liveMembers);
ok("plan breakdown only lists real packages", (await statRows(U.recep, "stats_members_by_package")).every((r) => typeof r.package === "string"));

const mine = await statRows(U.m1, "stats_my_visits_by_week", 8);
const mineTotal = (await q("select count(*)::int c from public.attendance where allowed and member_id = $1 and attended_on >= date_trunc('week', private.today()::timestamp)::date - 49", [ali.id]))[0].c;
ok("member weekly chart has 8 weeks and counts only their own visits", mine.length === 8 && sum(mine, "visits") === mineTotal, `${sum(mine, "visits")} vs ${mineTotal}`);
const theirs = await statRows(U.m2, "stats_my_visits_by_week", 8);
ok("another member sees a different, own-only total", sum(theirs, "visits") <= (await q("select count(*)::int c from public.attendance where allowed"))[0].c - mineTotal);

await denied("member cannot read gym-wide check-ins", () => statRows(U.m1, "stats_checkins_by_day", 7), /not allowed/);
await denied("member cannot read revenue", () => statRows(U.m1, "stats_revenue_by_month", 6), /not allowed/);
await denied("receptionist cannot read revenue", () => statRows(U.recep, "stats_revenue_by_month", 6), /not allowed/);
await denied("receptionist cannot read the activity log chart", () => statRows(U.recep, "stats_activity_by_day", 7), /not allowed/);
await denied("anon cannot call any chart function", () => asAnon(() => q("select * from public.stats_checkins_by_day(7)")), /permission denied/);
await denied("anon cannot read revenue", () => asAnon(() => q("select * from public.stats_revenue_by_month(6)")), /permission denied/);
}

// ---- front-desk admission (one transaction) ------------------------------------------------------------------------------------------------
{
  const price = (await q("select price::float8 p from public.packages where id = $1", [monthly]))[0].p;
  const admit = async (user, o = {}) => {
    const a = { name: "Bilal Raza", phone: "0311" + String(Math.random()).slice(2, 9), terms: true, pkg: monthly, discount: 0, pay: null, method: "cash", ref: null, ...o };
    return as(user, async () =>
      (await q(
        "select public.admit_member($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) r",
        [a.name, a.phone, a.email ?? null, null, null, null, null, null, null, null, a.terms, a.pkg, a.discount, a.pay, a.method, a.ref],
      ))[0].r);
  };
  const count = async (t) => (await q(`select count(*)::int c from public.${t}`))[0].c;

  const paidNow = await admit(U.recep, { pay: price, ref: "RCPT-1" });
  ok("admission with full payment: member code issued", /^M-\d{6}$/.test(paidNow.member_code));
  ok("admission with full payment: invoice paid", paidNow.invoice_status === "paid" && paidNow.paid === price, JSON.stringify(paidNow));
  ok("admission with full payment: membership active the same moment", paidNow.membership_status === "active");
  const dates = (await q("select start_date, end_date, (end_date - start_date + 1)::int d from public.memberships where id = $1", [paidNow.membership_id]))[0];
  ok("membership runs for the package duration", dates.d === (await q("select duration_days d from public.packages where id = $1", [monthly]))[0].d);
  ok("the payment is recorded against the invoice", (await q("select count(*)::int c from public.payments where invoice_id = $1 and reference = 'RCPT-1'", [paidNow.invoice_id]))[0].c === 1);
  ok("the member terms date is stored", (await q("select terms_accepted_at is not null t from public.members where id = $1", [paidNow.member_id]))[0].t);

  const later = await admit(U.recep, {});
  ok("pay later: invoice pending and membership waits", later.invoice_status === "pending" && later.membership_status === "pending");
  const partial = await admit(U.recep, { pay: 1000 });
  ok("partial payment keeps membership pending", partial.invoice_status === "pending" && partial.membership_status === "pending");
  // finishing the payment later activates it
  await as(U.recep, () => q("insert into public.payments (invoice_id, amount, method) values ($1, $2, 'cash')", [partial.invoice_id, price - 1000]));
  ok("paying the rest activates the membership", (await q("select status::text s from public.memberships where id = $1", [partial.membership_id]))[0].s === "active");

  const disc = await admit(U.recep, { discount: price * 0.2, pay: price * 0.8 });
  ok("receptionist may give up to 20 percent discount", disc.total === price * 0.8 && disc.membership_status === "active");
  await denied("receptionist cannot give more than 20 percent", () => admit(U.recep, { discount: price * 0.3 }), /needs an owner/);
  const ownerDisc = await admit(U.owner, { discount: price * 0.5, pay: price * 0.5 });
  ok("owner may give a bigger discount", ownerDisc.total === price * 0.5);
  await denied("a discount equal to the price (free membership) is refused", () => admit(U.owner, { discount: price }), /less than the package price/);
  await denied("negative discount refused", () => admit(U.recep, { discount: -5 }), /at least 0/);

  const dupPhone = "0399" + String(Math.random()).slice(2, 9);
  await admit(U.recep, { phone: dupPhone });
  await denied("same phone number cannot be admitted twice", () => admit(U.recep, { phone: dupPhone }), /already exists \(M-\d+\)/);
  await denied("the gym rules must be accepted", () => admit(U.recep, { terms: false }), /gym rules/);
  await denied("blank name refused", () => admit(U.recep, { name: "   " }), /full name/);
  await denied("unknown package refused", () => admit(U.recep, { pkg: id(424242) }), /not available/);

  // atomic: an over-payment fails at the very end, and nothing before it may remain
  const before = { m: await count("members"), ms: await count("memberships"), i: await count("invoices"), p: await count("payments") };
  await denied("over-payment is refused", () => admit(U.recep, { pay: price + 1 }), /exceeds the amount due/);
  const after = { m: await count("members"), ms: await count("memberships"), i: await count("invoices"), p: await count("payments") };
  ok("a failed admission leaves nothing behind (all or nothing)", JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ before, after }));

  await db.exec("update public.packages set is_active = false where name = 'Quarterly'");
  await denied("an inactive package cannot be sold", () => admit(U.recep, { pkg: quarterly }), /not available/);
  await db.exec("update public.packages set is_active = true where name = 'Quarterly'");

  await denied("a member login cannot admit people", () => admit(U.m1, {}), /not allowed/);
  await denied("anon cannot admit people", () => asAnon(() => q("select public.admit_member('A','0300000000',null,null,null,null,null,null,null,null,true,$1,0,null,'cash',null)", [monthly])), /permission denied/);
  ok("the admission shows up in the audit trail", (await q("select count(*)::int c from public.audit_logs where table_name = 'members' and record_id = $1", [paidNow.member_id]))[0].c >= 1);
}


// ---- switch view = READ ONLY for the super admin (0007) ---------------------------------------------------------------------------------
{
  const inv = (await as(U.recep, () => q("insert into public.invoices (member_id, description, amount) values ($1, 'extra', 500) returning id", [ali.id])))[0];
  ok("super admin can READ members, invoices, payments, attendance, visitors, packages",
    (await as(U.super, async () => (await q("select count(*)::int c from public.members"))[0].c > 0 &&
      (await q("select count(*)::int c from public.invoices"))[0].c > 0 &&
      (await q("select count(*)::int c from public.payments"))[0].c >= 0 &&
      (await q("select count(*)::int c from public.attendance"))[0].c >= 0 &&
      (await q("select count(*)::int c from public.visitors"))[0].c >= 0 &&
      (await q("select count(*)::int c from public.packages"))[0].c > 0)));
  await denied("super admin cannot admit members", () => as(U.super, () => q("select public.admit_member('Zed','03001112222',null,null,null,null,null,null,null,null,true,$1,0,null,'cash',null)", [monthly])), /not allowed/);
  await denied("super admin cannot check members in", () => as(U.super, () => q("select public.check_in_member($1, null, 'manual')", [ali.id])), /only staff/);
  await denied("super admin cannot issue a new QR pass", () => as(U.super, () => q("select public.rotate_qr_token($1)", [ali.id])), /only staff/);
  await denied("super admin cannot record a payment", () => as(U.super, () => q("insert into public.payments (invoice_id, amount, method) values ($1, 1, 'cash')", [inv.id])), /row-level security/);
  await denied("super admin cannot create an invoice", () => as(U.super, () => q("insert into public.invoices (member_id, description, amount) values ($1, 'x', 100)", [ali.id])), /row-level security/);
  await denied("super admin cannot add a visitor", () => as(U.super, () => q("insert into public.visitors (full_name, phone) values ('V', '03000000000')")), /row-level security/);
  await denied("super admin cannot create a package", () => as(U.super, () => q("insert into public.packages (name, duration_days, price) values ('Hack', 30, 1)")), /row-level security/);
  ok("super admin cannot change a package price (0 rows)", (await as(U.super, () => q("update public.packages set price = 1 returning id"))).length === 0);
  ok("super admin cannot edit members (0 rows)", (await as(U.super, () => q("update public.members set notes = 'x' returning id"))).length === 0);
  ok("super admin cannot change memberships (0 rows)", (await as(U.super, () => q("update public.memberships set status = 'cancelled' returning id"))).length === 0);
  ok("super admin cannot change invoices (0 rows)", (await as(U.super, () => q("update public.invoices set notes = 'x' returning id"))).length === 0);

  ok("owner can create a package", (await as(U.owner, () => q("insert into public.packages (name, duration_days, price) values ('Weekly', 7, 1500) returning id"))).length === 1);
  await denied("receptionist cannot create a package", () => as(U.recep, () => q("insert into public.packages (name, duration_days, price) values ('Nope', 7, 1)")), /row-level security/);
  ok("receptionist can add a visitor", (await as(U.recep, () => q("insert into public.visitors (full_name, phone) values ('Walk In', '03005550000') returning id"))).length === 1);
  ok("receptionist can still check a member in", (await as(U.recep, () => q("select public.check_in_member($1, null, 'manual') r", [ali.id])))[0].r.allowed !== undefined);

  const rep = (u, from, to) => as(u, () => q("select public.report_summary($1::date, $2::date) r", [from, to]));
  const r = (await rep(U.owner, "2000-01-01", "2100-01-01").catch(() => null));
  ok("owner can read the report (range too wide is refused)", r === null);
  const r2 = (await rep(U.owner, "2020-01-01", "2020-12-31"))[0].r;
  ok("report has the expected keys", ["collected", "by_method", "outstanding", "new_members", "visits", "active_members", "top_packages"].every((k) => k in r2));
  ok("super admin can read the report", (await rep(U.super, "2020-01-01", "2020-12-31")).length === 1);
  await denied("receptionist cannot read the report", () => rep(U.recep, "2020-01-01", "2020-12-31"), /not allowed/);
  await denied("member cannot read the report", () => rep(U.m1, "2020-01-01", "2020-12-31"), /not allowed/);
  await denied("anon cannot read the report", () => asAnon(() => q("select public.report_summary('2020-01-01','2020-02-01')")), /permission denied/);
}


// ---- renewal (0007) ----------------------------------------------------------------------------------------------------------------------
{
  const renew = (u, o = {}) => as(u, async () => (await q("select public.renew_membership($1,$2,$3,$4,$5,$6) r", [o.member ?? ali.id, o.pkg ?? monthly, o.discount ?? 0, o.pay ?? null, "cash", null]))[0].r);
  const price = (await q("select price::float8 p from public.packages where id = $1", [monthly]))[0].p;
  await db.exec("update public.memberships set status = 'cancelled' where member_id = '" + ali.id + "' and status = 'pending'");
  const before = (await q("select max(end_date) e from public.memberships where member_id = $1 and status = 'active'", [ali.id]))[0].e;
  const r1 = await renew(U.recep, { pay: price });
  ok("renewal paid at once: invoice paid, membership active", r1.invoice_status === "paid" && r1.membership_status === "active", JSON.stringify(r1));
  const after = (await q("select start_date s from public.memberships where id = $1", [r1.membership_id]))[0].s;
  ok("renewal starts the day after the current period ends (no paid days wasted)", !before || new Date(after) > new Date(before));
  const r2 = await renew(U.recep, {});
  ok("renewal pay later: pending membership + pending invoice", r2.membership_status === "pending" && r2.invoice_status === "pending");
  await denied("a second unpaid renewal is refused", () => renew(U.recep, {}), /unpaid membership/);
  await denied("super admin cannot renew", () => renew(U.super, {}), /not allowed/);
  await denied("member cannot renew for themselves through the desk function", () => renew(U.m1, {}), /not allowed/);
  await denied("anon cannot renew", () => asAnon(() => q("select public.renew_membership($1,$2)", [ali.id, monthly])), /permission denied/);
  await db.exec("update public.memberships set status = 'cancelled' where id = '" + r2.membership_id + "'");
  await denied("receptionist cannot give more than 20% off a renewal", () => renew(U.recep, { discount: price * 0.5 }), /needs an owner/);
  ok("owner can give a bigger discount on a renewal", (await renew(U.owner, { discount: price * 0.5 })).invoice_status === "pending");
}

// ---- storage ---------------------------------------------------------------------------------------------------------------------------
await db.exec(`insert into storage.objects (bucket_id, name) values ('member-files', '${ali.id}/photo.jpg'), ('member-files', '${sara.id}/photo.jpg')`);
ok("bucket is private", (await q("select public from storage.buckets where id = 'member-files'"))[0].public === false);
ok("member sees only their own files", (await as(U.m1, () => q("select name from storage.objects"))).length === 1);
ok("staff see all member files", (await as(U.recep, () => q("select name from storage.objects"))).length === 2);
await denied("member cannot upload files", () => as(U.m1, () => q(`insert into storage.objects (bucket_id, name) values ('member-files', '${ali.id}/x.jpg')`)), /row-level security/);

// ---- receptionist access switches (0008) ------------------------------------------------------------------------------------------------
{
  const setAcc = (u, list) => as(u, () => q("update public.gym_settings set receptionist_access = $1::text[] returning id", [list]));
  const pk = () => q("insert into public.packages (name, duration_days, price) values ('RecepPlan', 10, 100) returning id");
  const rep = (u) => as(u, () => q("select public.report_summary('2020-01-01'::date, '2020-12-31'::date) r"));
  const audit = (u) => as(u, () => q("select id from public.audit_logs limit 1"));
  const voidInv = () => as(U.recep, async () => {
    const i = (await q("insert into public.invoices (member_id, description, amount) values ($1, 'to void', 50) returning id", [ali.id]))[0].id;
    return q("update public.invoices set status = 'void' where id = $1 returning id", [i]);
  });

  ok("no switch is on by default", (await q("select receptionist_access a from public.gym_settings"))[0].a.length === 0);
  await denied("OFF: receptionist cannot create a package", () => as(U.recep, pk), /row-level security/);
  await denied("OFF: receptionist cannot read reports", () => rep(U.recep), /not allowed/);
  ok("OFF: receptionist cannot read the audit log", (await audit(U.recep)).length === 0);
  ok("receptionist cannot change the switches (0 rows)", (await setAcc(U.recep, ["packages"])).length === 0);
  ok("member cannot change the switches (0 rows)", (await setAcc(U.m1, ["packages"])).length === 0);
  await denied("an unknown switch name is refused", () => setAcc(U.owner, ["everything"]), /receptionist_access_valid|check constraint/);

  ok("owner can turn on just 'packages'", (await setAcc(U.owner, ["packages"])).length === 1);
  ok("packages ON: receptionist can create a package", (await as(U.recep, pk)).length === 1);
  await denied("packages ON: reports still refused", () => rep(U.recep), /not allowed/);
  ok("packages ON: audit log still hidden", (await audit(U.recep)).length === 0);
  await denied("packages ON: voiding invoices still refused", () => voidInv(), /only|not allowed|row-level|void/i);

  ok("owner turns on reports + audit + requests", (await setAcc(U.owner, ["reports", "audit", "requests"])).length === 1);
  await denied("packages now OFF again", () => as(U.recep, pk), /row-level security/);
  ok("reports ON: receptionist can read reports", (await rep(U.recep)).length === 1);
  ok("reports ON: receptionist can read money stats", (await as(U.recep, () => q("select * from public.stats_revenue_by_month(3)"))).length === 3);
  ok("audit ON: receptionist can read the audit log", (await audit(U.recep)).length === 1);
  ok("audit ON: receptionist can read activity stats", (await as(U.recep, () => q("select * from public.stats_activity_by_day(3)"))).length === 3);

  ok("owner turns on billing", (await setAcc(U.owner, ["billing"])).length === 1);
  ok("billing ON: receptionist can void a pending invoice", (await voidInv()).length === 1);
  await denied("billing ON: reports still refused", () => rep(U.recep), /not allowed/);

  ok("never a login change: receptionist cannot change a role (0 rows)", (await as(U.recep, () => q("update public.profiles set role = 'gym_owner' where id = $1 returning id", [U.m1]))).length === 0);
  ok("receptionist cannot edit gym settings (0 rows)", (await as(U.recep, () => q("update public.gym_settings set name = 'Hijack' returning id"))).length === 0);
  ok("super admin stays read-only (no package)", await as(U.super, pk).then(() => false, () => true));
  ok("member gets nothing", await rep(U.m1).then(() => false, () => true));

  ok("super admin can clear the switches", (await setAcc(U.super, [])).length === 1);
  await denied("all OFF again: receptionist cannot create a package", () => as(U.recep, pk), /row-level security/);
}

// ---- phone numbers, cancelled invoices, discount limit, member care (0009) ------------------------------------------------------------------
{
  const typed = ["0300 1234567", "03001234567", "+92 300 1234567", "0092-300-1234567", "923001234567", "3001234567", "+92 (0)300 1234567", "920300 1234567",
    "042 35123456", "+44 7700 900123", "+31612345678", "+3012345678", "12345", "", "-----", " +92-300-1234567 "];
  const sqlKeys = [];
  for (const t of typed) sqlKeys.push((await q("select private.normalize_phone($1) k", [t]))[0].k);
  ok("the database and the app clean phone numbers the same way", typed.every((t, i) => normalizePhone(t) === sqlKeys[i]), JSON.stringify(typed.map((t, i) => [t, normalizePhone(t), sqlKeys[i]])));
  ok("every way of typing one Pakistani number gives one result", new Set(sqlKeys.slice(0, 8)).size === 1 && sqlKeys[0] === "923001234567", sqlKeys.slice(0, 8).join());
  ok("foreign numbers are left alone", sqlKeys[9] === "447700900123" && sqlKeys[10] === "31612345678" && sqlKeys[11] === "3012345678");

  const admit = (u, phone, pay = null, discount = 0) => as(u, async () =>
    (await q("select public.admit_member('Phone Test',$1,null,null,null,null,null,null,null,null,true,$2,$3,$4,'cash',null) r", [phone, monthly, discount, pay]))[0].r);
  const status = async (table, rowId) => (await q(`select status::text s from public.${table} where id = $1`, [rowId]))[0].s;
  const price = (await q("select price::float8 p from public.packages where id = $1", [monthly]))[0].p;

  const a = await admit(U.recep, "0345 1112223");
  await denied("same number typed differently cannot be admitted twice", () => admit(U.recep, "+92-345-1112223"), /already exists \(M-\d+\)/);
  await denied("a number without digits is refused", () => admit(U.recep, "-----"), /valid phone number/);
  const saved = (await q("select phone, phone_key from public.members where id = $1", [a.member_id]))[0];
  ok("the number is kept as typed, with a clean copy", saved.phone === "0345 1112223" && saved.phone_key === "923451112223");
  ok("the clean copy is in members_overview", (await as(U.recep, () => q("select 1 from public.members_overview where phone_key = '923451112223'"))).length === 1);
  ok("search finds a part of the number however it was typed", ["0345 111", "0345-1112223", "+92345111", "3451112"].every((s) => /phone_key\.ilike\.%(92)?345111/.test(memberSearchFilter(s))));
  await denied("nobody can write the clean copy by hand", () => as(U.recep, () => q("update public.members set phone_key = '1' where id = $1", [a.member_id])), /permission denied/);
  await as(U.m1, () => q("update public.members set phone = '0312 0000001' where id = $1", [ali.id]));
  ok("a member changing their own phone updates the clean copy", (await q("select phone_key k from public.members where id = $1", [ali.id]))[0].k === "923120000001");
  await denied("a member cannot take someone else's number (and learns no member ID)", () => as(U.m1, () => q("update public.members set phone = '03451112223' where id = $1", [ali.id])), /^this phone number is already in use$/);

  // editing and archiving
  ok("receptionist can edit a member's details", (await as(U.recep, () => q("update public.members set full_name = 'New Name', address = 'Street 1' where id = $1 returning id", [a.member_id]))).length === 1);
  ok("receptionist can archive a member", (await as(U.recep, () => q("update public.members set is_archived = true where id = $1 returning id", [a.member_id]))).length === 1);
  const again = await admit(U.recep, "03451112223");
  ok("an archived member's number can be used again", /^M-/.test(again.member_code));
  await denied("bringing back an archived member with a taken number is refused", () => as(U.recep, () => q("update public.members set is_archived = false where id = $1", [a.member_id])), /already exists/);

  // cancelling an unpaid membership
  const cancelByRequest = async (memberId, membershipId) => {
    const r = (await as(U.recep, () => q("insert into public.membership_requests (member_id, membership_id, type) values ($1,$2,'cancellation') returning id", [memberId, membershipId])))[0];
    await as(U.owner, () => q("update public.membership_requests set status = 'approved' where id = $1", [r.id]));
  };
  await cancelByRequest(again.member_id, again.membership_id);
  ok("approved cancellation of an unpaid membership closes its invoice", (await status("memberships", again.membership_id)) === "cancelled" && (await status("invoices", again.invoice_id)) === "void");
  await denied("that invoice takes no money any more", () => as(U.recep, () => q("insert into public.payments (invoice_id, amount, method) values ($1, 100, 'cash')", [again.invoice_id])), /cannot take payments/);

  const part = await admit(U.recep, "0345 9990001", 1000);
  await cancelByRequest(part.member_id, part.membership_id);
  ok("a partly paid one is closed too and the payment stays recorded", (await status("invoices", part.invoice_id)) === "void" && (await q("select count(*)::int c from public.payments where invoice_id = $1", [part.invoice_id]))[0].c === 1);
  ok("nothing is owed after the cancellation", Number((await q("select balance_due b from public.members_overview where id = $1", [part.member_id]))[0].b) === 0);

  await as(U.owner, () => q("update public.gym_settings set receptionist_access = '{requests}'"));
  const byRecep = await admit(U.recep, "0345 9990002");
  await as(U.recep, async () => {
    const r = (await q("insert into public.membership_requests (member_id, membership_id, type) values ($1,$2,'cancellation') returning id", [byRecep.member_id, byRecep.membership_id]))[0];
    await q("update public.membership_requests set status = 'approved' where id = $1", [r.id]);
  });
  ok("also when a receptionist with only the requests switch approves it", (await status("invoices", byRecep.invoice_id)) === "void");
  await as(U.owner, () => q("update public.gym_settings set receptionist_access = '{}'"));

  const hand = await admit(U.recep, "0345 9990003", 500);
  await denied("a partly paid invoice still cannot be voided by hand", () => as(U.owner, () => q("update public.invoices set status = 'void' where id = $1", [hand.invoice_id])), /with payments cannot be voided/);

  // an invoice left open by the old version refuses money, and is closed when the migration runs
  const old = await admit(U.recep, "0345 9990004", 700);
  await db.exec(`alter table public.memberships disable trigger memberships_after_cancel;
    update public.memberships set status = 'cancelled' where id = '${old.membership_id}';
    alter table public.memberships enable trigger memberships_after_cancel;`);
  await denied("an old left-over invoice takes no money", () => as(U.recep, () => q("insert into public.payments (invoice_id, amount, method) values ($1, 100, 'cash')", [old.invoice_id])), /was cancelled/);
  await db.exec(migration("0009_member_care_and_fixes.sql"));
  ok("running the migration closes old left-over invoices only", (await status("invoices", old.invoice_id)) === "void" && (await status("invoices", hand.invoice_id)) === "pending");

  // discount limit, straight on the tables
  const target = await admit(U.recep, "0345 9990005", price);
  const newMs = (pkgId) => as(U.recep, async () => (await q("insert into public.memberships (member_id, package_id) values ($1,$2) returning id", [target.member_id, pkgId]))[0].id);
  const ms = await newMs(monthly);
  const direct = (u, amount, discount, msId = ms) => as(u, async () => (await q("insert into public.invoices (member_id, membership_id, description, amount, discount) values ($1,$2,'x',$3,$4) returning id", [target.member_id, msId, amount, discount]))[0].id);
  await denied("receptionist cannot write a cheaper membership invoice directly", () => direct(U.recep, 1, 0), /package price/);
  await denied("receptionist cannot write a big discount directly", () => direct(U.recep, price, price * 0.5), /needs an owner/);
  await denied("the limit also covers one-off invoices", () => direct(U.recep, 1000, 500, null), /needs an owner/);
  ok("a one-off invoice can still have any amount", !!(await direct(U.recep, 750, 0, null)));
  const okInv = await direct(U.recep, price, price * 0.2);
  await denied("receptionist cannot lower the amount afterwards", () => as(U.recep, () => q("update public.invoices set amount = 10, discount = 0 where id = $1", [okInv])), /only an owner can change the amount/);
  await denied("receptionist cannot raise the discount afterwards", () => as(U.recep, () => q("update public.invoices set discount = 4000 where id = $1", [okInv])), /only an owner can change the amount/);
  ok("owner can still change an unpaid invoice", (await as(U.owner, () => q("update public.invoices set discount = $2 where id = $1 returning id", [okInv, price * 0.6]))).length === 1);
  await db.exec("insert into public.packages (name, duration_days, price, is_active) values ('Old cheap plan', 365, 1, false)");
  const oldPkg = await pkg("Old cheap plan");
  await denied("receptionist cannot sell an off-sale package directly", () => newMs(oldPkg), /not available/);
}

// ---- website editor (0010) ------------------------------------------------------------------------------------------------------------------
{
  const edit = (u, content = { colors: { ink: "#111111" } }) => as(u, () => q("update public.website_settings set content = $1 where id returning id", [JSON.stringify(content)]));
  const see = (u) => as(u, () => q("select content from public.website_settings"));
  ok("the sample gym name became Fitness GYM", (await q("select count(*)::int c from public.gym_settings where lower(name) = 'fitcore gym'"))[0].c === 0);
  ok("super admin can edit the website", (await edit(U.super)).length === 1);
  ok("the change is in the audit log with the person", (await q("select 1 from public.audit_logs where table_name = 'website_settings' and action = 'UPDATE' and actor_id = $1", [U.super])).length === 1);
  for (const [who, u] of [["owner", U.owner], ["receptionist", U.recep], ["member", U.m1]]) {
    ok(`${who} can neither see nor change the website settings`, (await see(u)).length === 0 && (await edit(u)).length === 0);
    await denied(`${who} cannot upload website photos`, () => as(u, () => q("insert into storage.objects (bucket_id, name) values ('website', 'a.jpg')")), /row-level security/);
  }
  await denied("guests cannot read the website settings directly", () => asAnon(() => q("select content from public.website_settings")), /permission denied/);
  await denied("nobody can add a second row", () => as(U.super, () => q("insert into public.website_settings (id) values (true)")), /permission denied/);
  await denied("content must be an object", () => edit(U.super, [1]), /check constraint/);
  await denied("content has a size limit", () => edit(U.super, { a: "x".repeat(200001) }), /check constraint/);
  ok("super admin can add and remove a photo", (await as(U.super, () => q("insert into storage.objects (bucket_id, name) values ('website', 'a.jpg') returning id"))).length === 1);
  ok("others cannot remove it", (await as(U.owner, () => q("delete from storage.objects where bucket_id = 'website' returning id"))).length === 0);
  ok("a member cannot list the website photos", (await as(U.m2, () => q("select 1 from storage.objects where bucket_id = 'website'"))).length === 0);
  ok("super admin removes it", (await as(U.super, () => q("delete from storage.objects where bucket_id = 'website' returning id"))).length === 1);
  await q("update public.gym_settings set name = 'My Own Name'");
  await db.exec(migration("0010_website_settings.sql"));
  ok("running it again keeps the saved website and a chosen name", (await q("select content->'colors'->>'ink' i from public.website_settings"))[0].i === "#111111" && (await q("select name from public.gym_settings"))[0].name === "My Own Name");
}

// ---- report ---------------------------------------------------------------------------------------------------------------------------------
console.log(`\n${passed} checks passed, ${failures.length} failed`);
if (failures.length) {
  for (const f of failures) console.log("  ✗ " + f);
  process.exit(1);
}
console.log("All security checks passed ✔");
