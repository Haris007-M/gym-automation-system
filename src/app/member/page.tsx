import type { Metadata } from "next";
import { CalendarDays, CreditCard, Dumbbell, IdCard } from "lucide-react";
import { requireArea } from "@/lib/auth/session";
import { getMyMembership } from "@/lib/data/stats";
import { getMyMember } from "@/lib/data/member";
import { getGym } from "@/lib/gym";
import { qrSvg } from "@/lib/qr";
import { getMyVisitsByWeek } from "@/lib/data/charts";
import { chartText, dashboardAreas, gymTimeZone } from "@/config/site-data";
import { formatMoney } from "@/lib/utils";
import Link from "next/link";
import { QrCode } from "lucide-react";
import { ComingSoon, PageTitle, StatCard } from "@/components/dashboard/Widgets";
import { CardFace } from "@/components/members/CardFace";
import { fileUrl } from "@/lib/members/files";
import { PrintButton } from "@/components/members/PrintButton";
import { DownloadCardButton } from "@/components/members/DownloadCardButton";
import { BarsChart, ProgressRing } from "@/components/charts/Charts";

export const metadata: Metadata = { title: "My membership" };

const DAY = 86_400_000;
const utc = (d: string) => Date.parse(`${d}T00:00:00Z`);

export default async function MemberHome() {
  const { profile } = await requireArea("member");
  const [m, visits, me, gym] = await Promise.all([getMyMembership(), getMyVisitsByWeek(8), getMyMember(), getGym()]);
  const svg = me ? await qrSvg(me.qr_token) : null;

  // progress through the current plan, from its first to its last day
  let percent = 0;
  let daysLeft = 0;
  const hasPlan = !!m && m.membership_status === "active" && !!m.start_date && !!m.end_date;
  if (hasPlan && m.start_date && m.end_date) {
    const total = Math.round((utc(m.end_date) - utc(m.start_date)) / DAY) + 1;
    const todayUtc = utc(new Intl.DateTimeFormat("en-CA", { timeZone: gymTimeZone }).format(new Date()));
    const used = Math.min(total, Math.max(0, Math.round((todayUtc - utc(m.start_date)) / DAY) + 1));
    percent = (used / total) * 100;
    daysLeft = Math.max(0, total - used);
  }

  return (
    <>
      <div className="print:hidden">
        <PageTitle title={`Hi, ${profile.full_name || "member"}`} text={dashboardAreas.member.welcome} />
      </div>
      {m ? (
        <>
          <div className="grid items-stretch gap-4 2xl:grid-cols-[minmax(0,28rem)_1fr] 2xl:gap-6">
            {me && svg && <CardFace gymName={gym.name} name={me.full_name} code={me.member_code} plan={m.plan_name} endDate={m.end_date} svg={svg} photo={me.photo_path ? fileUrl(me.id, "photo", me.updated_at) : null} className="mx-auto lg:mx-0" />}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 2xl:grid-rows-2 print:hidden">
              <StatCard label="Member ID" value={m.member_code} icon={IdCard} />
              <StatCard label={m.plan_name ? `Plan: ${m.plan_name}` : "Plan"} value={chartText.statusLabels[m.membership_status] ?? m.membership_status} icon={Dumbbell} tone={m.membership_status === "active" ? "success" : "warning"} />
              <StatCard label="Valid until" value={m.end_date ?? "—"} icon={CalendarDays} tone="accent" />
              <StatCard label="Balance due" value={formatMoney(Number(m.balance_due ?? 0))} icon={CreditCard} tone={Number(m.balance_due) > 0 ? "warning" : "success"} />
            </div>
          </div>
          {me && svg && (
            <div className="mt-4 flex flex-wrap items-center gap-2 print:hidden">
              <DownloadCardButton fileName={`${gym.name}-card-${me.member_code}`} />
              <PrintButton label="Print my card" />
              <Link href="/member/qr" className="inline-flex h-11 items-center gap-2 rounded-full border border-fg/25 px-5 text-sm font-semibold hover:border-accent hover:text-accent-text">
                <QrCode className="size-4" aria-hidden /> Big QR
              </Link>
            </div>
          )}
          <div className="mt-6 grid gap-4 lg:grid-cols-2 print:hidden">
            <BarsChart title={chartText.myVisitsTitle} text={chartText.myVisitsText} data={visits} name={chartText.myVisitsName} />
            <ProgressRing
              title={chartText.progressTitle}
              text={chartText.progressText}
              percent={percent}
              empty={!hasPlan}
              centerTop={hasPlan ? `${daysLeft}` : "—"}
              centerBottom={hasPlan ? "days left" : chartText.progressNone}
            />
          </div>
        </>
      ) : (
        <p className="rounded-card border border-border bg-surface p-5 text-fg-muted">
          Your member card is not linked to this login yet. Please ask reception to connect it.
        </p>
      )}
      <ComingSoon area="member" />
    </>
  );
}
