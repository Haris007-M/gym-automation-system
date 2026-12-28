import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { MemberEdit } from "@/components/members/MemberEdit";

export const metadata: Metadata = { title: "Edit member" };

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea("reception");
  const { id } = await params;
  return <MemberEdit base="/reception" id={id} />;
}
