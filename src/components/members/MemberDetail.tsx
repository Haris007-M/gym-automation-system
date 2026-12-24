import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, IdCard, Mail, Phone, Printer, Receipt } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";
import { areaOfBase, canWriteIn } from "@/lib/auth/roles";
import { deskText, membersText } from "@/config/site-data";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { StatusBadge } from "@/components/members/StatusBadge";
import { PaymentForm } from "@/components/members/PaymentForm";
import { LoginPanel } from "@/components/members/LoginPanel";
import { RenewForm } from "@/components/members/RenewForm";
import { Empty, Panel } from "@/components/ui/Panel";

type Payment = { id: string; amount: number; method: string; reference: string | null; received_at: string };

const MEMBER_COLUMNS =
  "id, member_code, profile_id, full_name, phone, email, gender, date_of_birth, address, emergency_contact_name, emergency_contact_phone, fitness_goals, notes, terms_accepted_at, created_at";

export async function MemberDetail({ base, id }: { base: string; id: string }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient(); // everything below runs through Row Level Security

  const { data: member } = await supabase.from("members").select(MEMBER_COLUMNS).eq("id", id).maybeSingle();
  if (!member) notFound();

  const session = await getSession();
  const canEdit = !!session && canWriteIn(session.profile.role, areaOfBase(base)); // switched views only look

  const [{ data: overview }, { data: invoices }, { data: login }, { data: pkgRows }, { data: visits, count: visitCount }] = await Promise.all([
    supabase.from("members_overview").select("plan_name, start_date, end_date, membership_status, balance_due").eq("id", id).maybeSingle(),
    supabase
      .from("invoices")
      .select("id, invoice_no, description, amount, discount, total, status, created_at, payments(id, amount, method, reference, received_at)")
      .eq("member_id", id)
      .order("created_at", { ascending: false }),
    member.profile_id
      ? supabase.from("profiles").select("must_change_password").eq("id", member.profile_id).maybeSingle()
      : Promise.resolve({ data: null }),
    canEdit
      ? supabase.from("packages").select("id, name, duration_days, price").eq("is_active", true).order("sort_order").order("price")
      : Promise.resolve({ data: [] as { id: string; name: string; duration_days: number; price: number }[] }),
    supabase
      .from("attendance")
      .select("id, checked_in_at, method, allowed, deny_reason", { count: "exact" })
      .eq("member_id", id)
      .order("checked_in_at", { ascending: false })
      .limit(8)
      .returns<{ id: string; checked_in_at: string; method: string; allowed: boolean; deny_reason: string | null }[]>(),
  ]);
  const packages = (pkgRows ?? []).map((p) => ({ ...p, price: Number(p.price) }));

  const status = overview?.membership_status ?? "none";
  const details: [string, string | null][] = [
    ["Gender", member.gender ? member.gender[0].toUpperCase() + member.gender.slice(1) : null],
    ["Date of birth", member.date_of_birth ? formatDate(member.date_of_birth) : null],
    ["Address", member.address],
    ["Emergency contact", [member.emergency_contact_name, member.emergency_contact_phone].filter(Boolean).join(" · ") || null],
    ["Fitness goals", member.fitness_goals],
    ["Notes", member.notes],
    ["Joined", formatDate(member.created_at)],
    ["Rules accepted", member.terms_accepted_at ? formatDateTime(member.terms_accepted_at) : null],
  ];

  return (
    <>
      <Link href={`${base}/members`} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> All members
      </Link>

      <section className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="display text-3xl sm:text-4xl">{member.full_name}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-2">
              <Badge tone="neutral"><IdCard className="mr-1 size-3.5" aria-hidden /> {member.member_code}</Badge>
              <StatusBadge status={status} />
            </p>
            <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-fg-muted">
              <span className="inline-flex items-center gap-1.5"><Phone className="size-4" aria-hidden /> {member.phone}</span>
              {member.email && <span className="inline-flex items-center gap-1.5 break-all"><Mail className="size-4" aria-hidden /> {member.email}</span>}
            </p>
          </div>
          <ButtonLink href={`${base}/members/${member.id}/card`} variant="accent">
            <Printer className="size-4" aria-hidden /> {membersText.printCard}
          </ButtonLink>
        </div>

        <dl className="mt-5 grid gap-4 rounded-control bg-surface-2 p-4 text-sm sm:grid-cols-4">
          <Stat label="Plan" value={overview?.plan_name ?? "—"} />
          <Stat label="Starts" value={formatDate(overview?.start_date)} />
          <Stat label="Valid until" value={formatDate(overview?.end_date)} />
          <Stat label="Balance due" value={formatMoney(Number(overview?.balance_due ?? 0))} warn={Number(overview?.balance_due) > 0} />
        </dl>
      </section>

      <section className="mt-6">
        <h2 className="mb-3 flex items-center gap-2 display text-xl"><Receipt className="size-5 text-accent" aria-hidden /> Invoices & payments</h2>
        {!invoices?.length ? (
          <p className="rounded-card border border-dashed border-border bg-surface p-5 text-center text-fg-muted">No invoices yet.</p>
        ) : (
          <ul className="space-y-3">
            {invoices.map((inv) => {
              const payments = (inv.payments ?? []) as Payment[];
              const paid = payments.reduce((s, p) => s + Number(p.amount), 0);
              const due = Math.max(0, Number(inv.total) - paid);
              return (
                <li key={inv.id} className="rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{inv.invoice_no} <span className="font-normal text-fg-muted">· {formatDate(inv.created_at)}</span></p>
                      <p className="text-sm text-fg-muted">{inv.description}</p>
                    </div>
                    <Badge tone={inv.status === "paid" ? "success" : inv.status === "void" ? "neutral" : "warning"}>
                      {inv.status === "paid" ? "Paid" : inv.status === "void" ? "Void" : "Open"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-sm">
                    Total <strong>{formatMoney(Number(inv.total))}</strong>
                    {Number(inv.discount) > 0 && <span className="text-fg-muted"> (discount {formatMoney(Number(inv.discount))})</span>}
                    {" · "}Paid <strong>{formatMoney(paid)}</strong>
                    {inv.status === "pending" && <> {" · "}Due <strong className="text-warning">{formatMoney(due)}</strong></>}
                  </p>
                  {payments.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm text-fg-muted">
                      {payments.map((p) => (
                        <li key={p.id}>
                          {formatDateTime(p.received_at)} · {formatMoney(Number(p.amount))} · {membersText.paymentMethods[p.method] ?? p.method}
                          {p.reference ? ` · ${p.reference}` : ""}
                        </li>
                      ))}
                    </ul>
                  )}
                  {canEdit && inv.status === "pending" && due > 0 && <PaymentForm invoiceId={inv.id} memberId={member.id} due={due} />}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {canEdit && (
        <Panel title="Renew or add a package" text="Sell another membership to this member. The new period starts when the current one ends." className="mt-6">
          <RenewForm memberId={member.id} packages={packages} />
        </Panel>
      )}

      <Panel title="Attendance" text={`Latest check-ins${visitCount ? ` · ${visitCount} in total` : ""}`} className="mt-6">
        {(visits ?? []).length === 0 ? (
          <Empty>No check-ins yet.</Empty>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {(visits ?? []).map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span>
                  {formatDateTime(v.checked_in_at)}
                  {!v.allowed && <span className="block text-danger">{deskText.checkIn.reasons[v.deny_reason ?? ""] ?? v.deny_reason}</span>}
                </span>
                <span className="flex items-center gap-2">
                  <Badge tone="neutral">{deskText.checkIn.methods[v.method] ?? v.method}</Badge>
                  <Badge tone={v.allowed ? "success" : "danger"}>{v.allowed ? deskText.checkIn.allowed : deskText.checkIn.denied}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
          <h2 className="display text-xl">Member details</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {details.filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[9rem_1fr] gap-2">
                <dt className="text-fg-muted">{k}</dt>
                <dd className="whitespace-pre-line break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
          <h2 className="display text-xl">Member app login</h2>
          <div className="mt-3">
            {canEdit ? (
              <LoginPanel memberId={member.id} email={member.email} hasLogin={!!member.profile_id} mustChange={!!login?.must_change_password} />
            ) : (
              <Badge tone={member.profile_id ? "success" : "neutral"}>{member.profile_id ? "Has a login" : "No login yet"}</Badge>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <dt className="text-fg-muted">{label}</dt>
      <dd className={`font-semibold ${warn ? "text-warning" : ""}`}>{value}</dd>
    </div>
  );
}
