"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { dashboardAreas, type NavItem } from "@/config/site-data";
import { AREA_ACCESS, type AreaKey, type Role } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/Logo";

function navFor(area: AreaKey, access: readonly string[]): NavItem[] {
  return dashboardAreas[area].nav.filter((i) => !i.feature || access.includes(i.feature));
}

function NavLinks({ area, role, access, onNavigate }: { area: AreaKey; role: Role; access: readonly string[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items: NavItem[] = navFor(area, access);
  // roles that can open several areas (owner, super admin) get a quick switcher
  const otherAreas = (Object.keys(AREA_ACCESS) as AreaKey[]).filter((a) => a !== area && AREA_ACCESS[a].includes(role));

  return (
    <nav aria-label="Dashboard" className="space-y-6 p-3">
      <ul className="space-y-1">
        {items.map(({ label, href, icon: Icon, soon }) => {
          const active = pathname === href;
          const base = "flex h-11 items-center gap-3 rounded-2xl px-3 text-sm font-medium transition-colors";
          if (soon)
            return (
              <li key={href}>
                <span aria-disabled="true" className={cn(base, "cursor-not-allowed text-fg-muted/70")}>
                  <Icon className="size-5 shrink-0" aria-hidden />
                  <span className="flex-1">{label}</span>
                  <span className="rounded-full bg-surface-2/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Soon</span>
                </span>
              </li>
            );
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(base, active ? "glass-active" : "text-fg hover:bg-white/40 dark:hover:bg-white/10")}
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>

      {otherAreas.length > 0 && (
        <div>
          <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-fg-muted">
            Switch view · read-only
          </p>
          <ul className="space-y-1">
            {otherAreas.map((a) => (
              <li key={a}>
                <Link
                  href={`/${a}`}
                  onClick={onNavigate}
                  className="flex h-10 items-center rounded-2xl px-3 text-sm text-fg-muted hover:bg-white/40 hover:text-fg dark:hover:bg-white/10"
                >
                  {dashboardAreas[a].title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </nav>
  );
}

export function DashboardNav({ area, role, access = [] }: { area: AreaKey; role: Role; access?: readonly string[] }) {
  return <NavLinks area={area} role={role} access={access} />;
}

/**
 * Phones: a floating glass tab bar at the bottom (pages that are ready + "Menu"),
 * and a glass slide-over with the full menu and the user box.
 */
export function MobileNav({ area, role, footer, gymName, access = [] }: { area: AreaKey; role: Role; footer: React.ReactNode; gymName?: string; access?: readonly string[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const ready = navFor(area, access).filter((i) => !i.soon).slice(0, 4);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  // five equal columns that shrink with the screen (320 px phones included); labels never wrap or overflow
  const tab = "flex min-w-0 flex-col items-center gap-0.5 rounded-2xl px-0.5 py-2 text-[10px] font-medium leading-tight transition-colors min-[380px]:text-[11px]";

  return (
    <>
      <nav
        aria-label="Quick navigation"
        className="glass fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 mx-auto grid max-w-md grid-cols-5 gap-0.5 rounded-3xl p-1 sm:bottom-3 sm:p-1.5 lg:hidden print:hidden"
      >
        {ready.map(({ label, short, href, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link key={href} href={href} aria-label={label} aria-current={active ? "page" : undefined} className={cn(tab, active ? "glass-active" : "text-fg-muted")}>
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="max-w-full truncate">{short ?? label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={cn(tab, "text-fg-muted")}>
          <Menu className="size-5 shrink-0" aria-hidden />
          Menu
        </button>
      </nav>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/45 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="glass absolute inset-y-3 left-3 flex w-72 max-w-[85vw] flex-col rounded-3xl">
            <div className="flex h-header items-center justify-between px-4">
              <Logo name={gymName} />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="grid size-10 place-items-center rounded-2xl hover:bg-white/40 dark:hover:bg-white/10">
                <X className="size-6" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavLinks area={area} role={role} access={access} onNavigate={() => setOpen(false)} />
            </div>
            {footer}
          </div>
        </div>
      )}
    </>
  );
}
