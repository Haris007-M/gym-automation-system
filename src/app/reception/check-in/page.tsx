import type { Metadata } from "next";
import { Suspense } from "react";
import { requireArea } from "@/lib/auth/session";
import { canWriteIn } from "@/lib/auth/roles";
import { deskText } from "@/config/site-data";
import { PageTitle } from "@/components/dashboard/Widgets";
import { CheckInPanel } from "@/components/desk/CheckInPanel";
import { TodayCheckIns } from "@/components/desk/TodayCheckIns";
import { Panel } from "@/components/ui/Panel";
import { Skeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: "QR check-in" };

export default async function CheckInPage() {
  const { profile } = await requireArea("reception");
  const t = deskText.checkIn;
  return (
    <>
      {canWriteIn(profile.role, "reception") ? (
        <CheckInPanel />
      ) : (
        <>
          <PageTitle title={t.title} text={t.viewOnlyText} />
          <Panel title={t.viewOnlyTitle}>
            <p className="text-fg-muted">{t.subtitle}</p>
          </Panel>
        </>
      )}
      <Suspense fallback={<Skeleton className="mt-6 h-64" />}>
        <TodayCheckIns />
      </Suspense>
    </>
  );
}
