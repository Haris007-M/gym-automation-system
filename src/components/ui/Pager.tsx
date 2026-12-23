import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** "Previous · Page 2 of 5 · Next" for server-rendered lists. `href(p)` builds the link of page p. */
export function Pager({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className="inline-flex items-center gap-1 font-medium text-accent-text hover:underline"><ChevronLeft className="size-4" aria-hidden /> Previous</Link>
      ) : <span />}
      <span className="text-fg-muted">Page {page} of {pages}</span>
      {page < pages ? (
        <Link href={href(page + 1)} className="inline-flex items-center gap-1 font-medium text-accent-text hover:underline">Next <ChevronRight className="size-4" aria-hidden /></Link>
      ) : <span />}
    </nav>
  );
}
