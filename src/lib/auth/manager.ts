import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { receptionFeatures, type ReceptionFeature } from "@/config/site-data";
import type { AreaKey, Role } from "@/lib/auth/roles";

/**
 * Which owner-level pages the owner / super admin handed to the receptionist (Gym settings switches).
 * Read with the caller's own session (Row Level Security lets every logged-in user read gym_settings). The
 * database enforces the same rule in is_manager('x') / can_manage('x') (migration 0008), so this list only
 * decides what the screens offer. Before migration 0008 is run the column does not exist: then nothing is on.
 */
export const getReceptionAccess = cache(async (): Promise<ReceptionFeature[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("gym_settings").select("receptionist_access").maybeSingle();
  const list: unknown = data?.receptionist_access;
  const valid = new Set<string>(receptionFeatures.map((f) => f.key));
  return Array.isArray(list) ? (list.filter((x) => typeof x === "string" && valid.has(x)) as ReceptionFeature[]) : [];
});

/** Owner pages inside the Reception area exist only for a receptionist who was given that feature (others get a 404). */
export async function requireReceptionFeature(role: Role, feature: ReceptionFeature) {
  if (role === "receptionist" && !(await getReceptionAccess()).includes(feature)) notFound();
}

/** Can this person change owner-level data of this kind from the page they are on? */
export async function canManageFrom(role: Role, area: AreaKey, feature: ReceptionFeature) {
  if (role === "gym_owner") return area === "owner";
  if (role === "receptionist") return area === "reception" && (await getReceptionAccess()).includes(feature);
  return false;
}
