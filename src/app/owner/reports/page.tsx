import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarClock, Download, Footprints, HandCoins, Receipt, UserCheck, UserPlus, Wallet } from "lucide-react";
import { requireArea } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { resolvePeriod, type Summary } from "@/lib/reports";
import { getRevenueByMonth } from "@/lib/data/charts";
import { chartText, membersText, ownerText } from "@/config/site-data";
import { formatMoney } from "@/lib/utils";
import { PageTitle, StatCard } from "@/components/dashboard/Widgets";
import { ButtonLink } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/fields";
import { Button } from "@/components/ui/Button";
import { BarsChart, DonutChart, TrendChart } from "@/components/charts/Charts";
import { FormMessage } from "@/components/ui/FormMessage";

export const metadata: Metadata = { title: "Reports" };
const t = ownerText.reports;
const palette = ["var(--chart-1)", "var(--chart-2)", "var(--chart-4)", "var(--chart-3)", "var(--chart-5)"];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ preset?: string; from?: string; to?: string }> }) {
  await requireArea("owner");
  const period = resolvePeriod(await searchParams);
  const supabase = await createClient();
  const [{ data }, revenue] = await Promise.all([supabase.rpc("report_summary", { p_from: period.from, p_to: period.to }), getRevenueByMonth(6)]);
  const s = (data ?? null) as Summary | null;

  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />

      <nav aria-label="Period" className="flex flex-wrap items-center gap-2">
        {Object.entries(t.presets).map(([k, label]) => (
          <Link
            key={k}
            href={`/owner/reports?preset=${k}`}
            aria-current={period.preset === k ? "true" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${period.preset === k ? "border-accent bg-accent-soft text-accent-text" : "border-border bg-surface text-fg-muted hover:bg-surface-2"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <form method="get" action="/owner/reports" className="mt-3 flex flex-wrap items-end gap-3">
        <Field label={t.from} htmlFor="from"><input id="from" name="from" type="date" required defaultValue={period.from} className={inputClass} /></Field>
        <Field label={t.to} htmlFor="to"><input id="to" name="to" type="date" required defaultValue={period.to} className={inputClass} /></Field>
        <Button type="submit" variant="outline">{t.apply}</Button>
        <ButtonLink href={`/owner/reports/export?from=${period.from}&to=${period.to}`} variant="outline" prefetch={false}>
          <Download className="size-4" aria-hidden /> {t.export}
        </ButtonLink>
      </form>
      {"error" in period && period.error && <FormMessage error={t.invalid} className="mt-3" />}

      {!s ? (
        <p className="mt-6 text-fg-muted">{t.none}</p>
      ) : (
        <>
          <p className="mt-6 text-sm text-fg-muted">{period.from} → {period.to}</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label={t.collected} value={formatMoney(Number(s.collected))} icon={Wallet} tone="success" />
            <StatCard label={t.invoiced} value={formatMoney(Number(s.invoiced))} icon={Receipt} />
            <StatCard label={t.outstanding} value={formatMoney(Number(s.outstanding))} icon={HandCoins} tone="warning" />
            <StatCard label={t.newMembers} value={s.new_members} icon={UserPlus} tone="accent" />
            <StatCard label={t.visits} value={s.visits} icon={Footprints} />
            <StatCard label={t.denied} value={s.denied} icon={AlertTriangle} tone="warning" />
            <StatCard label={t.active} value={s.active_members} icon={UserCheck} tone="success" />
            <StatCard label={t.expiring} value={s.expiring_30} icon={CalendarClock} tone="warning" />
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <TrendChart title={chartText.revenueTitle} text={chartText.revenueText} data={revenue} unit="money" name={chartText.revenueName} />
            <DonutChart
              title={t.byMethod}
              text={t.byMethodText}
              totalLabel="received"
              data={s.by_method.map((m, i) => ({ name: membersText.paymentMethods[m.method] ?? m.method, value: Number(m.total), color: palette[i % palette.length] }))}
            />
            <BarsChart title={t.topPackages} text={t.topPackagesText} data={s.top_packages.map((p) => ({ label: p.name, value: Number(p.count) }))} name="Memberships" />
          </div>
        </>
      )}
    </>
  );
}
