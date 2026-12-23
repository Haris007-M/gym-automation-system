import Link from "next/link";
import { Dumbbell } from "lucide-react";
import { brand } from "@/config/site-data";
import { cn } from "@/lib/utils";

/** `name` comes from the gym settings (see getGym); the site-data name is only the default. */
export function Logo({ className, name = brand.name }: { className?: string; name?: string }) {
  return (
    <Link href="/" aria-label={`${name} home`} className={cn("flex items-center gap-2", className)}>
      <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-fg">
        <Dumbbell className="size-5" aria-hidden />
      </span>
      <span className="whitespace-nowrap font-display text-xl font-bold uppercase tracking-wide">{name}</span>
    </Link>
  );
}
