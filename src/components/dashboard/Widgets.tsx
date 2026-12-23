import type { LucideIcon } from "lucide-react";
import { Construction } from "lucide-react";
import { dashboardAreas } from "@/config/site-data";
import { cn } from "@/lib/utils";
import type { AreaKey } from "@/lib/auth/roles";

/** Page heading; `action` (e.g. a button) sits on the right on wide screens and under the text on phones. */
export function PageTitle({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-6">
      <div className="min-w-0">
        <h1 className="display text-2xl leading-tight sm:text-4xl">{title}</h1>
        {text && <p className="mt-1 max-w-2xl text-sm text-fg-muted sm:text-base">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, tone = "brand" }: { label: string; value: number | string | null; icon: LucideIcon; tone?: "brand" | "accent" | "success" | "warning" }) {
  const tones = {
    brand: "bg-brand-soft text-brand",
    accent: "bg-accent-soft text-accent-text",
    success: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
  };
  const long = String(value ?? "").length > 8; // dates, member IDs: a little smaller so they never overflow a narrow card
  return (
    // icon and number share one row, the label sits under them (same on every screen size)
    <div className="flex h-full flex-col justify-center gap-2 rounded-card border border-border bg-surface p-4 shadow-card sm:p-5">
      <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        <span className={cn("grid shrink-0 place-items-center rounded-full sm:size-12", long ? "size-8" : "size-10", tones[tone])}>
          <Icon className={cn("sm:size-6", long ? "size-4" : "size-5")} aria-hidden />
        </span>
        <p className={cn("display min-w-0 leading-none break-words", long ? "text-xl sm:text-3xl xl:text-4xl" : "text-3xl sm:text-4xl")}>{value ?? "—"}</p>
      </div>
      <p className="text-xs text-fg-muted sm:text-sm">{label}</p>
    </div>
  );
}

/** Lists the pages of this area that are planned but not built yet. */
export function ComingSoon({ area }: { area: AreaKey }) {
  const soon = dashboardAreas[area].nav.filter((i) => i.soon);
  if (soon.length === 0) return null;
  return (
    <section className="mt-8 rounded-card border border-dashed border-border bg-surface p-5">
      <h2 className="flex items-center gap-2 display text-xl">
        <Construction className="size-5 text-accent" aria-hidden /> Coming in the next steps
      </h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {soon.map(({ label, icon: Icon }) => (
          <li key={label} className="flex items-center gap-2 text-sm text-fg-muted">
            <Icon className="size-4 shrink-0" aria-hidden /> {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
