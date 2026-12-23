"use client";

import { Loader2, Save } from "lucide-react";
import { useActionState } from "react";
import { saveGymSettings } from "@/lib/settings/actions";
import type { FormState } from "@/lib/desk/types";
import { receptionFeatures, settingsText, timeZones } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";

type Settings = { name: string; phone: string | null; email: string | null; address: string | null; timezone: string; renewal_reminder_days: number; receptionist_access: string[] | null };
const t = settingsText;

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveGymSettings, {});
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label={t.name} htmlFor="s-name" className="sm:col-span-2">
        <input id="s-name" name="name" required minLength={2} maxLength={120} defaultValue={settings.name} className={inputClass} />
      </Field>
      <Field label={t.phone} htmlFor="s-phone">
        <input id="s-phone" name="phone" type="tel" maxLength={30} defaultValue={settings.phone ?? ""} className={inputClass} />
      </Field>
      <Field label={t.email} htmlFor="s-email">
        <input id="s-email" name="email" type="email" maxLength={254} defaultValue={settings.email ?? ""} className={inputClass} />
      </Field>
      <Field label={t.address} htmlFor="s-address" className="sm:col-span-2">
        <input id="s-address" name="address" maxLength={300} defaultValue={settings.address ?? ""} className={inputClass} />
      </Field>
      <Field label={t.timezone} htmlFor="s-tz" hint={t.timezoneHint}>
        <select id="s-tz" name="timezone" defaultValue={settings.timezone} className={inputClass}>
          {(timeZones.includes(settings.timezone as never) ? timeZones : [settings.timezone, ...timeZones]).map((z) => <option key={z} value={z}>{z}</option>)}
        </select>
      </Field>
      <Field label={t.reminder} htmlFor="s-rem">
        <input id="s-rem" name="reminderDays" type="number" min={0} max={60} step="1" defaultValue={settings.renewal_reminder_days} className={inputClass} />
      </Field>
      {settings.receptionist_access === null ? (
        <p className="rounded-control border border-warning/40 bg-warning-soft p-4 text-sm sm:col-span-2">{t.needsMigration}</p>
      ) : (
        <fieldset className="rounded-control border border-border bg-surface-2/60 p-4 sm:col-span-2">
          <legend className="px-2 text-sm font-semibold">{t.accessTitle}</legend>
          <p className="mb-3 text-sm text-fg-muted">{t.accessHint}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {receptionFeatures.map((f) => (
              <label key={f.key} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
                <input type="checkbox" name="access" value={f.key} defaultChecked={settings.receptionist_access?.includes(f.key) ?? false} className="mt-1 size-5 shrink-0 accent-[var(--accent)]" />
                <span>
                  <span className="block text-sm font-semibold">{f.label}</span>
                  <span className="mt-0.5 block text-xs text-fg-muted">{f.hint}</span>
                </span>
              </label>
            ))}
          </div>
          <input type="hidden" name="hasSwitch" value="1" />
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {t.save}
        </Button>
        <FormMessage error={state.error} ok={state.ok} />
      </div>
    </form>
  );
}
