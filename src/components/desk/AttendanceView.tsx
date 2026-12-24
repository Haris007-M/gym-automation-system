import Link from "next/link";
import { CalendarCheck, ChevronLeft, ChevronRight, Search, UserCheck, UserX } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { deskText } from "@/config/site-data";
import { cn, formatDate, formatDateTime, todayInGym } from "@/lib/utils";
import { PageTitle, StatCard } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/fields";
import { Empty, Panel } from "@/components/ui/Panel";
import { Pager } from "@/components/ui/Pager";

const t = deskText.attendance;
const c = deskText.checkIn;
const PAGE = 20;
const STATUS = ["all", "allowed", "denied"] as const;
const cleanSearch = (v: string) => v.normalize("NFKC").replace(/[^\p{L}\p{N} +.@-]/gu, "").trim().slice(0, 40);
const shiftDay = (d: string, by: number) => new Date(Date.parse(`${d}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
const validDay = (v: string | undefined, fallback: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && v <= fallback ? v : fallback);

type Row = { id: string; member_id: string; checked_in_at: string; method: string; allowed: boolean; deny_reason: string | null; recorded_by: string | null; members: { full_name: string; member_code: string } | null };

/**
 * Attendance for one day, for staff (reception, owner) and the super admin (read-only).
 * `base` is "/reception", "/owner" or "/super-admin". Every query runs under the caller's own session, so Row Level
 * Security decides what is visible.
 */
export async function AttendanceView({ base, date, status, q = "", page = 1 }: { base: string; date?: string; status?: string; q?: string; page?: number }) {
  const today = todayInGym();
  const day = validDay(date, today);
  const tab = (STATUS as readonly string[]).includes(status ?? "") ? (status as (typeof STATUS)[number]) : "all";
  const search = cleanSearch(q);
  const from = (Math.max(1, page) - 1) * PAGE;
  const supabase = await createClient();

  let memberIds: string[] = [];
  if (search) {
    const { data } = await supabase.from("members").select("id").or(`full_name.ilike.%${search}%,phone.ilike.%${search}%,member_code.ilike.%${search}%`).limit(50);
    memberIds = (data ?? []).map((m) => m.id);
  }

  let list = supabase
    .from("attendance")
    .select("id, member_id, checked_in_at, method, allowed, deny_reason, recorded_by, members(full_name, member_code)", { count: "exact" })
    .eq("attended_on", day)
    .order("checked_in_at", { ascending: false })
    .range(from, from + PAGE - 1);
  if (tab === "allowed") list = list.eq("allowed", true);
  if (tab === "denied") list = list.eq("allowed", false);
  if (search) list = memberIds.length ? list.in("member_id", memberIds) : list.eq("member_id", "00000000-0000-0000-0000-000000000000");

  const monthStart = `${day.slice(0, 7)}-01`;
  const count = (allowed: boolean) => supabase.from("attendance").select("id", { count: "exact", head: true }).eq("attended_on", day).eq("allowed", allowed);
  const [{ data, count: total }, present, refused, month] = await Promise.all([
    list.returns<Row[]>(),
    count(true),
    count(false),
    supabase.from("attendance").select("id", { count: "exact", head: true }).eq("allowed", true).gte("attended_on", monthStart).lte("attended_on", day),
  ]);
  const rows = data ?? [];

  const ids = [...new Set(rows.map((r) => r.recorded_by).filter((x): x is string => !!x))];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, full_name, email").in("id", ids) : { data: [] };
  const staff = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || ""]));

  const pages = Math.max(1, Math.ceil((total ?? 0) / PAGE));
  const href = (p: number, opts: { d?: string; s?: string } = {}) => {
    const params = new URLSearchParams();
    const d = opts.d ?? day;
    const s = opts.s ?? tab;
    if (d !== today) params.set("date", d);
    if (s !== "all") params.set("status", s);
    if (search) params.set("q", search);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `${base}/attendance${qs ? `?${qs}` : ""}`;
  };
  const canOpenMember = base !== "/super-admin"; // the super admin has no member pages
  const chip = (active: boolean) => cn("rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", active ? "border-accent bg-accent-soft text-accent-text" : "border-border bg-surface text-fg-muted hover:bg-surface-2");
  const step = "grid size-10 place-items-center rounded-full border border-border bg-surface text-fg-muted transition-colors hover:bg-surface-2";

  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label={t.present} value={present.count ?? 0} icon={UserCheck} tone="success" />
        <StatCard label={t.refused} value={refused.count ?? 0} icon={UserX} tone="warning" />
        <StatCard label={t.month} value={month.count ?? 0} icon={CalendarCheck} tone="accent" />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link href={href(1, { d: shiftDay(day, -1) })} className={step} aria-label={t.prev}><ChevronLeft className="size-5" aria-hidden /></Link>
        <p className="min-w-36 text-center font-display text-lg font-semibold">{formatDate(day)}{day === today && <span className="ml-2 text-sm font-normal text-fg-muted">· {t.today}</span>}</p>
        {day < today ? <Link href={href(1, { d: shiftDay(day, 1) })} className={step} aria-label={t.next}><ChevronRight className="size-5" aria-hidden /></Link> : <span className={cn(step, "opacity-40")} aria-hidden><ChevronRight className="size-5" /></span>}
        {day !== today && <Link href={href(1, { d: today })} className={chip(false)}>{t.today}</Link>}
        <form method="get" action={`${base}/attendance`} className="ml-auto flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="att-date">{t.day}</label>
          <input id="att-date" name="date" type="date" max={today} defaultValue={day} className={cn(inputClass, "h-10 w-auto")} />
          {tab !== "all" && <input type="hidden" name="status" value={tab} />}
          {search && <input type="hidden" name="q" value={search} />}
          <Button type="submit" variant="outline" className="h-10">{t.go}</Button>
        </form>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Status" className="flex flex-wrap items-center gap-2">
          {STATUS.map((s) => <Link key={s} href={href(1, { s })} aria-current={tab === s ? "true" : undefined} className={chip(tab === s)}>{t.tabs[s]}</Link>)}
        </nav>
        <form method="get" action={`${base}/attendance`} className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input name="q" defaultValue={search} placeholder={t.searchPlaceholder} maxLength={40} className={cn(inputClass, "h-10 pl-9")} aria-label={t.searchPlaceholder} />
          {day !== today && <input type="hidden" name="date" value={day} />}
          {tab !== "all" && <input type="hidden" name="status" value={tab} />}
        </form>
      </div>

      <Panel className="mt-4" title={t.entries(total ?? 0)}>
        {rows.length === 0 ? (
          <Empty>{search ? t.emptySearch : t.empty}</Empty>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="min-w-0">
                  {canOpenMember ? <Link href={`${base}/members/${r.member_id}`} className="font-semibold hover:text-accent-text hover:underline">{r.members?.full_name ?? "—"}</Link> : <span className="font-semibold">{r.members?.full_name ?? "—"}</span>}{" "}
                  <span className="text-xs font-semibold text-fg-muted">{r.members?.member_code}</span>
                  {!r.allowed && <span className="block text-sm text-danger">{c.reasons[r.deny_reason ?? ""] ?? r.deny_reason}</span>}
                  {r.recorded_by && staff.get(r.recorded_by) && <span className="block text-xs text-fg-muted">{t.recordedBy} {staff.get(r.recorded_by)}</span>}
                </span>
                <span className="flex items-center gap-2 text-sm text-fg-muted">
                  {formatDateTime(r.checked_in_at)}
                  <Badge tone="neutral">{c.methods[r.method] ?? r.method}</Badge>
                  <Badge tone={r.allowed ? "success" : "danger"}>{r.allowed ? c.allowed : c.denied}</Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Pager page={Math.min(page, pages)} pages={pages} href={(p) => href(p)} />
    </>
  );
}
