"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** Saves the member card shown on this page (element id "member-card") as a PNG picture, ready to print or share. */
export function DownloadCardButton({ fileName, label = "Download card" }: { fileName: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function save() {
    const node = document.getElementById("member-card");
    if (!node || busy) return;
    setBusy(true);
    setError(false);
    try {
      const { toPng } = await import("html-to-image"); // loaded only when the button is used
      await document.fonts.ready;
      const url = await toPng(node, { pixelRatio: 4, cacheBust: true, style: { boxShadow: "none", margin: "0" } });
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileName.replace(/[^\w.-]+/g, "-")}.png`;
      a.click();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" onClick={save} disabled={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />} {label}
      </Button>
      {error && <span role="alert" className="text-sm text-danger">Could not create the picture. Please try again.</span>}
    </>
  );
}
