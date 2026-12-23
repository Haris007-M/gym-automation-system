import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { canWriteIn } from "@/lib/auth/roles";
import { canManageFrom } from "@/lib/auth/manager";
import { dashboardAreas } from "@/config/site-data";
import { ComingSoon, PageTitle } from "@/components/dashboard/Widgets";
import { ScanButton } from "@/components/desk/ScanButton";
import { StaffOverview } from "@/components/dashboard/StaffOverview";

export const metadata: Metadata = { title: "Reception" };

export default async function ReceptionHome() {
  const { profile } = await requireArea("reception");
  return (
    <>
      <PageTitle title={`Hello, ${profile.full_name || "team"}`} text={dashboardAreas.reception.welcome} action={canWriteIn(profile.role, "reception") ? <ScanButton /> : undefined} />
      <StaffOverview full={await canManageFrom(profile.role, "reception", "reports")} />
      <ComingSoon area="reception" />
    </>
  );
}
