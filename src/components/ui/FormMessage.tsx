import { AlertCircle, CheckCircle2 } from "lucide-react";

/** Error / success line shown under a form (announced to screen readers). */
export function FormMessage({ error, ok, className = "" }: { error?: string; ok?: string; className?: string }) {
  if (error)
    return (
      <p role="alert" className={`flex items-start gap-2 text-sm text-danger ${className}`}>
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
      </p>
    );
  if (ok)
    return (
      <p role="status" className={`flex items-start gap-2 text-sm text-success ${className}`}>
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> {ok}
      </p>
    );
  return null;
}
