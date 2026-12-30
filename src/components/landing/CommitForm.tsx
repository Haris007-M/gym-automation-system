"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { landing } from "@/config/site-data";
import type { Coach, Discipline } from "@/config/website";
import { sendEnquiry, type EnquiryState } from "@/lib/enquiry/actions";
import { ENQUIRE_EVENT, type EnquiryChoice } from "./Enquire";

const t = landing.form;

/** "Claim your pass". Sends the enquiry to the front desk's list "Walk-ins & trials". */
type Props = { memberships: string[]; disciplines: Pick<Discipline, "name" | "color">[]; coaches: Pick<Coach, "name" | "role">[]; claim: string; sent: string; privacy: string };

export function CommitForm({ memberships, disciplines, coaches, claim, sent, privacy }: Props) {
  const [state, action, pending] = useActionState<EnquiryState, FormData>(sendEnquiry, {});
  const [train, setTrain] = useState<string[]>([]);
  const [membership, setMembership] = useState("");
  const [coach, setCoach] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const onEnquire = (e: Event) => {
      const c = (e as CustomEvent<EnquiryChoice>).detail;
      if (c.train) setTrain((v) => (v.includes(c.train!) ? v : [...v, c.train!]));
      if (c.membership) setMembership(c.membership);
      if (c.coach) setCoach(c.coach);
    };
    window.addEventListener(ENQUIRE_EVENT, onEnquire);
    return () => window.removeEventListener(ENQUIRE_EVENT, onEnquire);
  }, []);

  useEffect(() => {
    if (state.ok) done.current?.focus();
    else if (state.field) form.current?.querySelector<HTMLInputElement>(`[name="${state.field}"]`)?.focus();
  }, [state]);

  if (state.ok) {
    return (
      <p ref={done} tabIndex={-1} role="status" className="lp-sent">
        {sent}
      </p>
    );
  }

  const invalid = (field: EnquiryState["field"]) => ({
    "aria-invalid": state.field === field,
    "aria-describedby": state.field === field ? "enquiry-error" : undefined,
  });

  return (
    <form
      ref={form}
      action={action}
      onSubmit={(e) => {
        e.preventDefault(); // keeps what was typed when something has to be corrected
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="lp-form"
    >
      <label className="lp-field">
        <span>{t.name}</span>
        <input name="fullName" autoComplete="name" required minLength={2} maxLength={120} {...invalid("fullName")} />
      </label>
      <label className="lp-field">
        <span>{t.email} <small>{t.optional}</small></span>
        <input name="email" type="email" autoComplete="email" maxLength={254} {...invalid("email")} />
      </label>
      <label className="lp-field">
        <span>{t.phone}</span>
        <input name="phone" type="tel" autoComplete="tel" required minLength={7} maxLength={30} {...invalid("phone")} />
      </label>
      <label className="lp-field">
        <span>{t.coach} <small>{t.optional}</small></span>
        <select name="coach" value={coach} onChange={(e) => setCoach(e.target.value)}>
          <option value="">{t.noPreference}</option>
          {coaches.map((c, i) => (
            <option key={i} value={c.name}>{c.role}</option>
          ))}
        </select>
      </label>

      <fieldset className="sm:col-span-2">
        <legend>{t.train} <small>{t.pickAny}</small></legend>
        <div className="lp-chips">
          {disciplines.map((d, i) => (
            <label key={i} className="lp-chip" style={{ "--plate": `var(--plate-${d.color})` } as React.CSSProperties}>
              <input type="checkbox" name="train" value={d.name} checked={train.includes(d.name)} onChange={(e) => setTrain((v) => (e.target.checked ? [...v, d.name] : v.filter((x) => x !== d.name)))} />
              {d.name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="sm:col-span-2">
        <legend>{t.membership}</legend>
        <div className="lp-chips">
          {[...memberships, ""].map((m) => (
            <label key={m || "none"} className="lp-chip">
              <input type="radio" name="membership" value={m} checked={membership === m} onChange={() => setMembership(m)} />
              {m || t.notSure}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="lp-field sm:col-span-2">
        <span>{t.message} <small>{t.optional}</small></span>
        <textarea name="message" rows={2} maxLength={400} placeholder={t.messageHint} />
      </label>

      <div className="hidden" aria-hidden>
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <p id="enquiry-error" role="alert" className="lp-error sm:col-span-2">{state.error}</p>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:col-span-2">
        <button type="submit" disabled={pending} className="lp-pill lp-pill-light lp-pill-lg">
          {pending ? t.sending : claim}
        </button>
        <p className="text-xs opacity-60">{privacy}</p>
      </div>
    </form>
  );
}
