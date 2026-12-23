import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { requireReceptionFeature } from "@/lib/auth/manager";
import { ReportsView } from "@/components/owner/ReportsView";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ preset?: string; from?: string; to?: string }> }) {
  const { profile } = await requireArea("reception");
  await requireReceptionFeature(profile.role, "reports");
  return <ReportsView base="/reception" params={await searchParams} />;
}
