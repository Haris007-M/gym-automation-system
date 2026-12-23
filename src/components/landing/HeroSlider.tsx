"use client";

import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { banners, stats } from "@/config/site-data";
import { ButtonLink } from "@/components/ui/Button";
import { Highlight } from "@/components/ui/Highlight";
import { cn } from "@/lib/utils";

const INTERVAL_MS = 6500;

/** Full-bleed banner slider with a giant condensed headline. Works on every screen size, phones included. */
export function HeroSlider() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false); // other slides load after the first one is on screen (faster first paint)
  const count = banners.length;

  const go = useCallback((i: number) => setIndex((i + count) % count), [count]);

  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), 1800);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (paused || !ready) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused, ready, count]);

  return (
    <section
      id="home"
      aria-roledescription="carousel"
      aria-label="Gym banners"
      className="relative isolate -mt-[4.25rem] overflow-hidden bg-neutral-950"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative min-h-[27rem] sm:min-h-[44rem] lg:min-h-[46rem]">
        {banners.map((b, i) => {
          if (i > 0 && !ready) return null;
          const active = i === index;
          return (
            <div
              key={b.image}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={!active}
              className={cn("absolute inset-0 transition-opacity duration-700", active ? "opacity-100" : "pointer-events-none opacity-0")}
            >
              <Image src={b.image} alt={b.alt} fill priority={i === 0} quality={70} sizes="100vw" className={cn("object-cover", b.position)} />
              <div
                aria-hidden
                className="absolute inset-0 bg-[linear-gradient(to_top,rgb(8_8_8/0.92),rgb(8_8_8/0.5)_45%,rgb(8_8_8/0.12))] sm:bg-[linear-gradient(to_top,rgb(8_8_8/0.95),rgb(8_8_8/0.55)_55%,rgb(8_8_8/0.35))] lg:bg-[linear-gradient(to_right,rgb(8_8_8/0.92),rgb(8_8_8/0.5)_55%,rgb(8_8_8/0.1))]"
              />

              <div className="relative mx-auto flex h-full max-w-page flex-col justify-end px-4 pb-28 pt-24 sm:px-6 sm:pb-44 sm:pt-32 lg:justify-center lg:pb-36">
                <div className="max-w-2xl space-y-2.5 text-on-image sm:space-y-5">
                  <p className="eyebrow hidden [--eyebrow-color:var(--on-image)] sm:block">{b.eyebrow}</p>
                  {i === 0 ? (
                    <h1 className="display text-[2.15rem] leading-[1.02] sm:text-7xl lg:text-8xl">
                      <Highlight text={b.title} word={b.highlight} onImage />
                    </h1>
                  ) : (
                    <p className="display text-[2.15rem] leading-[1.02] sm:text-7xl lg:text-8xl" role="heading" aria-level={2}>
                      <Highlight text={b.title} word={b.highlight} onImage />
                    </p>
                  )}
                  <p className="line-clamp-2 max-w-lg text-sm text-on-image-muted sm:line-clamp-none sm:text-lg">{b.text}</p>
                  <div className="flex flex-wrap gap-3 pt-1 sm:pt-2">
                    <ButtonLink href={b.cta.href} variant="accent" size="md" className="uppercase sm:h-14 sm:px-8 sm:text-base" tabIndex={active ? 0 : -1}>
                      {b.cta.label}
                      <ArrowRight className="size-4 sm:size-5" aria-hidden />
                    </ButtonLink>
                    <ButtonLink href="/login" variant="onImage" size="lg" className="hidden uppercase sm:inline-flex" tabIndex={active ? 0 : -1}>
                      Member login
                    </ButtonLink>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* controls (above the glass stats bar) */}
      <div className="absolute inset-x-0 bottom-[5.25rem] z-10 mx-auto flex max-w-page items-center justify-between px-4 sm:bottom-28 sm:px-6">
        <div className="flex gap-2" role="tablist" aria-label="Choose banner">
          {banners.map((b, i) => (
            <button
              key={b.image}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show banner ${i + 1}`}
              onClick={() => {
                setReady(true);
                go(i);
              }}
              className={cn("h-2.5 rounded-full transition-all", i === index ? "w-10 bg-accent" : "w-2.5 bg-white/60 hover:bg-white")}
            />
          ))}
        </div>
        <div className="flex gap-2">
          {[
            { label: "Previous banner", Icon: ChevronLeft, to: index - 1 },
            { label: "Next banner", Icon: ChevronRight, to: index + 1 },
          ].map(({ label, Icon, to }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              onClick={() => {
                setReady(true);
                go(to);
              }}
              className="grid size-9 place-items-center rounded-full border border-white/40 sm:size-11 bg-black/30 text-on-image backdrop-blur hover:border-accent hover:bg-accent hover:text-accent-fg"
            >
              <Icon className="size-5" aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Frosted glass bar that overlaps the bottom of the banner (like the reference). */
export function StatsBar() {
  return (
    <div className="relative z-20 mx-auto -mt-16 max-w-page px-4 sm:-mt-20 sm:px-6">
      <dl className="glass grid grid-cols-3 divide-x divide-border/60 rounded-3xl py-4 sm:py-6">
        {stats.map(({ icon: Icon, value, label }) => (
          <div key={label} className="flex flex-col items-center gap-1 px-2 text-center sm:flex-row sm:justify-center sm:gap-4">
            <Icon className="size-6 text-accent-text dark:text-accent sm:size-8" aria-hidden />
            <div>
              <dd className="display text-2xl sm:text-4xl">{value}</dd>
              <dt className="text-[0.7rem] font-medium text-fg-muted sm:text-sm">{label}</dt>
            </div>
          </div>
        ))}
      </dl>
    </div>
  );
}
