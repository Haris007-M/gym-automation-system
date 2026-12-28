"use client";

import { Camera, CameraOff, CheckCircle2, Loader2, ScanLine, XCircle } from "lucide-react";
import { startTransition, useActionState, useCallback, useEffect, useRef, useState } from "react";
import { checkIn } from "@/lib/desk/actions";
import type { CheckInState } from "@/lib/desk/types";
import { deskText } from "@/config/site-data";
import { cn, formatDate } from "@/lib/utils";
import { fileUrl } from "@/lib/members/files";
import { Button } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/fields";
import { FormMessage } from "@/components/ui/FormMessage";
import { Panel } from "@/components/ui/Panel";

type Camera = "off" | "starting" | "on" | "blocked" | "unsupported";
const t = deskText.checkIn;

/**
 * Front-desk check-in: camera QR scanner + a typed member ID / phone as the backup.
 * The camera never leaves the browser: frames are decoded on the device (jsQR) and only the
 * pass code is sent to the server, which asks the database to decide.
 */
export function CheckInPanel({ autoStart = false }: { autoStart?: boolean }) {
  const [state, action, pending] = useActionState<CheckInState, FormData>(checkIn, {});
  const [camera, setCamera] = useState<Camera>("off");
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const last = useRef({ code: "", at: 0 });
  const busy = useRef(false);

  useEffect(() => {
    busy.current = pending;
  }, [pending]);

  const submit = useCallback(
    (code: string, source: "qr" | "manual") => {
      const fd = new FormData();
      fd.set("code", code);
      fd.set("source", source);
      startTransition(() => action(fd));
    },
    [action],
  );

  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setCamera((c) => (c === "blocked" || c === "unsupported" ? c : "off"));
  }, []);

  useEffect(() => stop, [stop]);

  const started = useRef(false);
  useEffect(() => {
    if (!autoStart || started.current) return;
    started.current = true;
    const id = window.setTimeout(() => void start(), 0); // open the camera as soon as the pop-up shows
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return setCamera("unsupported");
    setCamera("starting");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      stream.current = media;
      const el = video.current;
      if (!el) return stop();
      el.srcObject = media;
      await el.play();
      setCamera("on");
      const { default: jsQR } = await import("jsqr"); // loaded only when the camera is started
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      let tick = 0;
      const loop = () => {
        raf.current = requestAnimationFrame(loop);
        if (++tick % 6 !== 0 || !ctx || el.readyState < 2 || busy.current) return; // ~10 scans a second is plenty
        const scale = Math.min(1, 480 / el.videoWidth);
        canvas.width = Math.round(el.videoWidth * scale);
        canvas.height = Math.round(el.videoHeight * scale);
        ctx.drawImage(el, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        const now = Date.now();
        if (hit?.data && (hit.data !== last.current.code || now - last.current.at > 5000)) {
          last.current = { code: hit.data, at: now };
          submit(hit.data, "qr");
        }
      };
      loop();
    } catch {
      stop();
      setCamera("blocked");
    }
  }

  const r = state.result;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title={t.title} text={t.subtitle}>
        <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-neutral-950">
          <video ref={video} muted playsInline className={cn("size-full object-cover", camera === "on" ? "block" : "hidden")} />
          {camera === "on" && (
            <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-3xl border-2 border-accent/90 shadow-[0_0_0_999px_rgb(0_0_0/0.35)]" />
          )}
          {camera !== "on" && (
            <div className="absolute inset-0 grid place-items-center p-6 text-center text-on-image-muted">
              <div className="space-y-3">
                <ScanLine className="mx-auto size-12 text-accent" aria-hidden />
                <p className="text-sm">{camera === "blocked" ? t.cameraBlocked : camera === "unsupported" ? t.cameraUnsupported : t.cameraHint}</p>
              </div>
            </div>
          )}
        </div>
        <div className="mt-4">
          {camera === "on" ? (
            <Button type="button" variant="outline" onClick={stop}>
              <CameraOff className="size-4" aria-hidden /> {t.stopCamera}
            </Button>
          ) : (
            <Button type="button" variant="accent" onClick={start} disabled={camera === "starting"}>
              {camera === "starting" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />} {t.startCamera}
            </Button>
          )}
        </div>

        <form
          className="mt-6 space-y-2 border-t border-border pt-5"
          onSubmit={(e) => {
            e.preventDefault();
            const input = e.currentTarget.elements.namedItem("code") as HTMLInputElement;
            if (input.value.trim()) submit(input.value.trim(), "manual");
          }}
        >
          <label htmlFor="code" className="text-sm font-medium">{t.manualLabel}</label>
          <div className="flex gap-2">
            <input id="code" name="code" autoComplete="off" inputMode="text" maxLength={60} placeholder={t.manualPlaceholder} className={inputClass} />
            <Button type="submit" variant="accent" disabled={pending} className="shrink-0">
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null} {t.manualButton}
            </Button>
          </div>
        </form>
      </Panel>

      <div aria-live="polite" className="space-y-4">
        {pending && !r && <div className="grid h-48 place-items-center rounded-card border border-border bg-surface"><Loader2 className="size-8 animate-spin text-accent" aria-hidden /></div>}
        {state.error && <div className="rounded-card border border-danger/40 bg-danger-soft p-5"><FormMessage error={state.error} /></div>}
        {r && (
          <section
            key={state.at}
            className={cn(
              "rounded-card border-2 p-6 text-center shadow-card",
              r.allowed ? "border-success bg-success-soft text-success" : "border-danger bg-danger-soft text-danger",
            )}
          >
            {r.allowed ? <CheckCircle2 className="mx-auto size-16" aria-hidden /> : <XCircle className="mx-auto size-16" aria-hidden />}
            {r.member?.photo_path && (
              // eslint-disable-next-line @next/next/no-img-element -- private file behind a login check, must not go through the image cache
              <img src={fileUrl(r.member.id, "photo", String(state.at))} alt="" className="mx-auto mt-3 size-28 rounded-full border-2 border-current object-cover" />
            )}
            <h2 className="display mt-3 text-4xl">{r.allowed ? t.allowedTitle : t.deniedTitle}</h2>
            {r.member && (
              <p className="mt-2 text-xl font-semibold text-fg">
                {r.member.full_name} <span className="text-base font-medium text-fg-muted">· {r.member.code}</span>
              </p>
            )}
            {r.allowed ? (
              <p className="mt-2 text-fg">
                {r.already_checked_in ? t.alreadyIn : ""}
                {r.already_checked_in && r.days_left !== undefined ? " · " : ""}
                {r.days_left !== undefined ? t.daysLeft(r.days_left) : ""}
                {r.ends_on ? ` (${formatDate(r.ends_on)})` : ""}
              </p>
            ) : (
              <p className="mt-2 text-fg">{t.reasons[r.reason ?? ""] ?? t.reasons.no_membership}</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
