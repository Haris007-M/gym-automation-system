"use client";

import { AlertCircle, Banknote, CheckCircle2, Loader2 } from "lucide-react";
import { useActionState } from "react";
import { recordPayment } from "@/lib/members/actions";
import type { PaymentState } from "@/lib/members/types";
import { membersText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/fields";

/** Takes money for one open invoice. The amount defaults to what is still due; partial payments are allowed. */
export function PaymentForm({ invoiceId, memberId, due }: { invoiceId: string; memberId: string; due: number }) {
  const [state, action, pending] = useActionState<PaymentState, FormData>(recordPayment, {});
  return (
    <form action={action} className="mt-3 grid gap-3 rounded-control bg-surface-2 p-3 sm:grid-cols-[8rem_9rem_1fr_auto] sm:items-end">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <input type="hidden" name="memberId" value={memberId} />
      <label className="space-y-1 text-xs font-medium">
        Amount (PKR)
        <input name="amount" type="number" required min={1} max={due} step="1" inputMode="numeric" defaultValue={due} className={inputClass} />
      </label>
      <label className="space-y-1 text-xs font-medium">
        Method
        <select name="method" defaultValue="cash" className={inputClass}>
          {Object.entries(membersText.paymentMethods).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </label>
      <label className="space-y-1 text-xs font-medium">
        Reference (optional)
        <input name="reference" maxLength={120} autoComplete="off" className={inputClass} />
      </label>
      <Button type="submit" variant="accent" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Banknote className="size-4" aria-hidden />}
        Record payment
      </Button>
      {state.error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-danger sm:col-span-4">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="flex items-center gap-2 text-sm text-success sm:col-span-4">
          <CheckCircle2 className="size-4" aria-hidden /> {state.ok}
        </p>
      )}
    </form>
  );
}
