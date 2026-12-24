"use client";

import Link from "next/link";
import { LogIn, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { authLinks, navLinks } from "@/config/site-data";
import { Logo } from "@/components/ui/Logo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/** Floating liquid-glass navigation bar (also on phones, with a drop-down menu). */
export function Navbar({ gymName }: { gymName?: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    // The header keeps a FIXED height in the page (the collapsed bar), and the bar itself floats on top of it.
    // So when the phone menu opens it drops down OVER the hero instead of pushing the whole page down.
    <header className="sticky top-0 z-40 h-[4.5rem]">
      <div className="absolute inset-x-0 top-0 px-3 pt-3 sm:px-6">
      <div className="glass mx-auto max-w-page rounded-3xl">
        <div className="flex h-14 items-center justify-between gap-4 px-4">
          <Logo name={gymName} />

          <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-2xl px-4 py-2 text-xs font-bold uppercase tracking-widest text-fg transition-colors hover:bg-white/50 dark:hover:bg-white/10"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <ThemeToggle />
            <ButtonLink href={authLinks.login.href} size="sm" variant="accent" className="hidden rounded-2xl sm:inline-flex">
              <LogIn className="size-4" aria-hidden />
              {authLinks.login.label}
            </ButtonLink>
            <button
              type="button"
              className="grid size-10 place-items-center rounded-2xl hover:bg-white/40 dark:hover:bg-white/10 lg:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="mobile-menu"
              onClick={() => setOpen((v) => !v)}
            >
              <span className="relative grid size-6 place-items-center">
                <Menu className={cn("absolute size-6 transition-all duration-300 motion-reduce:transition-none", open ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100")} aria-hidden />
                <X className={cn("absolute size-6 transition-all duration-300 motion-reduce:transition-none", open ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0")} aria-hidden />
              </span>
            </button>
          </div>
        </div>

        {/* always mounted so it can animate: the row height eases 0 -> auto, the links fade and slide in one by one */}
        <div
          id="mobile-menu"
          inert={!open}
          className={cn(
            "grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none lg:hidden",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <nav aria-label="Mobile" className="min-h-0 overflow-hidden">
            <ul className="flex flex-col gap-1 border-t border-border/60 p-3">
              {navLinks.map((l, i) => (
                <li
                  key={l.href}
                  style={{ transitionDelay: open ? `${80 + i * 45}ms` : "0ms" }}
                  className={cn("transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none", open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0")}
                >
                  <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-3 py-3 text-base font-medium hover:bg-white/40 active:bg-white/50 dark:hover:bg-white/10">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li
                style={{ transitionDelay: open ? `${80 + navLinks.length * 45}ms` : "0ms" }}
                className={cn("pt-2 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none", open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0")}
              >
                <ButtonLink href={authLinks.login.href} variant="accent" className="w-full rounded-2xl" onClick={() => setOpen(false)}>
                  <LogIn className="size-4" aria-hidden />
                  {authLinks.login.label}
                </ButtonLink>
              </li>
            </ul>
          </nav>
        </div>
      </div>
      </div>
    </header>
  );
}
