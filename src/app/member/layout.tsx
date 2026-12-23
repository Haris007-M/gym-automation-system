import { requireArea } from "@/lib/auth/session";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("member");
  return (
    <DashboardShell area="member" session={session}>
      {children}
    </DashboardShell>
  );
}
