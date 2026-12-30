"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { SiteContent } from "@/config/website";
import { cn } from "@/lib/utils";
import { Enquire } from "./Enquire";
import { Title } from "./parts";

/** Names on the left, portrait on the right. Scrolling walks through the coaches; a click or tap picks one. */
export function Coaches({ content: t }: { content: SiteContent["coaches"] }) {
  const count = t.items.length;
  const list = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const coach = t.items[active] ?? t.items[0];

  useEffect(() => {
    let frame = 0;
    let last = -1;
    const update = () => {
      frame = 0;
      const box = list.current?.getBoundingClientRect();
      if (!box || !window.matchMedia("(min-width: 1024px)").matches) return;
      const h = window.innerHeight;
      const progress = (h * 0.72 - box.top) / (h * 0.75); // 0 when the list arrives, 1 when it reaches the top
      const next = Math.max(0, Math.min(count - 1, Math.floor(progress * count)));
      if (next !== last) setActive(next); // only when scrolling moves on, so a click stays
      last = next;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [count]);

  return (
    <section id="coaches" className="lp-dark lp-pad">
      <div className="lp-head">
        <Title lines={t.title} />
        <p>{t.text}</p>
      </div>
      <div className="lp-coaches">
        <ul ref={list}>
          {t.items.map((c, i) => (
            <li key={i}>
              <button type="button" aria-pressed={i === active} onClick={() => setActive(i)} className="lp-coach" style={{ "--plate": `var(--plate-${c.color})` } as React.CSSProperties}>
                <span className="lp-coach-name">{c.name}</span>
                <span className="lp-coach-role">{c.role}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="lp-portrait">
          <div className="relative aspect-[3/4] overflow-hidden">
            {t.items.map((c, i) => (
              <Image key={i} src={c.image} alt="" fill quality={70} sizes="(min-width: 1024px) 60vw, 130vw" style={{ objectPosition: `${c.focus}% 50%` }} className={cn("object-cover transition-opacity duration-500", i === active ? "opacity-100" : "opacity-0")} />
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-4">
            <p className="text-sm opacity-70" aria-live="polite">{coach.role}, {coach.discipline}</p>
            <Enquire choice={{ coach: coach.name, train: coach.discipline }}>{t.train} {coach.name}</Enquire>
          </div>
        </div>
      </div>
    </section>
  );
}
