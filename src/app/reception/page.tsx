import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { dashboardAreas } from "@/config/site-data";
import { ComingSoon, PageTitle } from "@/components/dashboard/Widgets";
import { StaffOverview } from "@/components/dashboard/StaffOverview";

export const metadata: Metadata = { title: "Reception" };

export default async function ReceptionHome() {
  const { profile } = await requireArea("reception");
  return (
    <>
      <PageTitle title={`Hello, ${profile.full_name || "team"}`} text={dashboardAreas.reception.welcome} />
      <StaffOverview />
      <ComingSoon area="reception" />
    </>
  );
}
