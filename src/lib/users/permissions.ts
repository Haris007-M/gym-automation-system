import type { Role } from "@/lib/auth/roles";

/** Who may create a staff login, and with which role. (Super admins are created only in the database.) */
export const CREATABLE_STAFF: Record<Role, readonly Role[]> = {
  super_admin: ["gym_owner", "receptionist"],
  gym_owner: ["receptionist"],
  receptionist: [],
  member: [],
};

/** Whose password / status a role may manage. Mirrors the rules enforced by the database trigger. */
export const MANAGEABLE: Record<Role, readonly Role[]> = {
  super_admin: ["gym_owner", "receptionist", "member"],
  gym_owner: ["receptionist", "member"],
  receptionist: [],
  member: [],
};

export const canManage = (caller: Role, target: Role) => MANAGEABLE[caller].includes(target);
