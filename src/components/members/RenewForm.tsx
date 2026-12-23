"use client";

import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { useActionState, useMemo, useState } from "react";
import { renewMembership } from "@/lib/desk/actions";
import type { RenewState } from "@/lib/desk/types";
import { deskText, membersText } from "@/config/site-data";
import { formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";

type Pkg = { id: string; name: string; duration_days: number; price: number };
const t = deskText.renew;

/** Sells another package to an existing member: new invoice, optional payment now. */
export function RenewForm({ memberId, packages }: { memberId: string; packages: Pkg[] }) {
  const [state, action, pending] = useActionState<RenewState, FormData>(renewMembership, {});
  const [pkgId, setPkgId] = useState(packages[0]?.id ?? "");
  const [discount, setDiscount] = useState(0);
  const [payNow, setPayNow] = useState(true);
  const pkg = useMemo(() => packages.find((p) => p.id === pkgId), [packages, pkgId]);
  const total = Math.max(0, (pkg?.price ?? 0) - (Number.isFinite(discount) ? discount : 0));

  if (state.result) {
    const r = state.result;
    return (
      <p role="status" className="flex items-start gap-2 text-sm text-success">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <strong>{t.success}:</strong> {r.package}, invoice {r.invoice_no} ({formatMoney(Number(r.total))}) is {r.invoice_status === "paid" ? "paid and the membership is active" : "waiting for payment"}.
        </span>
      </p>
    );
  }
  if (packages.length === 0) return <p className="text-sm text-fg-muted">No packages are on sale. The owner can add one under “Packages & pricing”.</p>;

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="memberId" value={memberId} />
      <Field label="Package" htmlFor="r-pkg" className="sm:col-span-2">
        <select id="r-pkg" name="packageId" value={pkgId} onChange={(e) => setPkgId(e.target.value)} className={inputClass}>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>{p.name} · {p.duration_days} days · {formatMoney(p.price)}</option>
          ))}
        </select>
      </Field>
      <Field label="Discount (PKR)" htmlFor="r-disc">
        <input id="r-disc" name="discount" type="number" min={0} step="1" inputMode="numeric" value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value))} className={inputClass} />
      </Field>
      <div className="flex items-end pb-2 text-sm">Total to pay: <strong className="ml-2 text-lg">{formatMoney(total)}</strong></div>
      <fieldset className="flex flex-wrap gap-4 sm:col-span-2">
        <legend className="sr-only">Payment</legend>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="payNow" value="now" checked={payNow} onChange={() => setPayNow(true)} /> Paid now</label>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="payNow" value="later" checked={!payNow} onChange={() => setPayNow(false)} /> Pay later (invoice stays unpaid)</label>
      </fieldset>
      {payNow && (
        <>
          <Field label="Amount received (PKR)" htmlFor="r-amt">
            <input id="r-amt" name="payAmount" type="number" min={1} max={total || undefined} step="1" inputMode="numeric" defaultValue={total} key={total} required className={inputClass} />
          </Field>
          <Field label="Method" htmlFor="r-method">
            <select id="r-method" name="method" defaultValue="cash" className={inputClass}>
              {Object.entries(membersText.paymentMethods).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Reference (optional)" htmlFor="r-ref" className="sm:col-span-2">
            <input id="r-ref" name="reference" maxLength={120} autoComplete="off" className={inputClass} />
          </Field>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />} {t.button}
        </Button>
        <FormMessage error={state.error} />
      </div>
    </form>
  );
}
