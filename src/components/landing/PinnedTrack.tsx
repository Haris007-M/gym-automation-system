"use client";

import { useRef } from "react";

/**
 * The row of disciplines. CSS slides it sideways while the page scrolls down (see landing.css). Someone using the Tab key
 * can reach a button that is still off screen, so this scrolls the page to the spot where that button is visible.
 */
export function PinnedTrack({ children }: { children: React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null);

  function onFocus(e: React.FocusEvent) {
    const target = e.target;
    if (!target.matches(":focus-visible")) return;
    // After the browser's own "scroll to the focused element", which would otherwise undo this one.
    window.setTimeout(() => {
      const el = track.current;
      const section = el?.closest("section");
      if (!el || !section || document.activeElement !== target) return;
      if (getComputedStyle(el).animationName === "none") return; // plain sideways scrolling: the browser handles it
      const box = target.getBoundingClientRect();
      const x = box.left - el.getBoundingClientRect().left + box.width / 2 - window.innerWidth / 2;
      const progress = Math.max(0, Math.min(1, x / (el.offsetWidth - window.innerWidth)));
      const top = section.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + progress * (section.offsetHeight - window.innerHeight), behavior: "instant" });
    }, 60);
  }

  return (
    <div ref={track} className="lp-track" onFocus={onFocus}>
      {children}
    </div>
  );
}
