import { LogOut } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import { getGym } from "@/lib/gym";
import { getReceptionAccess } from "@/lib/auth/manager";
import type { Session } from "@/lib/auth/session";
import { getMyMember } from "@/lib/data/member";
import { fileUrl } from "@/lib/members/files";
import { Eye } from "lucide-react";
import { dashboardAreas, readOnlyText, roleLabels } from "@/config/site-data";
import type { AreaKey, Role } from "@/lib/auth/roles";

/** The areas where a role can make changes; any other area it opens is look-only. */
const AREA_OWN: Record<Role, AreaKey[]> = { super_admin: ["super-admin"], gym_owner: ["owner"], receptionist: ["reception"], member: ["member"] };
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { DashboardNav, MobileNav } from "@/components/dashboard/DashboardNav";

function UserBox({ session, photo }: { session: Session; photo: string | null }) {
  const { full_name, email, role } = session.profile;
  const initials = (full_name || email || "?").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="space-y-3 border-t border-border/60 p-4">
      <div className="flex items-center gap-3">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- private file behind a login check, must not go through the image cache
          <img src={photo} alt="" className="size-10 shrink-0 rounded-full bg-accent-soft object-cover" />
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft font-display font-bold text-accent-text">{initials}</span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{full_name || "Unnamed user"}</p>
          <p className="truncate text-xs text-fg-muted">{roleLabels[role]}</p>
        </div>
      </div>
      <form action={logout}>
        <button
          type="submit"
          className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl border border-border/70 text-sm font-medium hover:bg-white/40 dark:hover:bg-white/10"
        >
          <LogOut className="size-4" aria-hidden /> Log out
        </button>
      </form>
    </div>
  );
}

/**
 * Frame around every logged-in page. Navigation floats as liquid glass over a soft orange glow:
 * sidebar + top bar on desktop, top bar + bottom tab bar + slide-over menu on phones.
 */
export async function DashboardShell({ area, session, children }: { area: AreaKey; session: Session; children: React.ReactNode }) {
  const gym = await getGym();
  const access = session.profile.role === "receptionist" ? await getReceptionAccess() : []; // owner-level pages given to the receptionist
  const me = session.profile.role === "member" ? await getMyMember() : null; // only members have a photo; everyone else keeps the initials
  const userBox = <UserBox session={session} photo={me?.photo_path ? fileUrl(me.id, "photo", me.updated_at) : null} />;
  const viewOnly = !AREA_OWN[session.profile.role].includes(area); // "switch view" is look-only
  return (
    <div className="app-backdrop min-h-dvh lg:flex lg:gap-3 lg:p-3 print:block print:bg-none print:p-0">
      <aside className="glass sticky top-3 hidden h-[calc(100dvh-1.5rem)] w-64 shrink-0 flex-col rounded-3xl lg:flex print:!hidden">
        <div className="flex h-header items-center px-5">
          <Logo name={gym.name} />
        </div>
        <div className="flex-1 overflow-y-auto">
          <DashboardNav area={area} role={session.profile.role} access={access} />
        </div>
        {userBox}
      </aside>

      <div className="min-w-0 flex-1 px-3 sm:px-5 lg:px-0 print:p-0">
        <header className="glass sticky top-3 z-30 mt-3 flex h-14 items-center justify-between gap-2 rounded-2xl px-4 lg:mt-0 print:hidden">
          <div className="lg:hidden">
            <Logo name={gym.name} />
          </div>
          <p className="hidden display text-xl lg:block">{roleLabels[session.profile.role]} dashboard</p>
          <ThemeToggle />
        </header>
        <main className="mx-auto w-full max-w-[84rem] pb-28 pt-5 sm:pt-6 lg:px-1 lg:pb-8 lg:pt-7 print:max-w-none print:p-0">
          {viewOnly && (
            <p role="status" className="mb-5 flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning-soft p-4 text-sm text-warning print:hidden">
              <Eye className="mt-0.5 size-5 shrink-0" aria-hidden />
              <span>
                <strong className="font-semibold">{readOnlyText.bannerTitle(dashboardAreas[area].title)}</strong> {readOnlyText.bannerText}
              </span>
            </p>
          )}
          {children}
        </main>
      </div>

      <MobileNav area={area} role={session.profile.role} footer={userBox} gymName={gym.name} access={access} />
    </div>
  );
}
