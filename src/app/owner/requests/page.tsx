import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { RequestsView } from "@/components/owner/RequestsView";

export const metadata: Metadata = { title: "Member requests" };

export default async function RequestsPage() {
  const { profile } = await requireArea("owner");
  return <RequestsView base="/owner" canDecide={profile.role === "gym_owner"} />;
}
