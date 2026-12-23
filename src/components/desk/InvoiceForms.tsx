"use client";

import { Ban, FilePlus2, Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { createInvoice, voidInvoice } from "@/lib/desk/actions";
import type { FormState } from "@/lib/desk/types";
import { deskText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { Field, inputClass, textareaClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";

const t = deskText.invoices;

export function NewInvoiceForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createInvoice, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label={t.memberCode} htmlFor="inv-member">
        <input id="inv-member" name="memberCode" required maxLength={12} autoComplete="off" placeholder={t.memberCodePlaceholder} className={inputClass} />
      </Field>
      <Field label={t.amount} htmlFor="inv-amount">
        <input id="inv-amount" name="amount" type="number" required min={1} max={10000000} step="1" inputMode="numeric" className={inputClass} />
      </Field>
      <Field label={t.description} htmlFor="inv-desc" className="sm:col-span-2">
        <input id="inv-desc" name="description" required minLength={2} maxLength={300} className={inputClass} />
      </Field>
      <Field label={t.dueDate} htmlFor="inv-due">
        <input id="inv-due" name="dueDate" type="date" className={inputClass} />
      </Field>
      <Field label={t.notes} htmlFor="inv-notes">
        <textarea id="inv-notes" name="notes" maxLength={1000} rows={1} className={textareaClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FilePlus2 className="size-4" aria-hidden />} {t.create}
        </Button>
        <FormMessage error={state.error} ok={state.ok} />
      </div>
    </form>
  );
}

export function VoidInvoiceButton({ invoiceId }: { invoiceId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(voidInvoice, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(t.voidConfirm)) e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="invoiceId" value={invoiceId} />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Ban className="size-4" aria-hidden />} {t.voidButton}
      </Button>
      <FormMessage error={state.error} />
    </form>
  );
}
