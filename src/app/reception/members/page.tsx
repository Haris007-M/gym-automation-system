import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { MembersList } from "@/components/members/MembersList";

export const metadata: Metadata = { title: "Members" };

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireArea("reception");
  const { q, status, page } = await searchParams;
  return <MembersList base="/reception" q={q} status={status} page={Number(page) > 0 ? Math.floor(Number(page)) : 1} />;
}
