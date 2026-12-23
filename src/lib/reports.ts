import "server-only";
import { todayInGym } from "@/lib/utils";

export type Period = { from: string; to: string; preset: string | null };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);
const valid = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Turns ?preset= / ?from=&to= into a safe date range (in the gym's calendar). Falls back to "this month". */
export function resolvePeriod(params: { preset?: string; from?: string; to?: string }): Period & { error?: boolean } {
  const today = todayInGym();
  const t = utc(today);
  const monthStart = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1));
  if (params.preset === "last") {
    const start = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1));
    return { from: iso(start), to: iso(new Date(monthStart.getTime() - 86_400_000)), preset: "last" };
  }
  if (params.preset === "quarter") return { from: iso(new Date(t.getTime() - 89 * 86_400_000)), to: today, preset: "quarter" };
  if (valid(params.from) && valid(params.to)) {
    const span = (utc(params.to).getTime() - utc(params.from).getTime()) / 86_400_000;
    if (span < 0 || span > 400) return { from: iso(monthStart), to: today, preset: "month", error: true };
    return { from: params.from, to: params.to, preset: null };
  }
  return { from: iso(monthStart), to: today, preset: "month" };
}

export type Summary = {
  collected: number;
  by_method: { method: string; total: number }[];
  invoiced: number;
  outstanding: number;
  new_members: number;
  visits: number;
  denied: number;
  active_members: number;
  expiring_30: number;
  top_packages: { name: string; count: number }[];
};
