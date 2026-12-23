import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getMyMember } from "@/lib/data/member";
import { memberPortalText, ownerText } from "@/config/site-data";
import { daysUntil, formatDate } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { Panel } from "@/components/ui/Panel";
import { StatusBadge } from "@/components/members/StatusBadge";
import { RequestForm } from "@/components/member/RequestForm";

export const metadata: Metadata = { title: "My membership" };
const t = memberPortalText.membership;
type Ms = { id: string; status: string; start_date: string | null; end_date: string | null; packages: { name: string } | null };
type Req = { id: string; type: string; status: string; created_at: string; review_note: string | null };

export default async function MembershipPage() {
  await requireArea("member");
  const member = await getMyMember();
  const supabase = await createClient();
  const [{ data: overview }, { data: history }, { data: requests }] = member
    ? await Promise.all([
        supabase.from("members_overview").select("plan_name, start_date, end_date, membership_status").eq("id", member.id).maybeSingle(),
        supabase.from("memberships").select("id, status, start_date, end_date, packages(name)").eq("member_id", member.id).order("created_at", { ascending: false }).limit(12).returns<Ms[]>(),
        supabase.from("membership_requests").select("id, type, status, created_at, review_note").eq("member_id", member.id).order("created_at", { ascending: false }).limit(8).returns<Req[]>(),
      ])
    : [{ data: null }, { data: [] }, { data: [] }];

  if (!member) return <><PageTitle title={t.title} text={t.subtitle} /><Panel><p className="text-fg-muted">{memberPortalText.noProfile}</p></Panel></>;

  const left = overview?.end_date ? daysUntil(overview.end_date) : null;
  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title={t.current}>
          {overview?.plan_name ? (
            <div className="space-y-3">
              <p className="flex flex-wrap items-center gap-3">
                <span className="display text-3xl">{overview.plan_name}</span>
                <StatusBadge status={overview.membership_status} />
              </p>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-fg-muted">{t.from}</dt><dd className="font-semibold">{formatDate(overview.start_date)}</dd></div>
                <div><dt className="text-fg-muted">{t.until}</dt><dd className="font-semibold">{formatDate(overview.end_date)}</dd></div>
              </dl>
              {left !== null && overview.membership_status === "active" && <p className="display text-2xl text-accent-text dark:text-accent">{t.left(left)}</p>}
            </div>
          ) : (
            <p className="text-fg-muted">{t.none}</p>
          )}
        </Panel>

        <Panel title={t.requestTitle}>
          <RequestForm />
        </Panel>

        <Panel title={t.history}>
          {!history?.length ? <p className="text-fg-muted">{t.none}</p> : (
            <ul className="divide-y divide-border text-sm">
              {history.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span><span className="font-semibold">{m.packages?.name}</span> <span className="text-fg-muted">· {formatDate(m.start_date)} → {formatDate(m.end_date)}</span></span>
                  <StatusBadge status={m.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={t.yourRequests}>
          {!requests?.length ? <p className="text-fg-muted">—</p> : (
            <ul className="divide-y divide-border text-sm">
              {requests.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <span>{ownerText.requests.types[r.type]} <span className="text-fg-muted">· {formatDate(r.created_at)}{r.review_note ? ` · “${r.review_note}”` : ""}</span></span>
                  <Badge tone={r.status === "approved" ? "success" : r.status === "rejected" ? "danger" : "warning"}>{ownerText.requests.statuses[r.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
