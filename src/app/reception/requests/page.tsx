import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { canManageFrom, requireReceptionFeature } from "@/lib/auth/manager";
import { RequestsView } from "@/components/owner/RequestsView";

export const metadata: Metadata = { title: "Member requests" };

export default async function RequestsPage() {
  const { profile } = await requireArea("reception");
  await requireReceptionFeature(profile.role, "requests");
  return <RequestsView base="/reception" canDecide={await canManageFrom(profile.role, "reception", "requests")} />;
}
