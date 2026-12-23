import "server-only";
import { createClient } from "@/lib/supabase/server";
import { chartText, roleLabels } from "@/config/site-data";
import { ROLES } from "@/lib/auth/roles";
import type { Point, Slice } from "@/components/charts/Charts";

/*
 * Every function runs as the logged-in user. The database functions behind them check the role again,
 * so a member who somehow called an owner-only chart would get an error, not data.
 * A failed query returns an empty list: the page still renders and the chart shows its empty state.
 */

type Row = Record<string, string | number>;

async function rpc(fn: string, args?: Record<string, number>): Promise<Row[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error || !Array.isArray(data)) return [];
  return data as Row[];
}

// "2026-12-22" → a date at UTC midnight, formatted in UTC so the label never shifts a day
const parse = (d: string | number) => new Date(`${String(d).slice(0, 10)}T00:00:00Z`);
const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
const label = (f: Intl.DateTimeFormat, d: string | number) => f.format(parse(d));

export async function getCheckinsByDay(days = 14): Promise<Point[]> {
  return (await rpc("stats_checkins_by_day", { p_days: days })).map((r) => ({ label: label(dayFmt, r.bucket), value: Number(r.visits) }));
}
export async function getCollectionsByDay(days = 7): Promise<Point[]> {
  return (await rpc("stats_collections_by_day", { p_days: days })).map((r) => ({ label: label(dayFmt, r.bucket), value: Number(r.total) }));
}
export async function getNewMembersByMonth(months = 6): Promise<Point[]> {
  return (await rpc("stats_new_members_by_month", { p_months: months })).map((r) => ({ label: label(monthFmt, r.bucket), value: Number(r.members) }));
}
export async function getRevenueByMonth(months = 6): Promise<Point[]> {
  return (await rpc("stats_revenue_by_month", { p_months: months })).map((r) => ({ label: label(monthFmt, r.bucket), value: Number(r.total) }));
}
export async function getActivityByDay(days = 14): Promise<Point[]> {
  return (await rpc("stats_activity_by_day", { p_days: days })).map((r) => ({ label: label(dayFmt, r.bucket), value: Number(r.changes) }));
}
export async function getMyVisitsByWeek(weeks = 8): Promise<Point[]> {
  return (await rpc("stats_my_visits_by_week", { p_weeks: weeks })).map((r) => ({ label: label(dayFmt, r.bucket), value: Number(r.visits) }));
}

// colors reference the chart palette in theme.css
const statusColor: Record<string, string> = {
  active: "var(--chart-4)",
  pending: "var(--chart-2)",
  upcoming: "var(--chart-1)",
  expired: "var(--chart-5)",
  suspended: "var(--chart-5)",
  cancelled: "var(--chart-3)",
  none: "var(--chart-3)",
};
const palette = ["var(--chart-1)", "var(--chart-2)", "var(--chart-4)", "var(--chart-3)", "var(--chart-5)"];

export async function getMembershipStatus(): Promise<Slice[]> {
  return (await rpc("stats_membership_breakdown")).map((r) => ({
    name: chartText.statusLabels[String(r.status)] ?? String(r.status),
    value: Number(r.members),
    color: statusColor[String(r.status)] ?? "var(--chart-3)",
  }));
}
export async function getMembersByPackage(): Promise<Slice[]> {
  return (await rpc("stats_members_by_package")).map((r, i) => ({ name: String(r.package), value: Number(r.members), color: palette[i % palette.length] }));
}
export function accountsByRole(counts: Record<(typeof ROLES)[number], number | null>): Slice[] {
  return ROLES.map((role, i) => ({ name: roleLabels[role], value: counts[role] ?? 0, color: palette[i % palette.length] }));
}
