"use client";

import { Check, Copy, KeyRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Credentials } from "@/lib/users/actions";
import { roleLabels, usersText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";

/** Shows a temporary password exactly once. Closing it removes it from the page for good. */
export function CredentialsDialog({ credentials, title, onClose }: { credentials: Credentials; title: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`E-mail: ${credentials.email}\nTemporary password: ${credentials.tempPassword}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the password is visible, it can be copied by hand */
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/60" aria-hidden />
      <div className="relative w-full max-w-md rounded-card border border-border bg-surface p-6 shadow-pop">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid size-9 place-items-center rounded-control hover:bg-surface-2">
          <X className="size-5" aria-hidden />
        </button>
        <span className="grid size-11 place-items-center rounded-full bg-success-soft text-success">
          <KeyRound className="size-5" aria-hidden />
        </span>
        <h2 className="mt-3 display text-2xl">{title}</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div>
            <dt className="text-fg-muted">Name · role</dt>
            <dd className="font-medium">
              {credentials.name} · {roleLabels[credentials.role]}
            </dd>
          </div>
          <div>
            <dt className="text-fg-muted">E-mail (login)</dt>
            <dd className="break-all font-medium">{credentials.email}</dd>
          </div>
          <div>
            <dt className="text-fg-muted">Temporary password</dt>
            <dd className="mt-1 select-all rounded-control bg-surface-2 px-3 py-2 text-center font-mono text-lg font-bold tracking-wider">
              {credentials.tempPassword}
            </dd>
          </div>
        </dl>
        <p className="mt-4 rounded-control bg-warning-soft p-3 text-sm text-warning">{usersText.credentialsWarning}</p>
        <div className="mt-5 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={copy}>
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button variant="primary" className="flex-1" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
