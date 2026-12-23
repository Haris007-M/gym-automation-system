import type { Metadata } from "next";
import { CalendarCheck, Flame, Footprints } from "lucide-react";
import { requireArea } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getMyMember } from "@/lib/data/member";
import { deskText, memberPortalText } from "@/config/site-data";
import { formatDate, formatDateTime, todayInGym } from "@/lib/utils";
import { PageTitle, StatCard } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { Empty, Panel } from "@/components/ui/Panel";

export const metadata: Metadata = { title: "My attendance" };
const t = memberPortalText.attendance;
type Row = { id: string; attended_on: string; checked_in_at: string; allowed: boolean; deny_reason: string | null };

export default async function AttendancePage() {
  await requireArea("member");
  const member = await getMyMember();
  const supabase = await createClient();
  const today = todayInGym();
  const monthStart = `${today.slice(0, 7)}-01`;
  const d30 = new Date(Date.parse(`${today}T00:00:00Z`) - 29 * 86_400_000).toISOString().slice(0, 10);
  const [rows, total, month, last30] = member
    ? await Promise.all([
        supabase.from("attendance").select("id, attended_on, checked_in_at, allowed, deny_reason").eq("member_id", member.id).order("checked_in_at", { ascending: false }).limit(40).returns<Row[]>(),
        supabase.from("attendance").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("allowed", true),
        supabase.from("attendance").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("allowed", true).gte("attended_on", monthStart),
        supabase.from("attendance").select("id", { count: "exact", head: true }).eq("member_id", member.id).eq("allowed", true).gte("attended_on", d30),
      ])
    : [{ data: [] as Row[] }, { count: 0 }, { count: 0 }, { count: 0 }];
  const list = rows.data ?? [];

  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t.thisMonth} value={month.count ?? 0} icon={CalendarCheck} tone="accent" />
        <StatCard label={t.streak} value={last30.count ?? 0} icon={Flame} />
        <StatCard label={t.total} value={total.count ?? 0} icon={Footprints} tone="success" />
      </div>
      <Panel className="mt-6">
        {list.length === 0 ? <Empty>{t.empty}</Empty> : (
          <ul className="divide-y divide-border text-sm">
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span><span className="font-semibold">{formatDate(r.attended_on)}</span> <span className="text-fg-muted">· {formatDateTime(r.checked_in_at)}</span></span>
                {r.allowed ? <Badge tone="success">{deskText.checkIn.allowed}</Badge> : <Badge tone="danger">{t.denied}</Badge>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
