import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { currency, gymTimeZone } from "@/config/site-data";

/** Merge Tailwind class names safely. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format a number using the currency configured in site-data.ts. */
export function formatMoney(amount: number) {
  return new Intl.NumberFormat(currency.locale, {
    style: "currency",
    currency: currency.code,
    maximumFractionDigits: 0,
  }).format(amount);
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: gymTimeZone });

/** "2026-12-22" (a calendar date) → "22 Dec 2026". Never shifts by a day. */
export function formatDate(date: string | null | undefined) {
  return date ? dateFmt.format(new Date(`${date.slice(0, 10)}T00:00:00Z`)) : "—";
}
/** A timestamp → "22 Dec 2026, 14:05" in the gym's time zone. */
export function formatDateTime(ts: string | null | undefined) {
  return ts ? dateTimeFmt.format(new Date(ts)) : "—";
}

/** "2026-12-22T15:30" typed by someone at the gym (no zone) → the exact instant, in the gym's time zone. */
export function zonedToIso(local: string, timeZone: string = gymTimeZone) {
  const [d, t] = local.split("T");
  const [y, mo, da] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, da, h, mi);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(guess);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asLocal = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(guess - (asLocal - guess)).toISOString();
}

/** Today's calendar date (YYYY-MM-DD) in the gym's time zone, not the server's. */
export function todayInGym() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: gymTimeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Whole days from today (gym time) to a calendar date. Negative = in the past. */
export function daysUntil(date: string) {
  return Math.round((Date.parse(`${date.slice(0, 10)}T00:00:00Z`) - Date.parse(`${todayInGym()}T00:00:00Z`)) / 86_400_000);
}
