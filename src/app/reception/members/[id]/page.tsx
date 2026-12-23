import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { MemberDetail } from "@/components/members/MemberDetail";

export const metadata: Metadata = { title: "Member" };

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea("reception");
  const { id } = await params;
  return <MemberDetail base="/reception" id={id} />;
}
