import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { brand } from "@/config/site-data";
import { getGym } from "@/lib/gym";
import { Highlight } from "@/components/ui/Highlight";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

/**
 * Login layout. Phones: a short photo banner with the gym name, and the form as a rounded sheet that overlaps
 * its bottom edge. Desktop (lg): photo on the left, form centred on the right.
 */
export async function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer?: React.ReactNode }) {
  const gym = await getGym();
  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-2">
      <aside className="relative isolate h-56 overflow-hidden bg-neutral-950 sm:h-64 lg:sticky lg:top-0 lg:h-dvh">
        <Image src="/images/banner-strength.jpg" alt="" fill priority quality={65} sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover object-[50%_35%]" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(8_8_8/0.92),rgb(8_8_8/0.35)_70%,rgb(8_8_8/0.2))]" />
        <div className="relative flex h-full flex-col justify-between p-5 pb-12 text-on-image sm:p-8 sm:pb-14 lg:p-12">
          <Link href="/" className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/30 bg-black/25 px-3 py-1.5 text-sm text-on-image backdrop-blur hover:bg-black/40">
            <ArrowLeft className="size-4" aria-hidden /> Back to website
          </Link>
          <div>
            <p className="eyebrow [--eyebrow-color:var(--on-image)]">{gym.name}</p>
            <h2 className="display mt-2 text-3xl leading-tight sm:text-4xl lg:mt-4 lg:text-6xl">
              <Highlight text={brand.tagline} word="Manage smart." onImage />
            </h2>
            <p className="mt-4 hidden max-w-md text-on-image-muted lg:block">{brand.description}</p>
          </div>
        </div>
      </aside>

      <main className="relative -mt-8 min-h-[calc(100dvh-12rem)] rounded-t-[2rem] bg-bg px-5 pb-10 pt-8 shadow-[0_-12px_32px_rgb(0_0_0/0.18)] sm:px-10 lg:mt-0 lg:grid lg:min-h-dvh lg:place-items-center lg:rounded-none lg:px-8 lg:py-10 lg:shadow-none">
        <div className="absolute right-4 top-4 lg:right-6 lg:top-6">
          <ThemeToggle />
        </div>
        <div className="mx-auto w-full max-w-sm">
          <h1 className="display text-3xl sm:text-4xl">{title}</h1>
          <p className="mb-6 mt-1.5 text-fg-muted">{subtitle}</p>
          {children}
          {footer && <div className="mt-6 text-center text-xs text-fg-muted">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
