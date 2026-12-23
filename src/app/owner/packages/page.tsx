import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { PackagesView } from "@/components/owner/PackagesView";

export const metadata: Metadata = { title: "Packages & pricing" };

export default async function PackagesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { profile } = await requireArea("owner");
  const { edit } = await searchParams;
  return <PackagesView base="/owner" canEdit={profile.role === "gym_owner"} edit={edit} />;
}
