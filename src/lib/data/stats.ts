import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ROLES, type Role } from "@/lib/auth/roles";

/** A count that failed to load is shown as "—" instead of breaking the page. */
const n = (r: { count: number | null; error: unknown }) => (r.error ? null : (r.count ?? 0));
const head = { count: "exact", head: true } as const;

function dayInZone(timeZone: string, offsetDays = 0) {
  let zone = timeZone;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: zone });
  } catch {
    zone = "UTC";
  }
  const base = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(base); // YYYY-MM-DD
}

export async function getGymStats() {
  const supabase = await createClient();
  const { data: settings } = await supabase.from("gym_settings").select("timezone").maybeSingle();
  const tz = settings?.timezone ?? "UTC";
  const today = dayInZone(tz);
  const inAWeek = dayInZone(tz, 7);

  const [members, active, dues, checkins, expiring] = await Promise.all([
    supabase.from("members").select("id", head).eq("is_archived", false),
    supabase.from("members_overview").select("id", head).eq("membership_status", "active"),
    supabase.from("members_overview").select("id", head).gt("balance_due", 0),
    supabase.from("attendance").select("id", head).eq("attended_on", today).eq("allowed", true),
    supabase.from("members_overview").select("id", head).eq("membership_status", "active").gte("end_date", today).lte("end_date", inAWeek),
  ]);
  return {
    totalMembers: n(members),
    activeMembers: n(active),
    pendingDues: n(dues),
    checkinsToday: n(checkins),
    expiringSoon: n(expiring),
  };
}

export async function getUserCountsByRole(): Promise<Record<Role, number | null>> {
  const supabase = await createClient();
  const results = await Promise.all(ROLES.map((role) => supabase.from("profiles").select("id", head).eq("role", role)));
  return Object.fromEntries(ROLES.map((role, i) => [role, n(results[i])])) as Record<Role, number | null>;
}

export async function getMyMembership() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("members_overview")
    .select("member_code, full_name, plan_name, start_date, end_date, membership_status, balance_due")
    .maybeSingle();
  return data;
}
