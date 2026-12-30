"use client";

import { cn } from "@/lib/utils";

export type EnquiryChoice = { train?: string; membership?: string; coach?: string };
export const ENQUIRE_EVENT = "gym:enquire";

/** Pill button that jumps to the form and ticks the matching choice there. */
export function Enquire({ children, choice, tone = "light", className }: { children: React.ReactNode; choice?: EnquiryChoice; tone?: "light" | "dark" | "outline"; className?: string }) {
  return (
    <a
      href="#contact"
      className={cn("lp-pill", `lp-pill-${tone}`, className)}
      onClick={() => choice && window.dispatchEvent(new CustomEvent<EnquiryChoice>(ENQUIRE_EVENT, { detail: choice }))}
    >
      {children}
    </a>
  );
}
