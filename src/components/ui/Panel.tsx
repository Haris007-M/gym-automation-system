import { cn } from "@/lib/utils";

/** The standard white/charcoal card used on dashboard pages. */
export function Panel({ title, text, className, children, action }: { title?: string; text?: string; className?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className={cn("rounded-card border border-border bg-surface p-5 shadow-card sm:p-6", className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="display text-xl">{title}</h2>}
            {text && <p className="mt-0.5 text-sm text-fg-muted">{text}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-card border border-dashed border-border bg-surface p-6 text-center text-fg-muted">{children}</p>;
}
