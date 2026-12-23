import type { Metadata } from "next";
import { Building2, ShieldCheck, UserCog, Users } from "lucide-react";
import { requireArea } from "@/lib/auth/session";
import { getUserCountsByRole } from "@/lib/data/stats";
import { accountsByRole, getActivityByDay, getCheckinsByDay, getRevenueByMonth } from "@/lib/data/charts";
import { chartText, dashboardAreas, roleLabels } from "@/config/site-data";
import { ComingSoon, PageTitle, StatCard } from "@/components/dashboard/Widgets";
import { DonutChart, TrendChart } from "@/components/charts/Charts";

export const metadata: Metadata = { title: "Super Admin" };

export default async function SuperAdminHome() {
  const { profile } = await requireArea("super-admin");
  const [counts, activity, revenue, checkins] = await Promise.all([
    getUserCountsByRole(),
    getActivityByDay(14),
    getRevenueByMonth(6),
    getCheckinsByDay(14),
  ]);
  return (
    <>
      <PageTitle title={`Welcome, ${profile.full_name || "admin"}`} text={dashboardAreas["super-admin"].welcome} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label={`${roleLabels.super_admin}s`} value={counts.super_admin} icon={ShieldCheck} />
        <StatCard label={`${roleLabels.gym_owner}s`} value={counts.gym_owner} icon={Building2} tone="accent" />
        <StatCard label={`${roleLabels.receptionist}s`} value={counts.receptionist} icon={UserCog} tone="success" />
        <StatCard label={`${roleLabels.member}s (logins)`} value={counts.member} icon={Users} tone="warning" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <DonutChart title={chartText.accountsTitle} text={chartText.accountsText} data={accountsByRole(counts)} totalLabel={chartText.accountsTotal} />
        <TrendChart title={chartText.activityTitle} text={chartText.activityText} data={activity} name={chartText.activityName} />
        <TrendChart title={chartText.revenueTitle} text={chartText.revenueText} data={revenue} unit="money" name={chartText.revenueName} />
        <TrendChart title={chartText.checkinsTitle} text={chartText.checkinsText} data={checkins} name={chartText.checkinsName} />
      </div>
      <ComingSoon area="super-admin" />
    </>
  );
}
