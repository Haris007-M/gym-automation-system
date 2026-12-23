import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { canWriteIn, type Role } from "@/lib/auth/roles";
import { deskText } from "@/config/site-data";
import { formatDate, formatDateTime } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { Empty, Panel } from "@/components/ui/Panel";
import { VisitorForm, VisitorStatus } from "@/components/desk/VisitorForms";

const t = deskText.visitors;
type Visitor = { id: string; full_name: string; phone: string; email: string | null; kind: string; status: string; source: string | null; goals: string | null; scheduled_at: string | null; created_at: string };

export async function VisitorsView({ role }: { role: Role }) {
  const canEdit = canWriteIn(role, "reception");
  const supabase = await createClient();
  const { data } = await supabase
    .from("visitors")
    .select("id, full_name, phone, email, kind, status, source, goals, scheduled_at, created_at")
    .order("created_at", { ascending: false })
    .limit(60)
    .returns<Visitor[]>();
  const rows = data ?? [];

  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="order-2 lg:order-1">
          {rows.length === 0 ? (
            <Empty>{t.empty}</Empty>
          ) : (
            <ul className="space-y-3">
              {rows.map((v) => (
                <li key={v.id} className="rounded-card border border-border bg-surface p-4 shadow-card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{v.full_name}</span>
                        <Badge tone="neutral">{t.kinds[v.kind] ?? v.kind}</Badge>
                        <Badge tone={t.statusTones[v.status] ?? "neutral"}>{t.statuses[v.status] ?? v.status}</Badge>
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
                        <span className="inline-flex items-center gap-1.5"><Phone className="size-3.5" aria-hidden /> {v.phone}</span>
                        {v.email && <span className="inline-flex items-center gap-1.5 break-all"><Mail className="size-3.5" aria-hidden /> {v.email}</span>}
                      </p>
                      {v.scheduled_at && <p className="mt-1 text-sm">Booked for <strong>{formatDateTime(v.scheduled_at)}</strong></p>}
                      {(v.source || v.goals) && <p className="mt-1 text-sm text-fg-muted">{[v.source, v.goals].filter(Boolean).join(" · ")}</p>}
                      <p className="mt-1 text-xs text-fg-muted">Added {formatDate(v.created_at)}</p>
                    </div>
                    {canEdit && (
                      <div className="flex flex-col items-end gap-2">
                        <VisitorStatus visitorId={v.id} status={v.status} />
                        {v.status !== "converted" && (
                          <Link href="/reception/admission" className="text-sm font-medium text-accent-text hover:underline">{t.join}</Link>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {canEdit && (
          <Panel title={t.newTitle} className="order-1 lg:order-2 lg:sticky lg:top-24">
            <VisitorForm />
          </Panel>
        )}
      </div>
    </>
  );
}
