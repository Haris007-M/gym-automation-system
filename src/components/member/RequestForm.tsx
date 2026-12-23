"use client";

import { Loader2, Send } from "lucide-react";
import { useActionState } from "react";
import { requestChange } from "@/lib/member/actions";
import type { FormState } from "@/lib/desk/types";
import { memberPortalText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";

const t = memberPortalText.membership;

export function RequestForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestChange, {});
  return (
    <form action={action} className="space-y-3">
      <fieldset className="flex flex-wrap gap-4">
        <legend className="sr-only">{t.requestTitle}</legend>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="type" value="renewal" defaultChecked /> {t.renew}</label>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="type" value="cancellation" /> {t.cancel}</label>
      </fieldset>
      <input name="reason" maxLength={1000} placeholder={t.reason} aria-label={t.reason} className={inputClass} />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="accent" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} {t.send}
        </Button>
        <FormMessage error={state.error} ok={state.ok} />
      </div>
      <p className="text-xs text-fg-muted">{t.requestHint}</p>
    </form>
  );
}
