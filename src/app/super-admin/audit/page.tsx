import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { AuditView } from "@/components/owner/AuditView";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ table?: string; action?: string; page?: string }> }) {
  await requireArea("super-admin");
  const { table, action, page } = await searchParams;
  return <AuditView base="/super-admin" table={table} action={action} page={Number(page) > 0 ? Math.floor(Number(page)) : 1} />;
}
