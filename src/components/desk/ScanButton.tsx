"use client";

import { ScanLine, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { deskText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";

// the scanner code is only downloaded when the pop-up is opened, so the dashboard itself stays light
const CheckInPanel = dynamic(() => import("@/components/desk/CheckInPanel").then((m) => m.CheckInPanel), {
  ssr: false,
  loading: () => <Skeleton className="h-80" />,
});

/** One button for the dashboard header; it opens the check-in scanner (camera starts at once) in a pop-up. */
export function ScanButton() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind does not scroll
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <Button type="button" variant="accent" onClick={() => setOpen(true)}>
        <ScanLine className="size-5" aria-hidden /> {deskText.checkIn.scanButton}
      </Button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[60] grid place-items-end sm:place-items-center" role="dialog" aria-modal="true" aria-label={deskText.checkIn.title}>
            <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <div className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-border bg-bg p-3 shadow-pop sm:max-w-4xl sm:rounded-3xl sm:p-5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-surface-2/80 hover:bg-surface-2 sm:right-5 sm:top-5"
              >
                <X className="size-5" aria-hidden />
              </button>
              <CheckInPanel autoStart />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
