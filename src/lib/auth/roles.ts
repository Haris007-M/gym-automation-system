/**
 * Role + route rules (logic only — labels and menus live in src/config/site-data.ts).
 * Mirrors the `user_role` enum in the database.
 */
export const ROLES = ["super_admin", "gym_owner", "receptionist", "member"] as const;
export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Where each role lands after login. */
export const ROLE_HOME: Record<Role, string> = {
  super_admin: "/super-admin",
  gym_owner: "/owner",
  receptionist: "/reception",
  member: "/member",
};

export type AreaKey = "super-admin" | "owner" | "reception" | "member";

/** Which roles may open which part of the app. Higher roles can use the areas below them. */
export const AREA_ACCESS: Record<AreaKey, readonly Role[]> = {
  "super-admin": ["super_admin"],
  owner: ["super_admin", "gym_owner"],
  reception: ["super_admin", "gym_owner", "receptionist"],
  member: ["member"],
};

/**
 * Who may CHANGE gym data (admit, take payments, check in, manage visitors/packages).
 * The super admin can open every area but only to LOOK: the database refuses their writes too
 * (migration 0007), so this list is just the friendly first line of defence.
 */
export const canOperate = (role: Role) => role === "gym_owner" || role === "receptionist";
/**
 * "Switch view" is look-only for everyone. You can CHANGE things only in your own area:
 * the receptionist in Reception, the gym owner in Owner. (The owner opens Reception just to look.)
 * Super admin changes nothing outside their own area.
 */
export const canWriteIn = (role: Role, area: AreaKey) =>
  (role === "receptionist" && area === "reception") || (role === "gym_owner" && area === "owner");
/** Which area a page lives in, from the URL prefix its components were given ("/owner" or "/reception"). */
export const areaOfBase = (base: string): AreaKey => (base === "/owner" ? "owner" : "reception");

/** Owner-only business settings: packages, request decisions, voiding invoices. */
export const isOwner = (role: Role) => role === "gym_owner";

export const areaPath = (area: AreaKey) => `/${area}`;

const isUnder = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + "/");

/** URL prefixes that need a logged-in user. */
export const PROTECTED_PREFIXES = ["/super-admin", "/owner", "/reception", "/member", "/dashboard", "/blocked", "/reset-password", "/change-password"];
/** Pages only for visitors who are NOT logged in. */
export const GUEST_ONLY_PATHS = ["/login", "/forgot-password"];

export const isProtectedPath = (path: string) => PROTECTED_PREFIXES.some((p) => isUnder(path, p));
export const isGuestOnlyPath = (path: string) => GUEST_ONLY_PATHS.some((p) => isUnder(path, p));

/**
 * Validates a post-login redirect target. Only same-site paths inside an area the role may open
 * are accepted; anything else (other sites, odd characters, other roles' areas) is dropped.
 */
export function safeNextPath(next: unknown, role: Role): string | null {
  if (typeof next !== "string" || next.length > 200) return null;
  if (!/^\/[A-Za-z0-9\-._~/]*$/.test(next) || next.startsWith("//") || next.includes("..")) return null;
  const allowed = (Object.keys(AREA_ACCESS) as AreaKey[])
    .filter((a) => AREA_ACCESS[a].includes(role))
    .some((a) => isUnder(next, areaPath(a)));
  return allowed ? next : null;
}
