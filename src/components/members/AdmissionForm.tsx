"use client";

import Link from "next/link";
import { AlertCircle, BadgeCheck, CheckCircle2, Clock, Loader2, Printer, UserPlus } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { admitMember } from "@/lib/members/actions";
import type { AdmissionState } from "@/lib/members/types";
import { membersText } from "@/config/site-data";
import { formatMoney } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, inputClass, textareaClass } from "@/components/ui/fields";
import { CredentialsDialog } from "@/components/users/CredentialsDialog";

export type PackageOption = { id: string; name: string; duration_days: number; price: number; description: string | null };

export function AdmissionForm({ packages, base, isOwner }: { packages: PackageOption[]; base: string; isOwner: boolean }) {
  const [run, setRun] = useState(0); // changing the key gives a brand-new, empty form
  return <AdmissionFlow key={run} packages={packages} base={base} isOwner={isOwner} onAgain={() => setRun((n) => n + 1)} />;
}

function AdmissionFlow({ packages, base, isOwner, onAgain }: { packages: PackageOption[]; base: string; isOwner: boolean; onAgain: () => void }) {
  const [state, action, pending] = useActionState<AdmissionState, FormData>(admitMember, {});
  const [, startTransition] = useTransition();
  const [packageId, setPackageId] = useState(packages[0]?.id ?? "");
  const [discount, setDiscount] = useState("");
  const [payNow, setPayNow] = useState<"now" | "later">("now");
  const [payOverride, setPayOverride] = useState<string | null>(null);
  const [wantsLogin, setWantsLogin] = useState(false);
  const [dialogClosed, setDialogClosed] = useState(false);

  const pkg = packages.find((p) => p.id === packageId);
  const discountNumber = Math.max(0, Number(discount) || 0);
  const total = pkg ? Math.max(0, pkg.price - discountNumber) : 0;
  const payAmount = payOverride ?? String(total);
  const tooMuchDiscount = !isOwner && pkg ? discountNumber > pkg.price * 0.2 : false;

  if (state.result) {
    const r = state.result;
    const active = r.membership_status === "active";
    return (
      <section className="rounded-card border border-border bg-surface p-6 shadow-card">
        <span className={`grid size-12 place-items-center rounded-full ${active ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
          {active ? <CheckCircle2 className="size-6" aria-hidden /> : <Clock className="size-6" aria-hidden />}
        </span>
        <h2 className="mt-3 display text-3xl">{membersText.successTitle}</h2>
        <p className="mt-1 text-fg-muted">{active ? membersText.successActive : membersText.successPending}</p>

        <dl className="mt-5 grid gap-3 rounded-control bg-surface-2 p-4 text-sm sm:grid-cols-2">
          <Item label="Member" value={state.memberName ?? ""} />
          <Item label="Member ID" value={r.member_code} strong />
          <Item label="Package" value={r.package} />
          <Item label="Invoice" value={r.invoice_no} />
          <Item label="Invoice total" value={formatMoney(r.total)} />
          <Item label="Received now" value={formatMoney(r.paid)} />
          {r.total - r.paid > 0 && <Item label="Still due" value={formatMoney(r.total - r.paid)} />}
        </dl>

        {state.loginError && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-control bg-warning-soft p-3 text-sm text-warning">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.loginError} You can create the login later from the member page.
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href={`${base}/members/${r.member_id}/card`} variant="accent">
            <Printer className="size-4" aria-hidden /> {membersText.printCard}
          </ButtonLink>
          <ButtonLink href={`${base}/members/${r.member_id}`} variant="outline">
            {membersText.viewMember}
          </ButtonLink>
          <Button variant="outline" onClick={onAgain}>
            <UserPlus className="size-4" aria-hidden /> {membersText.newAdmission}
          </Button>
        </div>

        {state.credentials && !dialogClosed && (
          <CredentialsDialog credentials={state.credentials} title={membersText.loginCreatedTitle} onClose={() => setDialogClosed(true)} />
        )}
      </section>
    );
  }

  if (packages.length === 0) {
    return <p className="rounded-card border border-dashed border-border bg-surface p-6 text-center text-fg-muted">{membersText.noPackages}</p>;
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault(); // keeps what was typed if the server says no
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <Section title={membersText.sectionMember}>
        <Field label="Full name" htmlFor="fullName">
          <input id="fullName" name="fullName" required minLength={2} maxLength={120} autoComplete="off" className={inputClass} />
        </Field>
        <Field label="Phone" htmlFor="phone" hint="Used to find the member later. Must be unique.">
          <input id="phone" name="phone" type="tel" required minLength={5} maxLength={30} inputMode="tel" autoComplete="off" className={inputClass} />
        </Field>
        <Field label="E-mail (optional)" htmlFor="email">
          <input id="email" name="email" type="email" maxLength={254} autoComplete="off" className={inputClass} />
        </Field>
        <Field label="Gender (optional)" htmlFor="gender">
          <select id="gender" name="gender" defaultValue="" className={inputClass}>
            <option value="">—</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </Field>
        <Field label="Date of birth (optional)" htmlFor="dateOfBirth">
          <input id="dateOfBirth" name="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} className={inputClass} />
        </Field>
        <Field label="Address (optional)" htmlFor="address">
          <input id="address" name="address" maxLength={500} autoComplete="off" className={inputClass} />
        </Field>
        <Field label="Emergency contact name (optional)" htmlFor="emergencyName">
          <input id="emergencyName" name="emergencyName" maxLength={120} autoComplete="off" className={inputClass} />
        </Field>
        <Field label="Emergency contact phone (optional)" htmlFor="emergencyPhone">
          <input id="emergencyPhone" name="emergencyPhone" type="tel" maxLength={30} autoComplete="off" className={inputClass} />
        </Field>
        <Field label="Fitness goals (optional)" htmlFor="goals" className="sm:col-span-2">
          <textarea id="goals" name="goals" maxLength={1000} rows={2} className={textareaClass} />
        </Field>
        <Field label="Notes for staff (optional)" htmlFor="notes" className="sm:col-span-2">
          <textarea id="notes" name="notes" maxLength={2000} rows={2} className={textareaClass} />
        </Field>
      </Section>

      <Section title={membersText.sectionPackage}>
        <fieldset className="sm:col-span-2">
          <legend className="sr-only">Package</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {packages.map((p) => (
              <label
                key={p.id}
                className={`cursor-pointer rounded-control border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring ${
                  packageId === p.id ? "border-accent bg-accent-soft" : "border-border bg-surface hover:bg-surface-2"
                }`}
              >
                <input
                  type="radio"
                  name="packageId"
                  value={p.id}
                  checked={packageId === p.id}
                  onChange={() => {
                    setPackageId(p.id);
                    setPayOverride(null);
                  }}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{p.name}</span>
                  {packageId === p.id && <BadgeCheck className="size-5 text-accent-text" aria-hidden />}
                </span>
                <span className="mt-1 block font-display text-xl font-bold">{formatMoney(p.price)}</span>
                <span className="text-xs text-fg-muted">{p.duration_days} days</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Discount (PKR, optional)" htmlFor="discount" hint={isOwner ? undefined : membersText.maxStaffDiscount}>
          <input
            id="discount"
            name="discount"
            type="number"
            min={0}
            step="1"
            inputMode="numeric"
            value={discount}
            onChange={(e) => {
              setDiscount(e.target.value);
              setPayOverride(null);
            }}
            className={inputClass}
            aria-invalid={tooMuchDiscount}
          />
        </Field>
        <div className="flex flex-col justify-end rounded-control bg-surface-2 p-4">
          <p className="text-sm text-fg-muted">Total to pay</p>
          <p className="font-display text-3xl font-bold">{formatMoney(total)}</p>
          {tooMuchDiscount && <p className="mt-1 text-sm text-danger">{membersText.maxStaffDiscount}</p>}
        </div>
      </Section>

      <Section title={membersText.sectionPayment}>
        <div className="space-y-2 sm:col-span-2" role="radiogroup" aria-label="Payment">
          {(["now", "later"] as const).map((v) => (
            <label key={v} className="flex cursor-pointer items-center gap-3 text-sm">
              <input type="radio" name="payNow" value={v} checked={payNow === v} onChange={() => setPayNow(v)} className="size-4 accent-[var(--accent)]" />
              {v === "now" ? membersText.payNow : membersText.payLater}
            </label>
          ))}
        </div>
        {payNow === "now" ? (
          <>
            <Field label="Amount received (PKR)" htmlFor="payAmount" hint={Number(payAmount) < total ? membersText.partialHint : undefined}>
              <input
                id="payAmount"
                name="payAmount"
                type="number"
                min={1}
                max={total || undefined}
                step="1"
                inputMode="numeric"
                required
                value={payAmount}
                onChange={(e) => setPayOverride(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="Method" htmlFor="method">
              <select id="method" name="method" defaultValue="cash" className={inputClass}>
                {Object.entries(membersText.paymentMethods).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </Field>
            <Field label="Receipt / transaction reference (optional)" htmlFor="reference" className="sm:col-span-2">
              <input id="reference" name="reference" maxLength={120} autoComplete="off" className={inputClass} />
            </Field>
          </>
        ) : (
          <p className="text-sm text-fg-muted sm:col-span-2">{membersText.payLaterHint}</p>
        )}
      </Section>

      <Section title={membersText.sectionLogin}>
        <label className="flex cursor-pointer items-start gap-3 text-sm sm:col-span-2">
          <input type="checkbox" name="createLogin" checked={wantsLogin} onChange={(e) => setWantsLogin(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
          <span>
            {membersText.loginLabel}
            <span className="mt-1 block text-xs text-fg-muted">{membersText.loginHint}</span>
          </span>
        </label>
      </Section>

      <label className="flex cursor-pointer items-start gap-3 rounded-card border border-border bg-surface p-4 text-sm">
        <input type="checkbox" name="terms" required className="mt-0.5 size-4 accent-[var(--accent)]" />
        {membersText.terms}
      </label>

      {state.error && (
        <p role="alert" className="flex items-start gap-2 rounded-control bg-danger-soft p-3 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {state.error}
        </p>
      )}
      <Button type="submit" variant="accent" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
        {membersText.submit}
      </Button>
      <p className="text-xs text-fg-muted">
        Changed your mind? <Link href={`${base}/members`} className="text-accent-text hover:underline">Back to members</Link>
      </p>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
      <h2 className="display text-xl">{title}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Item({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-fg-muted">{label}</dt>
      <dd className={strong ? "font-display text-lg font-bold" : "font-medium"}>{value}</dd>
    </div>
  );
}
