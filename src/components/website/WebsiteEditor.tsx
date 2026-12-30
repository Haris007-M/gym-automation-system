"use client";

import Link from "next/link";
import { ExternalLink, Loader2, RotateCcw, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { websiteText as t } from "@/config/site-data";
import { websiteDefaults, websiteSections, type SiteContent } from "@/config/website";
import type { FormState } from "@/lib/desk/types";
import { saveWebsite } from "@/lib/website/actions";
import { Button, buttonClass } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";
import { Fields } from "./Fields";

/** One folding panel per part of the website. Everything is kept here until "Save and publish". */
export function WebsiteEditor({ gymName, saved }: { gymName: string; saved: SiteContent }) {
  const [name, setName] = useState(gymName);
  const [content, setContent] = useState(saved);
  const [dirty, setDirty] = useState(false);
  const [state, setState] = useState<FormState>({});
  const [pending, setPending] = useState(false); // no React transition here: it would replay the page-change animation

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (key: keyof SiteContent, value: unknown) => {
    setContent((c) => ({ ...c, [key]: value }));
    setDirty(true);
    setState({});
  };

  async function save() {
    setPending(true);
    setState({});
    let result: FormState;
    try {
      result = await saveWebsite({ name, content });
    } catch {
      result = { error: t.failed };
    }
    setState(result);
    if (result.ok) setDirty(false);
    setPending(false);
  }

  return (
    <div className="max-w-3xl space-y-3 pb-4">
      <div className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
        <Field label={t.name} htmlFor="w-name" hint={t.nameHint}>
          <input id="w-name" value={name} maxLength={120} disabled={pending} onChange={(e) => { setName(e.target.value); setDirty(true); setState({}); }} className={inputClass} />
        </Field>
        <p className="mt-3 text-sm text-fg-muted">
          <Link href="/super-admin/settings" className="underline underline-offset-2">{t.contactHint}</Link>
        </p>
      </div>

      {websiteSections.map((s) => (
        <details key={s.key} className="rounded-card border border-border bg-surface shadow-card">
          <summary className="display cursor-pointer px-5 py-4 text-lg sm:px-6">{s.title}</summary>
          <fieldset disabled={pending} className="border-t border-border p-5 sm:p-6">
            {s.hint && <p className="mb-4 text-sm text-fg-muted">{s.hint}</p>}
            <Fields id={`w-${s.key}`} fields={s.fields} value={content[s.key] as Record<string, unknown>} colors={content.colors} onChange={(v) => change(s.key, v)} />
            <Button variant="ghost" size="sm" className="mt-5" onClick={() => window.confirm(t.resetConfirm) && change(s.key, websiteDefaults[s.key])}>
              <RotateCcw className="size-4" aria-hidden /> {t.reset}
            </Button>
          </fieldset>
        </details>
      ))}

      <div className="sticky bottom-20 z-10 flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-card lg:bottom-4">
        <Button variant="accent" onClick={save} disabled={pending || !dirty}>
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} {pending ? t.saving : t.save}
        </Button>
        <a href="/" target="_blank" className={buttonClass({ variant: "outline" })}>
          <ExternalLink className="size-4" aria-hidden /> {t.open}
        </a>
        {dirty && !state.error && !pending && <p className="text-sm text-fg-muted">{t.unsaved}</p>}
        <FormMessage error={state.error} ok={state.ok} />
      </div>
    </div>
  );
}
