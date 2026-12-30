"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { landing } from "@/config/site-data";
import type { SiteContent } from "@/config/website";
import { cn } from "@/lib/utils";
import { Barbell } from "./parts";
import { Enquire } from "./Enquire";

/** Clear bar over the hero. It hides while scrolling down, returns on the way up, and its barbell loads up as you go. */
export function Header({ gymName, claim, links }: { gymName: string; claim: string; links: SiteContent["menu"] }) {
  const menu = useRef<HTMLDialogElement>(null);
  const [plates, setPlates] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setPlates(max > 0 ? Math.min(4, Math.floor((y / max) * 4.99)) : 0);
      setSolid(y > window.innerHeight * 0.6);
      if (Math.abs(y - last) > 6) {
        setHidden(y > last && y > window.innerHeight * 0.28); // together with the opening screen
        last = y;
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const close = () => menu.current?.close();

  return (
    <>
      <header className={cn("lp-header", hidden && "is-hidden", solid && "is-solid")}>
        <Link href="/#home" className="lp-wordmark">{gymName}</Link>
        <div className="flex items-center gap-3 sm:gap-5">
          <span className="hidden items-center gap-2 text-xs tabular-nums sm:flex" aria-hidden>
            <Barbell plates={plates} className="w-16" />
            <span className="w-9">{20 + plates * 20} kg</span>
          </span>
          <Enquire>{claim}</Enquire>
          <button type="button" className="lp-menu-button" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
            <span className="lp-menu-lines" aria-hidden />
            Menu
          </button>
        </div>
      </header>

      <dialog ref={menu} className="lp-menu" aria-label="Menu">
        <div className="flex items-center justify-between">
          <span className="lp-wordmark">{gymName}</span>
          <button type="button" className="lp-menu-button" onClick={close}>
            <X className="size-5" aria-hidden /> Close
          </button>
        </div>
        <nav aria-label="Main">
          <ul>
            {Object.entries(links).map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} onClick={close}>{label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/login" className="lp-pill lp-pill-light self-start">{landing.login}</Link>
      </dialog>
    </>
  );
}
