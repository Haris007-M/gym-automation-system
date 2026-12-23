import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { usersText } from "@/config/site-data";
import { UsersManager } from "@/components/users/UsersManager";

export const metadata: Metadata = { title: "Users & roles" };

export default async function SuperAdminUsersPage() {
  const viewer = await requireArea("super-admin");
  return (
    <UsersManager
      viewer={viewer}
      title={usersText.superAdminTitle}
      subtitle={usersText.superAdminSubtitle}
      listRoles={["super_admin", "gym_owner", "receptionist"]}
    />
  );
}
