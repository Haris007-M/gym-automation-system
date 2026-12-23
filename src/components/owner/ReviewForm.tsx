"use client";

import { Check, Loader2, X } from "lucide-react";
import { useActionState } from "react";
import { reviewRequest } from "@/lib/owner/actions";
import type { FormState } from "@/lib/desk/types";
import { ownerText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";

const t = ownerText.requests;

export function ReviewForm({ requestId }: { requestId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(reviewRequest, {});
  return (
    <form action={action} className="mt-3 space-y-3">
      <input type="hidden" name="requestId" value={requestId} />
      <input name="note" maxLength={1000} placeholder={t.note} aria-label={t.note} className={inputClass} />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" name="decision" value="approved" variant="accent" size="sm" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} {t.approve}
        </Button>
        <Button type="submit" name="decision" value="rejected" variant="outline" size="sm" disabled={pending}>
          <X className="size-4" aria-hidden /> {t.reject}
        </Button>
        <FormMessage error={state.error} ok={state.ok} />
      </div>
    </form>
  );
}
