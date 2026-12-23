"use client";

import { Loader2, Save } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { savePackage } from "@/lib/owner/actions";
import type { FormState } from "@/lib/desk/types";
import { ownerText } from "@/config/site-data";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, inputClass, textareaClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";

const t = ownerText.packages;
export type PackageRow = { id: string; name: string; description: string | null; duration_days: number; price: number; sort_order: number; is_active: boolean };

/** Add (no `pkg`) or edit one package. Editing is a link (?edit=id) so the form works without extra state. */
export function PackageForm({ pkg, base = "/owner" }: { pkg?: PackageRow; base?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePackage, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && !pkg) form.current?.reset();
  }, [state, pkg]);
  return (
    <form ref={form} action={action} className="grid gap-4 sm:grid-cols-2" key={pkg?.id ?? "new"}>
      <input type="hidden" name="id" value={pkg?.id ?? ""} />
      <Field label={t.name} htmlFor="p-name">
        <input id="p-name" name="name" required minLength={2} maxLength={80} defaultValue={pkg?.name} className={inputClass} />
      </Field>
      <Field label={t.price} htmlFor="p-price">
        <input id="p-price" name="price" type="number" required min={0} step="1" inputMode="numeric" defaultValue={pkg?.price} className={inputClass} />
      </Field>
      <Field label={t.duration} htmlFor="p-days">
        <input id="p-days" name="durationDays" type="number" required min={1} max={1830} step="1" inputMode="numeric" defaultValue={pkg?.duration_days ?? 30} className={inputClass} />
      </Field>
      <Field label={t.sort} htmlFor="p-sort">
        <input id="p-sort" name="sortOrder" type="number" min={0} max={1000} step="1" inputMode="numeric" defaultValue={pkg?.sort_order ?? 0} className={inputClass} />
      </Field>
      <Field label={t.description} htmlFor="p-desc" className="sm:col-span-2">
        <textarea id="p-desc" name="description" maxLength={500} rows={2} defaultValue={pkg?.description ?? ""} className={textareaClass} />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="isActive" defaultChecked={pkg ? pkg.is_active : true} className="size-4 accent-[var(--accent)]" /> {t.active}
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {t.save}
        </Button>
        {pkg && <ButtonLink href={`${base}/packages`} variant="outline">{t.cancel}</ButtonLink>}
        <FormMessage error={state.error} ok={state.ok} />
      </div>
    </form>
  );
}
