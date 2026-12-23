import { cn } from "@/lib/utils";

/**
 * Colours one word or phrase of a headline orange (like "Happier You." in the references).
 * `onImage` = the headline sits on a photo (brighter orange); otherwise a deeper orange that stays readable on cream.
 */
export function Highlight({ text, word, onImage = false, className }: { text: string; word?: string; onImage?: boolean; className?: string }) {
  if (!word) return <>{text}</>;
  const i = text.toLowerCase().lastIndexOf(word.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className={cn(onImage ? "text-accent" : "text-accent-text dark:text-accent", className)}>{text.slice(i, i + word.length)}</span>
      {text.slice(i + word.length)}
    </>
  );
}
