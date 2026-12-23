import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { MemberCard } from "@/components/members/MemberCard";

export const metadata: Metadata = { title: "Member card & receipt" };

export default async function MemberCardPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea("reception");
  const { id } = await params;
  return <MemberCard base="/reception" id={id} />;
}
