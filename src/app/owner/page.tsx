import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { canWriteIn } from "@/lib/auth/roles";
import { dashboardAreas } from "@/config/site-data";
import { ComingSoon, PageTitle } from "@/components/dashboard/Widgets";
import { ScanButton } from "@/components/desk/ScanButton";
import { StaffOverview } from "@/components/dashboard/StaffOverview";

export const metadata: Metadata = { title: "Owner dashboard" };

export default async function OwnerHome() {
  const { profile } = await requireArea("owner"); // layouts do not re-run on navigation: check again here
  return (
    <>
      <PageTitle title={`Welcome, ${profile.full_name || "owner"}`} text={dashboardAreas.owner.welcome} action={canWriteIn(profile.role, "owner") ? <ScanButton /> : undefined} />
      <StaffOverview full />
      <ComingSoon area="owner" />
    </>
  );
}
