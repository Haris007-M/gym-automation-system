"use client";

import Image from "next/image";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { websiteText as t } from "@/config/site-data";
import { blankItem, PLATES, websiteSections, type FieldDef, type SiteContent } from "@/config/website";
import { uploadWebsitePhoto } from "@/lib/website/actions";
import { Button, buttonClass } from "@/components/ui/Button";
import { Field, inputClass, textareaClass } from "@/components/ui/fields";
import { cn } from "@/lib/utils";

type Values = Record<string, unknown>;
type Colors = SiteContent["colors"];

/** Draws the right input for every entry of websiteSections. */
export function Fields({ id, fields, value, colors, onChange }: { id: string; fields: FieldDef[]; value: Values; colors: Colors; onChange: (v: Values) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => (
        <Input key={f.key} id={`${id}-${f.key}`} field={f} value={value[f.key]} all={value} colors={colors} onChange={(v) => onChange({ ...value, [f.key]: v })} />
      ))}
    </div>
  );
}

function Input({ id, field: f, value, all, colors, onChange }: { id: string; field: FieldDef; value: unknown; all: Values; colors: Colors; onChange: (v: unknown) => void }) {
  if (f.kind === "list") return <List id={id} field={f} items={value as Values[]} colors={colors} onChange={onChange} />;
  const wide = f.kind === "area" || f.kind === "image" ? "sm:col-span-2" : undefined;
  return (
    <Field label={f.label} htmlFor={id} hint={f.hint} className={wide}>
      <Control id={id} field={f} value={value} all={all} colors={colors} onChange={onChange} />
    </Field>
  );
}

function Control({ id, field: f, value, all, colors, onChange }: { id: string; field: Exclude<FieldDef, { kind: "list" }>; value: unknown; all: Values; colors: Colors; onChange: (v: unknown) => void }) {
  switch (f.kind) {
    case "text":
      return <input id={id} value={value as string} maxLength={f.max} onChange={(e) => onChange(e.target.value)} className={inputClass} />;
    case "area":
      return <textarea id={id} value={value as string} maxLength={f.max} rows={2} onChange={(e) => onChange(e.target.value)} className={textareaClass} />;
    case "lines":
      return <textarea id={id} value={(value as string[]).join("\n")} rows={Math.max(2, (value as string[]).length)} onChange={(e) => onChange(e.target.value.split("\n"))} className={textareaClass} />;
    case "digits":
      return <input id={id} value={value as string} inputMode="numeric" maxLength={4} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} className={inputClass} />;
    case "number":
      return <input id={id} type="number" value={value === null ? "" : (value as number)} min={f.min} max={f.maxValue} step="1" onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} className={inputClass} />;
    case "focus":
      return <input id={id} type="range" min={0} max={100} value={value as number} onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full accent-[var(--accent)]" />;
    case "color":
      return (
        <div className="flex gap-2">
          <input id={id} type="color" value={/^#[0-9a-f]{6}$/i.test(value as string) ? (value as string) : "#000000"} onChange={(e) => onChange(e.target.value)} className="h-11 w-14 shrink-0 cursor-pointer rounded-control border border-border bg-surface p-1" />
          <input aria-label={`${f.label}, colour code`} value={value as string} maxLength={7} spellCheck={false} onChange={(e) => onChange(e.target.value)} className={cn(inputClass, "font-mono")} />
        </div>
      );
    case "plate":
      return (
        <div className="flex items-center gap-2">
          <span className="size-11 shrink-0 rounded-full border border-border" style={{ background: colors[value as keyof Colors] }} aria-hidden />
          <select id={id} value={value as string} onChange={(e) => onChange(e.target.value)} className={inputClass}>
            {PLATES.map((p) => (
              <option key={p} value={p}>{websiteSections[0].fields.find((c) => c.key === p)?.label.replace(/ \(.*/, "")}</option>
            ))}
          </select>
        </div>
      );
    case "image":
      return <Photo id={id} value={value as string} focus={typeof all.focus === "number" ? all.focus : 50} onChange={onChange} />;
  }
}

/** Makes a phone photo small enough to upload: at most 2000 pixels, JPEG. */
async function shrink(file: File) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 2000 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  if (!blob) throw new Error("no picture");
  return { blob, small: Math.max(picture.width, picture.height) < 1200 };
}

function Photo({ id, value, focus, onChange }: { id: string; value: string; focus: number; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setNote("");
    try {
      const { blob, small } = await shrink(file);
      const data = new FormData();
      data.set("file", new File([blob], "photo.jpg", { type: "image/jpeg" }));
      try {
        const result = await uploadWebsitePhoto(data);
        if (result.url) onChange(result.url);
        setNote(result.error ?? (small ? t.photoSmall : ""));
      } catch {
        setNote(t.photoFailed);
      }
    } catch {
      setNote(t.photoBad);
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="relative block h-28 w-44 shrink-0 overflow-hidden rounded-control border border-border bg-surface-2">
        <Image src={value} alt="" fill sizes="176px" quality={60} className="object-cover" style={{ objectPosition: `${focus}% 50%` }} />
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <label className={cn(buttonClass({ variant: "outline", size: "sm" }), "relative cursor-pointer focus-within:outline-2 focus-within:outline-offset-2", busy && "pointer-events-none opacity-60")}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ImagePlus className="size-4" aria-hidden />} {busy ? t.uploading : t.choosePhoto}
          <input id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
        <p role="status" className="text-xs text-warning empty:hidden">{note}</p>
      </div>
    </div>
  );
}

function List({ id, field: f, items, colors, onChange }: { id: string; field: Extract<FieldDef, { kind: "list" }>; items: Values[]; colors: Colors; onChange: (v: Values[]) => void }) {
  const set = (i: number, v: Values) => onChange(items.map((x, n) => (n === i ? v : x)));
  const move = (i: number, by: number) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  const icon = "grid size-9 place-items-center rounded-full hover:bg-fg/10 disabled:opacity-30";
  return (
    <div className="space-y-3 sm:col-span-2">
      <p className="text-sm font-medium">{f.label}</p>
      {f.hint && <p className="text-xs text-fg-muted">{f.hint}</p>}
      {items.map((item, i) => {
        const label = `${f.item} ${i + 1}`;
        return (
          <section key={i} aria-label={label} className="rounded-control border border-border bg-surface-2/60 p-4">
            <div className="mb-3 flex items-center gap-1">
              <h3 className="mr-auto text-sm font-semibold">{label}{typeof item.name === "string" && item.name ? ` · ${item.name}` : ""}</h3>
              <button type="button" aria-label={`${t.up}: ${label}`} disabled={i === 0} onClick={() => move(i, -1)} className={icon}><ArrowUp className="size-4" aria-hidden /></button>
              <button type="button" aria-label={`${t.down}: ${label}`} disabled={i === items.length - 1} onClick={() => move(i, 1)} className={icon}><ArrowDown className="size-4" aria-hidden /></button>
              <button type="button" aria-label={`${t.remove}: ${label}`} disabled={items.length <= f.min} onClick={() => window.confirm(t.removeConfirm) && onChange(items.filter((_, n) => n !== i))} className={icon}><Trash2 className="size-4" aria-hidden /></button>
            </div>
            <Fields id={`${id}-${i}`} fields={f.fields} value={item} colors={colors} onChange={(v) => set(i, v)} />
          </section>
        );
      })}
      {items.length < f.maxItems && (
        <Button variant="outline" size="sm" onClick={() => onChange([...items, blankItem(f.fields)])}>
          <Plus className="size-4" aria-hidden /> {t.add} {f.item.toLowerCase()}
        </Button>
      )}
    </div>
  );
}
