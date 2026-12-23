import { cn } from "@/lib/utils";

/** Shared look of every form input / select / textarea. */
export const inputClass =
  "h-11 w-full rounded-control border border-border bg-surface px-3 text-sm placeholder:text-fg-muted/70 focus-visible:border-accent disabled:opacity-60";
export const textareaClass = cn(inputClass, "h-auto min-h-20 py-2");

export function Field({ label, htmlFor, hint, className, children }: { label: string; htmlFor: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-fg-muted">{hint}</p>}
    </div>
  );
}
