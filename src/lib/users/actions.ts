"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getVerifiedSession } from "@/lib/auth/session";
import { isRole, type Role } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTempPassword } from "@/lib/security/password";
import { logAudit } from "@/lib/audit";
import { CREATABLE_STAFF, canManage } from "@/lib/users/permissions";
import { usersText } from "@/config/site-data";

export type Credentials = { name: string; email: string; role: Role; tempPassword: string };
export type UserFormState = { error?: string; credentials?: Credentials };

const createSchema = z.object({
  fullName: z.string().trim().min(2, usersText.nameRequired).max(120),
  email: z.string().trim().toLowerCase().email(usersText.emailInvalid).max(254),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[0-9+\-\s()]*$/, usersText.phoneInvalid)
    .optional()
    .transform((v) => v || null),
  role: z.string().refine(isRole, usersText.roleInvalid),
});

/** The caller must be a logged-in, active, fully set-up manager. Re-checked on EVERY action. */
async function requireManager() {
  const s = await getVerifiedSession();
  if (!s || s.profile.status !== "active" || s.profile.must_change_password) return null;
  if (CREATABLE_STAFF[s.profile.role].length === 0) return null;
  return s;
}

export async function createStaffUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const session = await requireManager();
  if (!session) return { error: usersText.notAllowed };

  const parsed = createSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? undefined,
    role: formData.get("role"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? usersText.generic };
  const { fullName, email, phone } = parsed.data;
  const role = parsed.data.role as Role;
  if (!CREATABLE_STAFF[session.profile.role].includes(role)) return { error: usersText.notAllowed };

  const admin = createAdminClient();
  const tempPassword = generateTempPassword();

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error || !data.user) {
    return { error: /already|registered|exists/i.test(error?.message ?? "") ? usersText.emailTaken : usersText.generic };
  }

  // a database trigger already created the profile (as "member"); now set the real role
  const { error: profileError } = await admin
    .from("profiles")
    .update({ role, full_name: fullName, phone, status: "active", must_change_password: true })
    .eq("id", data.user.id);
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id); // never leave a half-made account behind
    return { error: usersText.generic };
  }

  await logAudit({
    actorId: session.userId,
    actorRole: session.profile.role,
    action: "CREATE_USER",
    table: "profiles",
    recordId: data.user.id,
    data: { email, role, full_name: fullName },
  });
  revalidatePath("/super-admin/users");
  revalidatePath("/owner/staff");
  return { credentials: { name: fullName, email, role, tempPassword } };
}

const idSchema = z.string().uuid();

export async function resetUserPassword(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const session = await requireManager();
  const id = idSchema.safeParse(formData.get("userId"));
  if (!session || !id.success) return { error: usersText.notAllowed };
  if (id.data === session.userId) return { error: usersText.notYourself };

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("id, role, full_name, email").eq("id", id.data).maybeSingle();
  if (!target || !isRole(target.role) || !canManage(session.profile.role, target.role)) return { error: usersText.notAllowed };

  const tempPassword = generateTempPassword();
  const { error } = await admin.auth.admin.updateUserById(target.id, { password: tempPassword });
  if (error) return { error: usersText.generic };
  const { error: flagError } = await admin.from("profiles").update({ must_change_password: true }).eq("id", target.id);
  if (flagError) return { error: usersText.generic };

  await logAudit({
    actorId: session.userId,
    actorRole: session.profile.role,
    action: "RESET_PASSWORD",
    table: "profiles",
    recordId: target.id,
    data: { email: target.email },
  });
  revalidatePath("/super-admin/users");
  revalidatePath("/owner/staff");
  return { credentials: { name: target.full_name || target.email || "User", email: target.email ?? "", role: target.role, tempPassword } };
}

/** Suspend or re-activate. Runs as the CALLER, so Row Level Security and the role-hierarchy trigger decide. */
export async function setUserStatus(formData: FormData): Promise<void> {
  const session = await requireManager();
  const id = idSchema.safeParse(formData.get("userId"));
  const status = formData.get("status");
  if (!session || !id.success || (status !== "active" && status !== "suspended")) return;
  if (id.data === session.userId) return;

  const supabase = await createClient();
  const { data } = await supabase.from("profiles").update({ status }).eq("id", id.data).select("id");
  if (data?.length) {
    await logAudit({
      actorId: session.userId,
      actorRole: session.profile.role,
      action: status === "suspended" ? "SUSPEND_USER" : "ACTIVATE_USER",
      table: "profiles",
      recordId: id.data,
    });
  }
  revalidatePath("/super-admin/users");
  revalidatePath("/owner/staff");
}
