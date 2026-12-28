"use client";

import { Loader2, Save } from "lucide-react";
import { startTransition, useActionState } from "react";
import { updateMember } from "@/lib/members/care";
import type { FormState } from "@/lib/desk/types";
import { careText as t } from "@/config/site-data";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, inputClass, textareaClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";

export type EditableMember = {
  id: string;
  profile_id: string | null;
  full_name: string;
  phone: string;
  email: string | null;
  gender: string | null;
  date_of_birth: string | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  fitness_goals: string | null;
  notes: string | null;
};

export function MemberEditForm({ member: m, backHref, today }: { member: EditableMember; backHref: string; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateMember, {});
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault(); // keeps what was typed if the server says no
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="memberId" value={m.id} />
      <Field label="Full name" htmlFor="fullName">
        <input id="fullName" name="fullName" required minLength={2} maxLength={120} autoComplete="off" defaultValue={m.full_name} className={inputClass} />
      </Field>
      <Field label="Phone" htmlFor="phone">
        <input id="phone" name="phone" type="tel" required minLength={5} maxLength={30} autoComplete="off" defaultValue={m.phone} className={inputClass} />
      </Field>
      <Field label="E-mail (optional)" htmlFor="email" hint={m.profile_id ? t.emailHint : undefined}>
        <input id="email" name="email" type="email" maxLength={254} autoComplete="off" defaultValue={m.email ?? ""} className={inputClass} />
      </Field>
      <Field label="Gender (optional)" htmlFor="gender">
        <select id="gender" name="gender" defaultValue={m.gender ?? ""} className={inputClass}>
          <option value="">—</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
          <option value="other">Other</option>
        </select>
      </Field>
      <Field label="Date of birth (optional)" htmlFor="dateOfBirth">
        <input id="dateOfBirth" name="dateOfBirth" type="date" max={today} defaultValue={m.date_of_birth ?? ""} className={inputClass} />
      </Field>
      <Field label="Address (optional)" htmlFor="address">
        <input id="address" name="address" maxLength={500} autoComplete="off" defaultValue={m.address ?? ""} className={inputClass} />
      </Field>
      <Field label="Emergency contact name (optional)" htmlFor="emergencyName">
        <input id="emergencyName" name="emergencyName" maxLength={120} autoComplete="off" defaultValue={m.emergency_contact_name ?? ""} className={inputClass} />
      </Field>
      <Field label="Emergency contact phone (optional)" htmlFor="emergencyPhone">
        <input id="emergencyPhone" name="emergencyPhone" type="tel" maxLength={30} autoComplete="off" defaultValue={m.emergency_contact_phone ?? ""} className={inputClass} />
      </Field>
      <Field label="Fitness goals (optional)" htmlFor="goals" className="sm:col-span-2">
        <textarea id="goals" name="goals" maxLength={1000} rows={2} defaultValue={m.fitness_goals ?? ""} className={textareaClass} />
      </Field>
      <Field label="Notes for staff (optional)" htmlFor="notes" className="sm:col-span-2">
        <textarea id="notes" name="notes" maxLength={2000} rows={2} defaultValue={m.notes ?? ""} className={textareaClass} />
      </Field>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {t.save}
        </Button>
        <ButtonLink href={backHref} variant="outline">{t.cancel}</ButtonLink>
        <FormMessage error={state.error} />
      </div>
    </form>
  );
}
