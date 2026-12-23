"use client";

import { Clock } from "lucide-react";
import { useState } from "react";
import { schedule } from "@/config/site-data";
import { cn } from "@/lib/utils";
import { SectionHead } from "@/components/landing/SectionHead";

/** Weekly timetable: choose a class type, see the time for each day. */
export function Schedule() {
  const [active, setActive] = useState(0);
  const category = schedule.categories[active];

  return (
    <section id="schedule" className="mx-auto max-w-page px-4 py-14 sm:px-6 sm:py-20">
      <SectionHead eyebrow="Weekly timetable" title="Our schedule" highlight="schedule" text="Pick a class type to see when it runs. Times are samples; edit them in one file." align="center" />

      <div role="tablist" aria-label="Class type" className="mt-10 flex flex-wrap justify-center gap-2">
        {schedule.categories.map((c, i) => (
          <button
            key={c.name}
            id={`tab-${i}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls="schedule-panel"
            onClick={() => setActive(i)}
            className={cn(
              "rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors",
              i === active ? "border-accent bg-accent text-accent-fg" : "border-fg/25 text-fg hover:border-accent",
            )}
          >
            {c.name}
          </button>
        ))}
      </div>

      <ul id="schedule-panel" role="tabpanel" aria-labelledby={`tab-${active}`} className="mx-auto mt-8 grid max-w-4xl gap-3 sm:grid-cols-2">
        {schedule.days.map((day, d) => {
          const time = category.times[d];
          return (
            <li
              key={day}
              className={cn(
                "flex items-center justify-between gap-3 rounded-2xl border px-5 py-4",
                time ? "border-border bg-surface shadow-card" : "border-dashed border-border bg-transparent text-fg-muted",
              )}
            >
              <span className="display text-xl text-accent-text dark:text-accent">{day}</span>
              {time ? (
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <Clock className="size-4 text-fg-muted" aria-hidden /> {time}
                </span>
              ) : (
                <span className="text-sm">No class</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
