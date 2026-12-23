import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { ReportsView } from "@/components/owner/ReportsView";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ preset?: string; from?: string; to?: string }> }) {
  await requireArea("owner");
  return <ReportsView base="/owner" params={await searchParams} />;
}
