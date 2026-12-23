import "server-only";
import { headers } from "next/headers";
import { getVerifiedSession } from "@/lib/auth/session";
import { canOperate, isOwner } from "@/lib/auth/roles";

/**
 * Gate for every server action that changes gym data. Re-checked on each call, with the Auth server
 * confirming the session. Returns null for: guests, suspended users, people who must still replace
 * a temporary password, members, and the super admin (read-only outside their own area).
 */
export async function requireOperator() {
  const s = await getVerifiedSession();
  if (!s || s.profile.status !== "active" || s.profile.must_change_password) return null;
  if (!canOperate(s.profile.role)) return null;
  // The owner may look at the Reception area but not change anything there. The page the form was sent from
  // is read from the Referer header (browsers always send it for same-site forms). The database cannot tell the
  // two areas apart, so this is an application-level rule, not a security boundary: the owner is trusted anyway.
  if (s.profile.role === "gym_owner") {
    const referer = (await headers()).get("referer");
    try {
      if (referer && new URL(referer).pathname.startsWith("/reception")) return null;
    } catch {
      /* unreadable referer: allow */
    }
  }
  return s;
}

/** Same, but only the gym owner (packages, request decisions, invoice voiding). */
export async function requireOwner() {
  const s = await requireOperator();
  return s && isOwner(s.profile.role) ? s : null;
}
