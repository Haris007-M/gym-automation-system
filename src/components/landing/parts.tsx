import { cn } from "@/lib/utils";
import type { PlateColor } from "@/config/website";

const ORDER: PlateColor[] = ["red", "green", "blue", "yellow"];

/** Length of the longest line (M and W count for more, I for less): the styles use it to shrink a long title until it fits the screen. */
export const longest = (lines: string[]) => ({ "--len": Math.max(...lines.map((l) => [...l].reduce((n, c) => n + (/[mw]/i.test(c) ? 1.35 : /[i.,'!]/i.test(c) ? 0.5 : 1), 0))) }) as React.CSSProperties;

/** Big two-line headline that arrives extra wide and tightens while it scrolls into view. */
export function Title({ lines, id }: { lines: string[]; id?: string }) {
  return (
    <h2 id={id} className="lp-title lp-squeeze" style={longest(lines)}>
      {lines.map((l, i) => (
        <span key={i} className="block">
          {l}{" "}
        </span>
      ))}
    </h2>
  );
}

/** A small barbell; every membership step up loads one more plate. */
export function Barbell({ plates, className }: { plates: number; className?: string }) {
  return (
    <svg viewBox="0 0 120 40" className={cn("lp-barbell", className)} aria-hidden>
      <rect x="0" y="18.5" width="120" height="3" rx="1" fill="currentColor" />
      <rect x="12" y="13" width="3" height="14" fill="currentColor" />
      {ORDER.slice(0, Math.max(0, Math.min(4, plates))).map((c, i) => (
        <rect key={c} className="lp-plate-in" x={17 + i * 8} y="3" width="7" height="34" rx="1" fill={`var(--plate-${c})`} style={{ "--i": i } as React.CSSProperties} />
      ))}
    </svg>
  );
}
