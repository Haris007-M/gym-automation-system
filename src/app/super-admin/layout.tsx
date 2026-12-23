import { requireArea } from "@/lib/auth/session";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireArea("super-admin");
  return (
    <DashboardShell area="super-admin" session={session}>
      {children}
    </DashboardShell>
  );
}
