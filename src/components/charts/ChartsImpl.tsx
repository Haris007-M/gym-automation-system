"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { chartText } from "@/config/site-data";
import { formatMoney } from "@/lib/utils";

/* All colors below come from the theme file (--chart-1 … --chart-5, --chart-grid, --fg-muted),
   so charts switch between the cream and matte palettes automatically. */

export type Point = { label: string; value: number; value2?: number };
export type Slice = { name: string; value: number; color: string };
type Unit = "number" | "money";

const fmt = (unit: Unit, v: number) => (unit === "money" ? formatMoney(v) : new Intl.NumberFormat("en").format(v));
const axisFmt = (unit: Unit, v: number) =>
  unit === "money" ? (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v)) : String(v);
const tick = { fill: "var(--fg-muted)", fontSize: 12 };

type TipItem = { value?: number | string; name?: string | number; color?: string; payload?: { color?: string; name?: string } };
function ChartTooltip({ active, payload, label, unit, names }: { active?: boolean; payload?: readonly TipItem[]; label?: string | number; unit: Unit; names?: string[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-pop">
      {label !== undefined && label !== "" && <p className="mb-1 font-semibold text-fg">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-fg-muted">
          <span className="size-2 rounded-full" style={{ background: p.color ?? p.payload?.color }} aria-hidden />
          {names?.[i] ?? p.name}: <span className="font-semibold text-fg">{fmt(unit, Number(p.value))}</span>
        </p>
      ))}
    </div>
  );
}

/** Card frame shared by every chart: title, one-line description, and a friendly empty state. */
export function ChartCard({ title, text, empty, className = "", children }: { title: string; text?: string; empty?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <section className={`@container flex flex-col rounded-card border border-border bg-surface p-5 shadow-card ${className}`}>
      <h2 className="display text-lg">{title}</h2>
      {text && <p className="mt-0.5 text-sm text-fg-muted">{text}</p>}
      <div className="relative mt-4 h-60 min-w-0 shrink-0">
        {children}
        {empty && (
          <p className="absolute inset-0 grid place-items-center rounded-control bg-surface/85 pl-12 pr-6 text-center text-sm text-fg-muted">{chartText.empty}</p>
        )}
      </div>
    </section>
  );
}

const size = { width: 320, height: 240 }; // first render only (server); the real size is measured in the browser

/** Smooth area chart for a trend over time. */
export function TrendChart({ title, text, data, unit = "number", name }: { title: string; text?: string; data: Point[]; unit?: Unit; name: string }) {
  const gid = useId().replace(/:/g, "");
  const empty = data.every((d) => d.value === 0);
  return (
    <ChartCard title={title} text={text} empty={empty}>
      <div role="img" aria-label={`${title}. ${data.map((d) => `${d.label}: ${fmt(unit, d.value)}`).join(", ")}`} className="size-full">
        <ResponsiveContainer width="100%" height="100%" initialDimension={size}>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.45} />
                <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 5" vertical={false} />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
            <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(v: number) => axisFmt(unit, v)} width={unit === "money" ? 50 : 36} />
            <Tooltip cursor={{ stroke: "var(--chart-grid)" }} content={<ChartTooltip unit={unit} names={[name]} />} />
            <Area type="monotone" dataKey="value" name={name} stroke="var(--chart-1)" strokeWidth={2.5} fill={`url(#${gid})`} activeDot={{ r: 5, strokeWidth: 0, fill: "var(--chart-1)" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Rounded bars; pass `value2` on the points (and `name2`) for a second, stacked series. */
export function BarsChart({ title, text, data, unit = "number", name, name2 }: { title: string; text?: string; data: Point[]; unit?: Unit; name: string; name2?: string }) {
  const empty = data.every((d) => d.value === 0 && !d.value2);
  return (
    <ChartCard title={title} text={text} empty={empty}>
      <div role="img" aria-label={`${title}. ${data.map((d) => `${d.label}: ${fmt(unit, d.value)}`).join(", ")}`} className="size-full">
        <ResponsiveContainer width="100%" height="100%" initialDimension={size}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
            <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 5" vertical={false} />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={14} />
            <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(v: number) => axisFmt(unit, v)} width={unit === "money" ? 50 : 36} />
            <Tooltip cursor={{ fill: "var(--chart-grid)", opacity: 0.35 }} content={<ChartTooltip unit={unit} names={name2 ? [name, name2] : [name]} />} />
            <Bar dataKey="value" name={name} stackId="a" fill="var(--chart-1)" radius={name2 ? [0, 0, 0, 0] : [8, 8, 0, 0]} maxBarSize={36} />
            {name2 && <Bar dataKey="value2" name={name2} stackId="a" fill="var(--chart-5)" radius={[8, 8, 0, 0]} maxBarSize={36} />}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}

/** Half-circle gauge: [startDeg, endDeg] of each slice on a 180° arc, drawn as SVG strokes. */
function gaugePath(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}

/**
 * Half-circle gauge with the total under the arch and one count tile per category beneath it.
 * (Used for every "share of the whole" chart: membership status, logins by role, members by plan.)
 */
export function DonutChart({ title, text, data, totalLabel }: { title: string; text?: string; data: Slice[]; totalLabel: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const shown = data.filter((d) => d.value > 0);
  const gap = shown.length > 1 ? 2.5 : 0;
  const arcs = shown.map((d, i) => {
    const before = shown.slice(0, i).reduce((sum, x) => sum + x.value, 0);
    const start = -180 + (before / total) * 180;
    const sweep = (d.value / total) * 180;
    return { ...d, a0: start + gap / 2, a1: start + sweep - gap / 2, round: sweep >= 22 };
  });
  return (
    <ChartCard
      title={title}
      text={text}
      empty={total === 0}
      className="[&>div]:h-auto [&>div]:min-h-60 [&>div]:flex-1 [&>div]:flex [&>div]:flex-col [&>div]:justify-center [&>div]:gap-5"
    >
      <div className="relative mx-auto w-full max-w-sm" role="img" aria-label={`${title}. ${data.map((d) => `${d.name}: ${d.value}`).join(", ")}`}>
        <svg viewBox="0 0 340 185" className="block w-full" aria-hidden>
          <path d={gaugePath(170, 170, 145, -180, 0)} fill="none" stroke="var(--surface-2)" strokeWidth="26" strokeLinecap="round" />
          {arcs.map((d) => (
            <path key={d.name} d={gaugePath(170, 170, 145, d.a0, d.a1)} fill="none" stroke={d.color} strokeWidth="26" strokeLinecap={d.round ? "round" : "butt"}>
              <title>{`${d.name}: ${d.value}`}</title>
            </path>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-1 text-center">
          <p className="font-display text-4xl font-bold leading-none @sm:text-5xl">{total}</p>
          <p className="mt-1 text-xs text-fg-muted @sm:text-sm">{totalLabel}</p>
        </div>
      </div>
      <ul className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(4.75rem, 1fr))" }}>
        {data.map((d) => (
          <li key={d.name} className="min-w-0 rounded-2xl border border-border bg-surface-2/60 px-2 py-2.5 text-center" style={{ borderTop: `3px solid ${d.color}` }}>
            <p className="font-display text-xl font-bold leading-none @sm:text-2xl">{d.value}</p>
            <p className="mt-1 truncate text-[11px] text-fg-muted @sm:text-xs" title={d.name}>{d.name}</p>
          </li>
        ))}
      </ul>
    </ChartCard>
  );
}

/** Ring that shows how far through something you are (e.g. days of a membership used). */
export function ProgressRing({ title, text, percent, centerTop, centerBottom, empty }: { title: string; text?: string; percent: number; centerTop: string; centerBottom: string; empty?: boolean }) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <ChartCard title={title} text={text} empty={empty}>
      <div className="relative size-full" role="img" aria-label={`${title}. ${centerTop} ${centerBottom}`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={size}>
          <RadialBarChart data={[{ name: title, value }]} innerRadius="72%" outerRadius="100%" startAngle={90} endAngle={-270} barSize={18}>
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar dataKey="value" cornerRadius={12} fill="var(--chart-1)" background={{ fill: "var(--chart-grid)" }} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-display text-4xl font-bold leading-none">{centerTop}</p>
            <p className="mt-1 text-sm text-fg-muted">{centerBottom}</p>
          </div>
        </div>
      </div>
    </ChartCard>
  );
}
