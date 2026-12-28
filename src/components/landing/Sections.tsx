import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Quote } from "lucide-react";
import { about, cta, features, gallery, highlights, packageExtras, packagesSection, programs, testimonials } from "@/config/site-data";
import { ButtonLink } from "@/components/ui/Button";
import { Highlight } from "@/components/ui/Highlight";
import { SectionHead } from "@/components/landing/SectionHead";
import { cn, formatMoney } from "@/lib/utils";
import { getPublicPackages } from "@/lib/packages";

const wrap = "mx-auto max-w-page px-4 py-14 sm:px-6 sm:py-20";

/** Round outline icons right under the banner. */
export function Highlights() {
  return (
    <section aria-label="Highlights" className="mx-auto max-w-page px-4 pt-14 sm:px-6 sm:pt-20">
      <ul className="flex flex-wrap justify-center gap-x-6 gap-y-8 sm:gap-x-10">
        {highlights.map(({ icon: Icon, label, text }) => (
          <li key={label} className="group flex w-36 flex-col items-center text-center sm:w-40">
            <span className="grid size-20 place-items-center rounded-full border border-fg/25 transition-colors group-hover:border-accent group-hover:bg-accent-soft sm:size-24">
              <Icon className="size-8 text-accent-text transition-transform group-hover:scale-110 dark:text-accent sm:size-9" aria-hidden />
            </span>
            <p className="mt-3 text-xs font-bold uppercase tracking-widest">{label}</p>
            <p className="mt-1 max-w-40 text-xs text-fg-muted">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Programs() {
  return (
    <section id="programs" className={wrap}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHead eyebrow="Our programs" title="Find the perfect fitness plan" highlight="fitness plan" text="From beginner to advanced, pick the training that fits your goals." className="max-w-xl" />
        <ButtonLink href="/#packages" variant="outline" className="uppercase">
          See packages <ArrowRight className="size-4" aria-hidden />
        </ButtonLink>
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 lg:grid-cols-4">
        {programs.map((p) => (
          <li key={p.title}>
            <Link href="/#schedule" className="group relative block aspect-[3/4] overflow-hidden rounded-card bg-neutral-900">
              <Image src={p.image} alt={p.alt} fill sizes="(min-width: 1024px) 25vw, 50vw" quality={70} className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
              <span className="absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-full bg-accent text-accent-fg transition-transform group-hover:rotate-45 sm:right-4 sm:top-4 sm:size-10">
                <ArrowUpRight className="size-4 sm:size-5" aria-hidden />
              </span>
              <span className="absolute inset-x-0 bottom-0 block p-3 text-on-image sm:p-5">
                <span className="display block text-lg leading-tight sm:text-2xl">{p.title}</span>
                <span className="mt-1 line-clamp-3 block text-xs text-on-image-muted sm:text-sm">{p.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function About() {
  return (
    <section className="bg-surface-2">
      <div className={cn(wrap, "grid items-center gap-10 lg:grid-cols-2 lg:gap-16")}>
        <div className="relative">
          <div className="accent-slash absolute -left-3 -top-3 h-16 w-40 sm:-left-6" aria-hidden />
          <div className="relative aspect-[4/5] overflow-hidden rounded-card">
            <Image src={about.image} alt={about.alt} fill sizes="(min-width: 1024px) 40vw, 100vw" quality={70} className="object-cover" />
          </div>
        </div>
        <div>
          <SectionHead eyebrow={about.eyebrow} title={about.title} highlight={about.highlight} text={about.text} />
          <ul className="mt-8 space-y-5">
            {about.bars.map((b) => (
              <li key={b.label}>
                <div className="flex justify-between text-sm font-semibold">
                  <span>{b.label}</span>
                  <span className="text-accent-text dark:text-accent">{b.value}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-border" role="presentation">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${b.value}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <ButtonLink href={about.cta.href} variant="accent" size="lg" className="mt-8 uppercase">
            {about.cta.label} <ArrowRight className="size-5" aria-hidden />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section id="features" className={wrap}>
      <SectionHead eyebrow="Smart membership" title="Everything your gym needs" highlight="gym" text="From the front desk to the owner's dashboard. Simple for every role." align="center" />
      <ul className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => (
          <li key={title} className="group rounded-card border border-border bg-surface p-4 shadow-card transition-colors hover:border-accent sm:p-6">
            <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-text dark:text-accent sm:size-12">
              <Icon className="size-5 sm:size-6" aria-hidden />
            </span>
            <h3 className="display mt-3 text-base leading-tight sm:mt-5 sm:text-xl">{title}</h3>
            <p className="mt-1.5 text-xs text-fg-muted sm:mt-2 sm:text-sm">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "per month", "per 3 months", "per year"; any other length is shown in days. */
const periodLabel = (days: number) => {
  if (days === 365 || days === 366) return "per year";
  if (days % 30 !== 0) return `for ${days} day${days === 1 ? "" : "s"}`;
  return days === 30 ? "per month" : `per ${days / 30} months`;
};

/** Prices come from the dashboard (Packages & pricing), so the website always shows what the front desk sells. */
export async function Packages() {
  const packages = (await getPublicPackages()).map((p) => {
    const extra = packageExtras[p.name];
    return { ...p, badge: extra?.badge, perks: extra?.perks ?? (p.description ? [p.description] : []) };
  });
  return (
    <section id="packages" className="bg-surface-2">
      <div className={wrap}>
        <SectionHead eyebrow="Packages" title="Choose your membership" highlight="membership" text={packagesSection.text} align="center" />
        {packages.length === 0 && <p className="mt-10 text-center text-fg-muted">{packagesSection.empty}</p>}
        <ul className="mt-10 grid gap-6 md:grid-cols-3">
          {packages.map((p) => (
            <li
              key={p.name}
              className={cn(
                "relative flex flex-col rounded-card border bg-surface p-7 shadow-card",
                p.badge ? "border-2 border-accent md:-translate-y-3" : "border-border",
              )}
            >
              {p.badge && (
                <span className="absolute -top-3 left-7 rounded-full bg-accent px-4 py-1 text-xs font-bold uppercase tracking-wider text-accent-fg">{p.badge}</span>
              )}
              <h3 className="display text-2xl">{p.name} plan</h3>
              <p className="mt-4">
                <span className="display block text-5xl">{formatMoney(p.price)}</span>
                <span className="mt-1 block text-sm text-fg-muted">{periodLabel(p.duration_days)}</span>
              </p>
              <ul className="mt-6 flex-1 space-y-3 border-t border-border pt-6 text-sm">
                {p.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-3">
                    <Check className="mt-0.5 size-4 shrink-0 text-accent-text dark:text-accent" aria-hidden />
                    {perk}
                  </li>
                ))}
              </ul>
              <ButtonLink href="/#contact" variant={p.badge ? "accent" : "outline"} size="lg" className="mt-8 w-full uppercase">
                Choose {p.name}
              </ButtonLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Shows only when real reviews were added in site-data.ts (see `testimonials`). */
export function Testimonials() {
  if (testimonials.length === 0) return null;
  return (
    <section className={wrap}>
      <SectionHead eyebrow="Real stories" title="What members say" highlight="say" align="center" />
      <ul className="mt-10 grid gap-4 md:grid-cols-3">
        {testimonials.map((t) => (
          <li key={t.name} className="glass rounded-card p-6">
            <Quote className="size-8 text-accent" aria-hidden />
            <p className="mt-3">{t.quote}</p>
            <p className="mt-4 font-semibold">{t.name}</p>
            <p className="text-sm text-fg-muted">{t.role}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Gallery() {
  return (
    <section aria-label={gallery.title} className="mx-auto max-w-page px-4 py-14 sm:px-6 sm:py-20">
      <div className="grid items-center gap-6 rounded-card border border-border bg-surface p-4 shadow-card lg:grid-cols-[14rem_1fr] lg:p-5">
        <div className="px-2 lg:px-3">
          <p className="eyebrow">{gallery.eyebrow}</p>
          <h2 className="display mt-2 text-3xl">{gallery.title}</h2>
          <p className="mt-1 text-sm text-fg-muted">{gallery.text}</p>
        </div>
        <ul className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] lg:grid lg:grid-cols-5 lg:overflow-visible">
          {gallery.images.map((g) => (
            <li key={g.src} className="relative aspect-[3/4] w-36 shrink-0 snap-start overflow-hidden rounded-2xl sm:w-44 lg:w-auto">
              <Image src={g.src} alt={g.alt} fill sizes="(min-width: 1024px) 14vw, 176px" quality={65} className="object-cover transition-transform duration-500 hover:scale-105" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function CtaBanner() {
  return (
    <section className="mx-auto max-w-page px-4 pb-14 sm:px-6 sm:pb-20">
      <div className="relative isolate overflow-hidden rounded-card bg-neutral-950 text-on-image">
        <Image src={cta.image} alt={cta.alt} fill sizes="(min-width: 1152px) 1100px, 100vw" quality={65} className="-z-10 object-cover object-[50%_40%]" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgb(8_8_8/0.95),rgb(8_8_8/0.7)_55%,rgb(8_8_8/0.35))]" />
        <div className="max-w-xl space-y-4 px-6 py-14 sm:px-12 sm:py-20">
          <p className="eyebrow [--eyebrow-color:var(--on-image)]">{cta.eyebrow}</p>
          <h2 className="display text-4xl sm:text-6xl">
            <Highlight text={cta.title} word={cta.highlight} onImage />
          </h2>
          <p className="text-on-image-muted">{cta.text}</p>
          <ButtonLink href={cta.cta.href} variant="accent" size="lg" className="mt-2 uppercase">
            {cta.cta.label} <ArrowRight className="size-5" aria-hidden />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
