import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { VisitorsView } from "@/components/desk/VisitorsView";

export const metadata: Metadata = { title: "Walk-ins & trials" };

export default async function VisitorsPage() {
  const { profile } = await requireArea("reception");
  return <VisitorsView role={profile.role} />;
}
