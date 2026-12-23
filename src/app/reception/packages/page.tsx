import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { canManageFrom, requireReceptionFeature } from "@/lib/auth/manager";
import { PackagesView } from "@/components/owner/PackagesView";

export const metadata: Metadata = { title: "Packages & pricing" };

export default async function PackagesPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { profile } = await requireArea("reception");
  await requireReceptionFeature(profile.role, "packages"); // receptionist: only if the owner switched it on
  const { edit } = await searchParams;
  return <PackagesView base="/reception" canEdit={await canManageFrom(profile.role, "reception", "packages")} edit={edit} />;
}
