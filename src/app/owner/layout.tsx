import { requireArea } from "@/lib/auth/session";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("owner");
  return (
    <DashboardShell area="owner" session={session}>
      {children}
    </DashboardShell>
  );
}
