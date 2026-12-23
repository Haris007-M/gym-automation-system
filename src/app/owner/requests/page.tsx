import type { Metadata } from "next";
import Link from "next/link";
import { requireArea } from "@/lib/auth/session";
import { isOwner } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { ownerText } from "@/config/site-data";
import { formatDate } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { Empty, Panel } from "@/components/ui/Panel";
import { ReviewForm } from "@/components/owner/ReviewForm";

export const metadata: Metadata = { title: "Member requests" };
const t = ownerText.requests;
type Req = { id: string; member_id: string; type: string; status: string; reason: string | null; review_note: string | null; created_at: string; members: { full_name: string; member_code: string } | null };

export default async function RequestsPage() {
  const { profile } = await requireArea("owner");
  const canDecide = isOwner(profile.role);
  const supabase = await createClient();
  const { data } = await supabase
    .from("membership_requests")
    .select("id, member_id, type, status, reason, review_note, created_at, members(full_name, member_code)")
    .order("created_at", { ascending: false })
    .limit(60)
    .returns<Req[]>();
  const rows = data ?? [];
  const pending = rows.filter((r) => r.status === "pending");
  const done = rows.filter((r) => r.status !== "pending");

  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      <Panel title={t.pendingTitle}>
        {pending.length === 0 ? (
          <p className="text-fg-muted">{t.empty}</p>
        ) : (
          <ul className="divide-y divide-border">
            {pending.map((r) => (
              <li key={r.id} className="py-4 first:pt-0 last:pb-0">
                <p className="flex flex-wrap items-center gap-2">
                  <Link href={`/owner/members/${r.member_id}`} className="font-semibold text-accent-text hover:underline">{r.members?.full_name}</Link>
                  <span className="text-xs font-semibold text-fg-muted">{r.members?.member_code}</span>
                  <Badge tone={r.type === "renewal" ? "brand" : "warning"}>{t.types[r.type]}</Badge>
                  <span className="text-xs text-fg-muted">{formatDate(r.created_at)}</span>
                </p>
                {r.reason && <p className="mt-1 whitespace-pre-line text-sm">“{r.reason}”</p>}
                {r.type === "renewal" && <p className="mt-1 text-xs text-fg-muted">{t.renewHint}</p>}
                {canDecide && <ReviewForm requestId={r.id} />}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {done.length > 0 && (
        <Panel title={t.doneTitle} className="mt-6">
          {done.length === 0 ? <Empty>{t.empty}</Empty> : (
            <ul className="divide-y divide-border text-sm">
              {done.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span>
                    <Link href={`/owner/members/${r.member_id}`} className="font-medium hover:underline">{r.members?.full_name}</Link>
                    <span className="text-fg-muted"> · {t.types[r.type]} · {formatDate(r.created_at)}{r.review_note ? ` · “${r.review_note}”` : ""}</span>
                  </span>
                  <Badge tone={r.status === "approved" ? "success" : "danger"}>{t.statuses[r.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </>
  );
}
