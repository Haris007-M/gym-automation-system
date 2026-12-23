"use client";

import { KeyRound, Loader2, UserCheck, UserX } from "lucide-react";
import { useActionState, useState } from "react";
import { resetUserPassword, setUserStatus, type UserFormState } from "@/lib/users/actions";
import { usersText } from "@/config/site-data";
import { CredentialsDialog } from "@/components/users/CredentialsDialog";

const btn =
  "inline-flex h-9 items-center gap-1.5 rounded-control border border-border bg-surface px-3 text-xs font-semibold hover:bg-surface-2 disabled:opacity-50";

/** Per-account buttons: new temporary password, suspend / re-activate. Each asks for confirmation. */
export function RowActions({ userId, status }: { userId: string; status: "active" | "suspended" }) {
  const [state, resetAction, pending] = useActionState<UserFormState, FormData>(resetUserPassword, {});
  const [dismissed, setDismissed] = useState<UserFormState | null>(null);
  const suspending = status === "active";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        action={resetAction}
        onSubmit={(e) => {
          if (!window.confirm(usersText.resetConfirm)) e.preventDefault();
        }}
      >
        <input type="hidden" name="userId" value={userId} />
        <button type="submit" className={btn} disabled={pending}>
          {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <KeyRound className="size-3.5" aria-hidden />}
          {usersText.resetButton}
        </button>
      </form>

      <form
        action={setUserStatus}
        onSubmit={(e) => {
          if (suspending && !window.confirm(usersText.suspendConfirm)) e.preventDefault();
        }}
      >
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="status" value={suspending ? "suspended" : "active"} />
        <button type="submit" className={btn}>
          {suspending ? <UserX className="size-3.5" aria-hidden /> : <UserCheck className="size-3.5" aria-hidden />}
          {suspending ? usersText.suspendButton : usersText.activateButton}
        </button>
      </form>

      {state.error && <p role="alert" className="w-full text-xs text-danger">{state.error}</p>}
      {state.credentials && dismissed !== state && (
        <CredentialsDialog credentials={state.credentials} title={usersText.resetCredentialsTitle} onClose={() => setDismissed(state)} />
      )}
    </div>
  );
}
