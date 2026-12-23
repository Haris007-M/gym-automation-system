"use client";

import { AlertCircle, KeyRound, Loader2, UserRoundPlus } from "lucide-react";
import { useActionState, useState } from "react";
import { createMemberLogin, resetMemberPassword } from "@/lib/members/actions";
import type { LoginState } from "@/lib/members/types";
import { membersText, usersText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { inputClass } from "@/components/ui/fields";
import { CredentialsDialog } from "@/components/users/CredentialsDialog";

/** Member-portal login: create one (temporary password shown once) or issue a new temporary password. */
export function LoginPanel({ memberId, email, hasLogin, mustChange }: { memberId: string; email: string | null; hasLogin: boolean; mustChange: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(hasLogin ? resetMemberPassword : createMemberLogin, {});
  const [closed, setClosed] = useState<LoginState | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={hasLogin ? "success" : "neutral"}>{hasLogin ? "Has a login" : "No login yet"}</Badge>
        {hasLogin && mustChange && <Badge tone="warning">{usersText.mustChangeBadge}</Badge>}
      </div>

      {hasLogin ? (
        <form
          action={action}
          onSubmit={(e) => {
            if (!window.confirm(usersText.resetConfirm)) e.preventDefault();
          }}
        >
          <input type="hidden" name="memberId" value={memberId} />
          <Button type="submit" variant="outline" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <KeyRound className="size-4" aria-hidden />}
            {usersText.resetButton}
          </Button>
        </form>
      ) : (
        <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <input type="hidden" name="memberId" value={memberId} />
          <label className="flex-1 space-y-1 text-sm font-medium">
            E-mail (used to log in)
            <input name="email" type="email" required maxLength={254} defaultValue={email ?? ""} autoComplete="off" className={inputClass} />
          </label>
          <Button type="submit" variant="accent" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserRoundPlus className="size-4" aria-hidden />}
            Create login
          </Button>
        </form>
      )}
      {!hasLogin && <p className="text-xs text-fg-muted">{membersText.loginHint}</p>}

      {state.error && (
        <p role="alert" className="flex items-start gap-2 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
        </p>
      )}
      {state.credentials && closed !== state && (
        <CredentialsDialog
          credentials={state.credentials}
          title={hasLogin ? usersText.resetCredentialsTitle : membersText.loginCreatedTitle}
          onClose={() => setClosed(state)}
        />
      )}
    </div>
  );
}
