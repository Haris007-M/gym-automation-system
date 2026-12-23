import { requireArea } from "@/lib/auth/session";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function ReceptionLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("reception");
  return (
    <DashboardShell area="reception" session={session}>
      {children}
    </DashboardShell>
  );
}
