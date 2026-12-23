"use client";

import { Loader2, UserPlus } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { addVisitor, setVisitorStatus } from "@/lib/desk/actions";
import type { FormState } from "@/lib/desk/types";
import { deskText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { Field, inputClass, textareaClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";

const t = deskText.visitors;

export function VisitorForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addVisitor, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) form.current?.reset();
  }, [state]);
  return (
    <form ref={form} action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" htmlFor="v-name">
        <input id="v-name" name="fullName" required minLength={2} maxLength={120} autoComplete="off" className={inputClass} />
      </Field>
      <Field label="Phone" htmlFor="v-phone">
        <input id="v-phone" name="phone" type="tel" required maxLength={30} autoComplete="off" className={inputClass} />
      </Field>
      <Field label="E-mail (optional)" htmlFor="v-email">
        <input id="v-email" name="email" type="email" maxLength={254} autoComplete="off" className={inputClass} />
      </Field>
      <Field label="Type of visit" htmlFor="v-kind">
        <select id="v-kind" name="kind" defaultValue="walk_in" className={inputClass}>
          {Object.entries(t.kinds).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </Field>
      <Field label="Booked for (optional)" htmlFor="v-when">
        <input id="v-when" name="scheduledAt" type="datetime-local" className={inputClass} />
      </Field>
      <Field label="How did they hear about us? (optional)" htmlFor="v-source">
        <input id="v-source" name="source" maxLength={80} className={inputClass} />
      </Field>
      <Field label="Goals / notes (optional)" htmlFor="v-goals" className="sm:col-span-2">
        <textarea id="v-goals" name="goals" maxLength={1000} rows={2} className={textareaClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />} {t.save}
        </Button>
        <FormMessage error={state.error} ok={state.ok} />
      </div>
    </form>
  );
}

/** Changing the dropdown saves at once. */
export function VisitorStatus({ visitorId, status }: { visitorId: string; status: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(setVisitorStatus, {});
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={action} className="flex items-center gap-2">
      <input type="hidden" name="visitorId" value={visitorId} />
      <select
        name="status"
        defaultValue={status}
        aria-label="Status"
        disabled={pending}
        onChange={() => form.current?.requestSubmit()}
        className="h-9 rounded-control border border-border bg-surface px-2 text-sm"
      >
        {Object.entries(t.statuses).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      {pending && <Loader2 className="size-4 animate-spin text-fg-muted" aria-hidden />}
      <FormMessage error={state.error} />
    </form>
  );
}
