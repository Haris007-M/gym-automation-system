import { Suspense } from "react";
import { AlertCircle, CalendarClock, CheckCheck, UserCheck, Users } from "lucide-react";
import { getGymStats } from "@/lib/data/stats";
import {
  getCheckinsByDay,
  getCollectionsByDay,
  getMembersByPackage,
  getMembershipStatus,
  getNewMembersByMonth,
  getRevenueByMonth,
} from "@/lib/data/charts";
import { chartText } from "@/config/site-data";
import { StatCard } from "@/components/dashboard/Widgets";
import { BarsChart, DonutChart, TrendChart } from "@/components/charts/Charts";
import { ChartSkeleton, StatSkeletons } from "@/components/ui/Skeleton";

/**
 * Live numbers + charts for owner and reception. Every number goes through Row Level Security
 * (or a database function that checks the role again). `full` adds the owner-only money charts.
 * The numbers and the charts stream in separately, so the page shell and the numbers show up
 * without waiting for the slower chart queries.
 */
export function StaffOverview({ full = false }: { full?: boolean }) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<StatSkeletons />}>
        <Stats />
      </Suspense>
      <Suspense
        fallback={
          <div className="grid gap-4 lg:grid-cols-2">
            <ChartSkeleton />
            <ChartSkeleton />
          </div>
        }
      >
        <Charts full={full} />
      </Suspense>
    </div>
  );
}

async function Stats() {
  const s = await getGymStats();
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
      <StatCard label="Members" value={s.totalMembers} icon={Users} />
      <StatCard label="Active memberships" value={s.activeMembers} icon={UserCheck} tone="success" />
      <StatCard label="Check-ins today" value={s.checkinsToday} icon={CheckCheck} tone="accent" />
      <StatCard label="Expiring in 7 days" value={s.expiringSoon} icon={CalendarClock} tone="warning" />
      <StatCard label="Members with dues" value={s.pendingDues} icon={AlertCircle} tone="warning" />
    </div>
  );
}

/** Charts per row on wide screens: 3 or 6 charts -> three in a row, 4 -> two in a row (one per row on phones). */
const chartGrid = (n: number) => (n % 3 === 0 ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "grid gap-4 lg:grid-cols-2");

async function Charts({ full }: { full: boolean }) {
  const [checkins, collections, status, revenue, newMembers, plans] = await Promise.all([
    getCheckinsByDay(14),
    getCollectionsByDay(7),
    getMembershipStatus(),
    full ? getRevenueByMonth(6) : Promise.resolve([]),
    full ? getNewMembersByMonth(6) : Promise.resolve([]),
    full ? getMembersByPackage() : Promise.resolve([]),
  ]);
  const count = full ? 6 : 3;
  return (
    <div className={chartGrid(count)}>
      {full && <TrendChart title={chartText.revenueTitle} text={chartText.revenueText} data={revenue} unit="money" name={chartText.revenueName} />}
      <TrendChart title={chartText.checkinsTitle} text={chartText.checkinsText} data={checkins} name={chartText.checkinsName} />
      {!full && <BarsChart title={chartText.collectionsTitle} text={chartText.collectionsText} data={collections} unit="money" name={chartText.collectionsName} />}
      <DonutChart title={chartText.statusTitle} text={chartText.statusText} data={status} totalLabel={chartText.statusTotal} />
      {full && <BarsChart title={chartText.newMembersTitle} text={chartText.newMembersText} data={newMembers} name={chartText.newMembersName} />}
      {full && <DonutChart title={chartText.plansTitle} text={chartText.plansText} data={plans} totalLabel={chartText.plansTotal} />}
      {full && <BarsChart title={chartText.collectionsTitle} text={chartText.collectionsText} data={collections} unit="money" name={chartText.collectionsName} />}
    </div>
  );
}
