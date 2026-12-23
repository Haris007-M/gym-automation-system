import { Highlight } from "@/components/ui/Highlight";
import { cn } from "@/lib/utils";

/** Eyebrow (orange dot + tiny caps) above a big condensed headline, as in the references. */
export function SectionHead({ eyebrow, title, highlight, text, align = "left", className }: { eyebrow: string; title: string; highlight?: string; text?: string; align?: "left" | "center"; className?: string }) {
  return (
    <div className={cn(align === "center" && "mx-auto max-w-2xl text-center", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="display mt-3 text-4xl sm:text-5xl">
        <Highlight text={title} word={highlight} />
      </h2>
      {text && <p className="mt-4 text-fg-muted">{text}</p>}
    </div>
  );
}
