import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateTempPassword } from "@/lib/security/password";
import { logAudit } from "@/lib/audit";
import type { Credentials } from "@/lib/users/actions";
import type { Role } from "@/lib/auth/roles";
import { usersText } from "@/config/site-data";

/**
 * Gives an existing member a portal login with a temporary password (shown once by the caller).
 * Runs with the service-role key, so the CALLER must already have checked that the person is staff.
 * Nothing half-made is left behind: if linking fails, the new login is deleted again.
 */
export async function provisionMemberLogin(input: {
  memberId: string;
  fullName: string;
  email: string;
  phone: string;
  actor: { id: string; role: Role };
}): Promise<{ credentials?: Credentials; error?: string }> {
  const admin = createAdminClient();
  const tempPassword = generateTempPassword();

  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { full_name: input.fullName },
  });
  if (error || !data.user) {
    return { error: /already|registered|exists/i.test(error?.message ?? "") ? usersText.emailTaken : usersText.generic };
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({ full_name: input.fullName, phone: input.phone, status: "active", must_change_password: true })
    .eq("id", data.user.id);
  // link only if the member has no login yet (the guard prevents taking over somebody else's)
  const { data: linked, error: linkError } = await admin
    .from("members")
    .update({ profile_id: data.user.id, email: input.email })
    .eq("id", input.memberId)
    .is("profile_id", null)
    .select("id");

  if (profileError || linkError || !linked?.length) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: usersText.generic };
  }

  await logAudit({
    actorId: input.actor.id,
    actorRole: input.actor.role,
    action: "CREATE_USER",
    table: "profiles",
    recordId: data.user.id,
    data: { email: input.email, role: "member", member_id: input.memberId },
  });
  return { credentials: { name: input.fullName, email: input.email, role: "member", tempPassword } };
}
