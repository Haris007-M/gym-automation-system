import Link from "next/link";
import { Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { areaOfBase, canWriteIn, type Role } from "@/lib/auth/roles";
import { canManageFrom } from "@/lib/auth/manager";
import { deskText } from "@/config/site-data";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { inputClass } from "@/components/ui/fields";
import { Empty, Panel } from "@/components/ui/Panel";
import { Pager } from "@/components/ui/Pager";
import { PaymentForm } from "@/components/members/PaymentForm";
import { NewInvoiceForm, VoidInvoiceButton } from "@/components/desk/InvoiceForms";

const t = deskText.invoices;
const PAGE = 15;
const TABS = ["pending", "paid", "void", "all"] as const;
const tone = { pending: "warning", paid: "success", void: "neutral" } as const;
const cleanSearch = (v: string) => v.normalize("NFKC").replace(/[^\p{L}\p{N} +.@-]/gu, "").trim().slice(0, 40);

type Invoice = {
  id: string;
  invoice_no: string;
  member_id: string;
  description: string;
  total: number;
  status: "pending" | "paid" | "void";
  created_at: string;
  due_date: string | null;
  members: { full_name: string; member_code: string } | null;
  payments: { amount: number }[];
};
type PaymentRow = { id: string; amount: number; method: string; received_at: string; invoices: { invoice_no: string; members: { full_name: string } | null } | null };

export async function InvoicesView({ base, role, tab, q = "", page = 1 }: { base: string; role: Role; tab?: string; q?: string; page?: number }) {
  const status = (TABS as readonly string[]).includes(tab ?? "") ? (tab as (typeof TABS)[number]) : "pending";
  const search = cleanSearch(q);
  const canEdit = canWriteIn(role, areaOfBase(base));
  const canVoid = canEdit && (await canManageFrom(role, areaOfBase(base), "billing")); // owner, or a receptionist given billing controls
  const from = (Math.max(1, page) - 1) * PAGE;
  const supabase = await createClient(); // Row Level Security applies to every query below

  let memberIds: string[] = [];
  if (search) {
    const { data } = await supabase.from("members").select("id").or(`full_name.ilike.%${search}%,phone.ilike.%${search}%,member_code.ilike.%${search}%`).limit(50);
    memberIds = (data ?? []).map((m) => m.id);
  }

  let query = supabase
    .from("invoices")
    .select("id, invoice_no, member_id, description, total, status, created_at, due_date, members(full_name, member_code), payments(amount)", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE - 1);
  if (status !== "all") query = query.eq("status", status);
  if (search) query = query.or(memberIds.length ? `invoice_no.ilike.%${search}%,member_id.in.(${memberIds.join(",")})` : `invoice_no.ilike.%${search}%`);

  const [{ data, count }, { data: pays }] = await Promise.all([
    query.returns<Invoice[]>(),
    supabase.from("payments").select("id, amount, method, received_at, invoices(invoice_no, members(full_name))").order("received_at", { ascending: false }).limit(8).returns<PaymentRow[]>(),
  ]);
  const rows = data ?? [];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const href = (p: number, s: string = status) => {
    const params = new URLSearchParams();
    if (s !== "pending") params.set("tab", s);
    if (search) params.set("q", search);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `${base}/payments${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />

      <form action={`${base}/payments`} method="get" role="search" className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted" aria-hidden />
        <input name="q" defaultValue={search} placeholder={t.searchPlaceholder} maxLength={40} aria-label="Search invoices" className={`${inputClass} pl-9`} />
        {status !== "pending" && <input type="hidden" name="tab" value={status} />}
      </form>
      <nav aria-label="Filter" className="mt-3 flex flex-wrap gap-2">
        {TABS.map((k) => (
          <Link
            key={k}
            href={href(1, k)}
            aria-current={status === k ? "true" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${status === k ? "border-accent bg-accent-soft text-accent-text" : "border-border bg-surface text-fg-muted hover:bg-surface-2"}`}
          >
            {t.tabs[k]}
          </Link>
        ))}
      </nav>

      <p className="mt-4 text-sm text-fg-muted">{count ?? 0} invoice{count === 1 ? "" : "s"}</p>
      {rows.length === 0 ? (
        <div className="mt-3"><Empty>{t.empty}</Empty></div>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((inv) => {
            const paid = inv.payments.reduce((s, p) => s + Number(p.amount), 0);
            const due = Number(inv.total) - paid;
            return (
              <li key={inv.id} className="rounded-card border border-border bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{inv.invoice_no}</span>
                      <Badge tone={tone[inv.status]}>{t.status[inv.status]}</Badge>
                    </p>
                    <p className="mt-1 text-sm">
                      <Link href={`${base}/members/${inv.member_id}`} className="font-medium text-accent-text hover:underline">{inv.members?.full_name ?? "—"}</Link>
                      <span className="text-fg-muted"> · {inv.members?.member_code} · {inv.description}</span>
                    </p>
                    <p className="mt-1 text-xs text-fg-muted">{formatDate(inv.created_at)}{inv.due_date ? ` · due ${formatDate(inv.due_date)}` : ""}</p>
                  </div>
                  <p className="text-right text-sm">
                    <span className="display block text-2xl">{formatMoney(Number(inv.total))}</span>
                    <span className="text-fg-muted">{t.colPaid} {formatMoney(paid)}</span>
                  </p>
                </div>
                {inv.status === "pending" && canEdit && due > 0 && <PaymentForm invoiceId={inv.id} memberId={inv.member_id} due={due} />}
                {inv.status === "pending" && canVoid && paid === 0 && <div className="mt-3"><VoidInvoiceButton invoiceId={inv.id} /></div>}
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} pages={pages} href={(p) => href(p)} />

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Panel title={t.recentPayments}>
          {!pays?.length ? (
            <p className="text-fg-muted">{t.paymentsEmpty}</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {pays.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>
                    <span className="font-semibold">{p.invoices?.members?.full_name ?? "—"}</span>
                    <span className="text-fg-muted"> · {p.invoices?.invoice_no} · {formatDateTime(p.received_at)}</span>
                  </span>
                  <span className="font-semibold">{formatMoney(Number(p.amount))}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        {canEdit && (
          <Panel title={t.newTitle} text={t.newText}>
            <NewInvoiceForm />
          </Panel>
        )}
      </div>
    </>
  );
}
