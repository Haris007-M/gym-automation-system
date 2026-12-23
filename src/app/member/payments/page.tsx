import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getMyMember } from "@/lib/data/member";
import { deskText, memberPortalText, membersText } from "@/config/site-data";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { Empty } from "@/components/ui/Panel";

export const metadata: Metadata = { title: "My payments" };
const t = memberPortalText.payments;
const tone = { pending: "warning", paid: "success", void: "neutral" } as const;
type Inv = { id: string; invoice_no: string; description: string; total: number; status: "pending" | "paid" | "void"; created_at: string; payments: { id: string; amount: number; method: string; received_at: string }[] };

export default async function MemberPaymentsPage() {
  await requireArea("member");
  const member = await getMyMember();
  const supabase = await createClient();
  const { data } = member
    ? await supabase.from("invoices").select("id, invoice_no, description, total, status, created_at, payments(id, amount, method, received_at)").eq("member_id", member.id).order("created_at", { ascending: false }).limit(40).returns<Inv[]>()
    : { data: [] as Inv[] };
  const rows = data ?? [];
  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      {rows.length === 0 ? <Empty>{t.empty}</Empty> : (
        <ul className="space-y-3">
          {rows.map((inv) => {
            const paid = inv.payments.reduce((s, p) => s + Number(p.amount), 0);
            const due = Number(inv.total) - paid;
            return (
              <li key={inv.id} className="rounded-card border border-border bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{inv.invoice_no}</span> <Badge tone={tone[inv.status]}>{deskText.invoices.status[inv.status]}</Badge></p>
                    <p className="text-sm text-fg-muted">{inv.description} · {formatDate(inv.created_at)}</p>
                  </div>
                  <p className="display text-2xl">{formatMoney(Number(inv.total))}</p>
                </div>
                {inv.payments.length > 0 && (
                  <ul className="mt-2 space-y-1 text-sm text-fg-muted">
                    {inv.payments.map((p) => <li key={p.id}>{formatDateTime(p.received_at)} · {formatMoney(Number(p.amount))} · {membersText.paymentMethods[p.method] ?? p.method}</li>)}
                  </ul>
                )}
                {inv.status === "pending" && due > 0 && (
                  <p className="mt-3 rounded-2xl bg-warning-soft p-3 text-sm text-warning">{t.due}: <strong>{formatMoney(due)}</strong>. {t.payHint}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
