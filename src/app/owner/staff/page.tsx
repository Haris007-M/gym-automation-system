import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { usersText } from "@/config/site-data";
import { UsersManager } from "@/components/users/UsersManager";

export const metadata: Metadata = { title: "Staff & permissions" };

export default async function OwnerStaffPage() {
  const viewer = await requireArea("owner");
  return <UsersManager viewer={viewer} title={usersText.ownerTitle} subtitle={usersText.ownerSubtitle} listRoles={["receptionist"]} />;
}
