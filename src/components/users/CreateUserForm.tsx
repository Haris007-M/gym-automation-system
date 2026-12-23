"use client";

import { AlertCircle, Loader2, UserPlus } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { createStaffUser, type UserFormState } from "@/lib/users/actions";
import { roleLabels, usersText } from "@/config/site-data";
import type { Role } from "@/lib/auth/roles";
import { Button } from "@/components/ui/Button";
import { CredentialsDialog } from "@/components/users/CredentialsDialog";

const inputClass =
  "h-11 w-full rounded-control border border-border bg-surface px-3 text-sm placeholder:text-fg-muted/70 focus-visible:border-brand";

export function CreateUserForm({ roles }: { roles: Role[] }) {
  const [state, action, pending] = useActionState<UserFormState, FormData>(createStaffUser, {});
  const [dismissed, setDismissed] = useState<UserFormState | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const showCredentials = state.credentials && dismissed !== state;

  return (
    <section className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
      <h2 className="flex items-center gap-2 display text-xl">
        <UserPlus className="size-5 text-accent" aria-hidden /> {usersText.createTitle}
      </h2>
      <form ref={formRef} action={action} className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="fullName" className="text-sm font-medium">Full name</label>
          <input id="fullName" name="fullName" required minLength={2} maxLength={120} autoComplete="off" className={inputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-medium">E-mail (used to log in)</label>
          <input id="email" name="email" type="email" required maxLength={254} autoComplete="off" className={inputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="phone" className="text-sm font-medium">Phone (optional)</label>
          <input id="phone" name="phone" type="tel" maxLength={30} autoComplete="off" className={inputClass} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="role" className="text-sm font-medium">Role</label>
          <select id="role" name="role" required defaultValue={roles[0]} className={inputClass}>
            {roles.map((r) => (
              <option key={r} value={r}>{roleLabels[r]}</option>
            ))}
          </select>
        </div>

        {state.error && (
          <p role="alert" className="flex items-start gap-2 rounded-control bg-danger-soft p-3 text-sm text-danger sm:col-span-2">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
          </p>
        )}
        <div className="sm:col-span-2">
          <Button type="submit" variant="accent" disabled={pending} className="w-full sm:w-auto">
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {usersText.createButton}
          </Button>
        </div>
      </form>

      {showCredentials && state.credentials && (
        <CredentialsDialog
          credentials={state.credentials}
          title={usersText.credentialsTitle}
          onClose={() => {
            setDismissed(state);
            formRef.current?.reset();
          }}
        />
      )}
    </section>
  );
}
