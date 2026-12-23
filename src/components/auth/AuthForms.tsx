"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useActionState, useState, type ComponentProps } from "react";
import { login, requestPasswordReset, updatePassword, type FormState } from "@/lib/auth/actions";
import { Button } from "@/components/ui/Button";

const initial: FormState = {};
const inputClass =
  "h-11 w-full rounded-control border border-border bg-surface px-3 text-sm text-fg placeholder:text-fg-muted/70 " +
  "focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-ring";

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}

function PasswordInput({ id, name, autoComplete, minLength }: { id: string; name: string; autoComplete: string; minLength?: number }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        required
        minLength={minLength}
        maxLength={200}
        className={inputClass + " pr-11"}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-1 top-1 grid size-9 place-items-center rounded-control text-fg-muted hover:text-fg"
      >
        {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

function Message({ state }: { state: FormState }) {
  if (state.error)
    return (
      <p role="alert" className="flex items-start gap-2 rounded-control bg-danger-soft p-3 text-sm text-danger">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
      </p>
    );
  if (state.success)
    return (
      <p role="status" className="flex items-start gap-2 rounded-control bg-success-soft p-3 text-sm text-success">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.success}
      </p>
    );
  return null;
}

function Submit({ pending, children, ...rest }: { pending: boolean } & ComponentProps<typeof Button>) {
  return (
    <Button type="submit" variant="accent" size="lg" className="w-full" disabled={pending} {...rest}>
      {pending && <Loader2 className="size-5 animate-spin" aria-hidden />}
      {children}
    </Button>
  );
}

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action, pending] = useActionState(login, initial);
  return (
    <form action={action} className="space-y-4" noValidate={false}>
      {notice && !state.error && (
        <p role="alert" className="rounded-control bg-warning-soft p-3 text-sm text-warning">
          {notice}
        </p>
      )}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="E-mail" id="email">
        <input id="email" name="email" type="email" autoComplete="username" required maxLength={254} defaultValue={state.email} className={inputClass} placeholder="you@example.com" />
      </Field>
      <Field label="Password" id="password">
        <PasswordInput id="password" name="password" autoComplete="current-password" />
      </Field>
      <Message state={state} />
      <Submit pending={pending}>{pending ? "Signing in…" : "Log in"}</Submit>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="font-medium text-accent-text hover:underline">
          Forgot password?
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  return (
    <form action={action} className="space-y-4">
      <Field label="E-mail" id="email">
        <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} className={inputClass} placeholder="you@example.com" />
      </Field>
      <Message state={state} />
      <Submit pending={pending}>{pending ? "Sending…" : "Send reset link"}</Submit>
      <p className="text-center text-sm">
        <Link href="/login" className="font-medium text-accent-text hover:underline">
          Back to log in
        </Link>
      </p>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(updatePassword, initial);
  return (
    <form action={action} className="space-y-4">
      <Field label="New password" id="password">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} />
      </Field>
      <Field label="Repeat new password" id="confirm">
        <PasswordInput id="confirm" name="confirm" autoComplete="new-password" minLength={10} />
      </Field>
      <Message state={state} />
      <Submit pending={pending}>{pending ? "Saving…" : "Save password"}</Submit>
    </form>
  );
}
