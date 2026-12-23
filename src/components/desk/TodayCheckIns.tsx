import { createClient } from "@/lib/supabase/server";
import { deskText } from "@/config/site-data";
import { formatDateTime, todayInGym } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Empty, Panel } from "@/components/ui/Panel";

type Row = { id: string; checked_in_at: string; method: string; allowed: boolean; deny_reason: string | null; members: { full_name: string; member_code: string } | null };

/** Live list of today's check-in attempts (allowed and refused). Runs through Row Level Security. */
export async function TodayCheckIns() {
  const t = deskText.checkIn;
  const supabase = await createClient();
  const { data } = await supabase
    .from("attendance")
    .select("id, checked_in_at, method, allowed, deny_reason, members(full_name, member_code)")
    .eq("attended_on", todayInGym())
    .order("checked_in_at", { ascending: false })
    .limit(40)
    .returns<Row[]>();
  const rows = data ?? [];
  return (
    <Panel title={t.todayTitle} text={`${rows.filter((r) => r.allowed).length} allowed · ${rows.filter((r) => !r.allowed).length} refused`} className="mt-6">
      {rows.length === 0 ? (
        <Empty>{t.todayEmpty}</Empty>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="min-w-0">
                <span className="font-semibold">{r.members?.full_name ?? "—"}</span>{" "}
                <span className="text-xs font-semibold text-fg-muted">{r.members?.member_code}</span>
                {!r.allowed && <span className="block text-sm text-danger">{t.reasons[r.deny_reason ?? ""] ?? r.deny_reason}</span>}
              </span>
              <span className="flex items-center gap-2 text-sm text-fg-muted">
                {formatDateTime(r.checked_in_at)}
                <Badge tone="neutral">{t.methods[r.method] ?? r.method}</Badge>
                <Badge tone={r.allowed ? "success" : "danger"}>{r.allowed ? t.allowed : t.denied}</Badge>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
