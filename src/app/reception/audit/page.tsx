import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { requireReceptionFeature } from "@/lib/auth/manager";
import { AuditView } from "@/components/owner/AuditView";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ table?: string; action?: string; page?: string }> }) {
  const { profile } = await requireArea("reception");
  await requireReceptionFeature(profile.role, "audit");
  const { table, action, page } = await searchParams;
  return <AuditView base="/reception" table={table} action={action} page={Number(page) > 0 ? Math.floor(Number(page)) : 1} />;
}
