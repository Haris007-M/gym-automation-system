import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { InvoicesView } from "@/components/desk/InvoicesView";

export const metadata: Metadata = { title: "Invoices & payments" };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; page?: string }> }) {
  const { profile } = await requireArea("reception");
  const { tab, q, page } = await searchParams;
  return <InvoicesView base="/reception" role={profile.role} tab={tab} q={q} page={Number(page) > 0 ? Math.floor(Number(page)) : 1} />;
}
