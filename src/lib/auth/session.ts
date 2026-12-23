import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/env";
import { AREA_ACCESS, ROLE_HOME, isRole, type AreaKey, type Role } from "@/lib/auth/roles";

export type Profile = {
  id: string;
  role: Role;
  status: "active" | "suspended";
  full_name: string;
  email: string | null;
  must_change_password: boolean;
};
export type Session = { userId: string; profile: Profile };

/**
 * Data Access Layer: the one place that answers "who is this and what may they do?".
 * getUser() asks the Supabase Auth server to validate the token (not just read the cookie), then the
 * profile row is read through Row Level Security. Memoised, so many calls cost one lookup per request.
 */
/**
 * Two levels of checking:
 *  - FAST (pages, layouts): getClaims() verifies the token's signature and expiry without a round trip to the
 *    Auth server (the proxy already did the same and refreshed the cookie). Account status and role are still
 *    read from the database on every request, so suspending someone takes effect immediately.
 *  - STRICT (anything that changes data): getUser() asks the Auth server, so a revoked session is refused too.
 * Both are memoised per request.
 */
const readUser = async (strict: boolean): Promise<{ id: string } | null> => {
  if (!getSupabaseEnv()) return null;
  const supabase = await createClient();
  if (strict) {
    const { data, error } = await supabase.auth.getUser();
    return error || !data.user ? null : { id: data.user.id };
  }
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  return error || !sub ? null : { id: sub };
};

/** Is there a valid login at all (even if its profile cannot be read)? */
export const getAuthUser = cache(() => readUser(false));
const getStrictUser = cache(() => readUser(true));

async function loadSession(user: { id: string } | null): Promise<Session | null> {
  if (!user) return null;
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, status, full_name, email, must_change_password")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || !isRole(profile.role)) return null;
  return { userId: user.id, profile: profile as Profile };
}

/** For reading pages. */
export const getSession = cache(async () => loadSession(await getAuthUser()));
/** For server actions and anything that writes: the Auth server confirms the session is still valid. */
export const getVerifiedSession = cache(async () => loadSession(await getStrictUser()));

/** Use at the top of every protected layout AND page. Redirects instead of rendering when not allowed. */
export async function requireArea(area: AreaKey): Promise<Session> {
  const session = await getSession();
  // Signed in but no readable profile → /dashboard explains the problem (never bounce back to /login: the proxy
  // sends signed-in people away from /login, which would loop forever).
  if (!session) redirect((await getAuthUser()) ? "/dashboard" : "/login");
  if (session.profile.status !== "active") redirect("/blocked");
  if (session.profile.must_change_password) redirect("/change-password"); // temporary password must be replaced first
  if (!AREA_ACCESS[area].includes(session.profile.role)) redirect(ROLE_HOME[session.profile.role]);
  return session;
}
