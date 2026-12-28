"use client";

import { FileText, ImageUp, Loader2 } from "lucide-react";
import { startTransition, useActionState, useRef, useState } from "react";
import { uploadMemberFile } from "@/lib/members/care";
import { MAX_FILE_BYTES, type FileKind } from "@/lib/members/files";
import type { FormState } from "@/lib/desk/types";
import { careText as t } from "@/config/site-data";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";

/**
 * One button that runs a server action after asking "are you sure?". `fields` are sent along.
 * A plain button on purpose, not a <form>: the browser can submit a form by itself while React is still busy with the
 * previous change, and that would skip the question.
 */
export function ConfirmAction({ action, fields, confirm, children }: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Record<string, string>;
  confirm: string;
  children: React.ReactNode;
}) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  function start() {
    if (!window.confirm(confirm)) return;
    const data = new FormData();
    for (const [k, v] of Object.entries(fields)) data.set(k, v);
    startTransition(() => run(data));
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={pending} onClick={start}>
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} {children}
      </Button>
      <FormMessage error={state.error} ok={state.ok} />
    </div>
  );
}

/**
 * Phone pictures are often 5-10 MB: they are made smaller here, before sending. Drawing them again also removes hidden data
 * such as the place where the photo was taken. PDFs are sent as they are.
 */
async function shrink(file: File, longestSide: number): Promise<Blob> {
  if (file.type === "application/pdf") return file;
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, longestSide / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff"; // see-through pictures get a white background instead of black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("no picture"))), "image/jpeg", 0.85));
}

/** Choose a file (or take a picture on a phone) and it is saved at once. A new file replaces the old one. */
export function FileUpload({ memberId, kind, hasFile }: { memberId: string; kind: FileKind; hasFile: boolean }) {
  const [state, run, pending] = useActionState<FormState, FormData>(uploadMemberFile, {});
  const [problem, setProblem] = useState("");
  const [preparing, setPreparing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const busy = pending || preparing;

  async function send(file: File | undefined) {
    if (!file) return;
    setProblem("");
    setPreparing(true);
    try {
      const body = await shrink(file, kind === "photo" ? 800 : 1800);
      if (body.size > MAX_FILE_BYTES) return setProblem(t.fileTooBig);
      const fd = new FormData();
      fd.set("memberId", memberId);
      fd.set("kind", kind);
      fd.set("file", body, "upload");
      startTransition(() => run(fd));
    } catch {
      setProblem(t.fileType); // the browser could not read it as a picture
    } finally {
      setPreparing(false);
      if (input.current) input.current.value = ""; // choosing the same file again must work
    }
  }

  const Icon = kind === "photo" ? ImageUp : FileText;
  const label = kind === "photo" ? (hasFile ? t.changePhoto : t.addPhoto) : hasFile ? t.changeId : t.addId;
  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept={kind === "photo" ? "image/jpeg,image/png,image/webp" : "image/jpeg,image/png,image/webp,application/pdf"}
        onChange={(e) => void send(e.target.files?.[0])}
        className="hidden"
        aria-label={label}
        tabIndex={-1}
      />
      <Button variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Icon className="size-4" aria-hidden />} {label}
      </Button>
      <FormMessage error={problem || (busy ? undefined : state.error)} ok={problem || busy ? undefined : state.ok} />
    </div>
  );
}
