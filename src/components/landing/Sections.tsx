import Image from "next/image";
import Link from "next/link";
import { landing } from "@/config/site-data";
import type { SiteContent } from "@/config/website";
import type { Gym } from "@/lib/gym";
import type { PublicPackage } from "@/lib/packages";
import { formatMoney } from "@/lib/utils";
import { CommitForm } from "./CommitForm";
import { Enquire } from "./Enquire";
import { PinnedTrack } from "./PinnedTrack";
import { Barbell, longest, Title } from "./parts";

/** Full-screen photos: on an upright phone the photo is as tall as the screen, so it is drawn much wider than the screen. */
const FULL = "(orientation: portrait) 150vh, 100vw";

const vars = (v: Record<string, string | number>) => v as React.CSSProperties;

export function Hero({ content: t, claim }: { content: SiteContent["hero"]; claim: string }) {
  return (
    <section id="home" className="lp-hero lp-dark">
      <div className="lp-hero-pin">
        <div className="lp-hero-photos" data-count={t.images.length} style={vars({ "--n": t.images.length })} aria-hidden>
          {t.images.map(({ image }, i) => (
            <Image key={i} src={image} alt="" fill sizes={FULL} quality={70} preload={i === 0} fetchPriority={i === 0 ? "high" : "low"} loading={i === 0 ? undefined : "lazy"} style={vars({ "--i": i })} className="object-cover" />
          ))}
        </div>
        <h1 className="lp-hero-title" style={longest(t.lines)}>
          <span>{t.lines[0]} </span>
          {t.lines[1] && <span>{t.lines[1]}</span>}
        </h1>
        <div className="lp-hero-foot">
          <p>{t.text}</p>
          <div className="flex flex-wrap gap-2.5">
            <Enquire>{claim}</Enquire>
            <a href="#programs" className="lp-pill lp-pill-outline">{t.explore}</a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Ethos({ content: t }: { content: SiteContent["ethos"] }) {
  return (
    <section id="ethos" className="lp-light">
      <h2 className="lp-ethos">
        {t.text.split(" ").map((w, i) => (
          <span key={i} style={vars({ "--i": i })}>{w} </span>
        ))}
      </h2>
      <div className="lp-ethos-photo">
        <Image src={t.image} alt={t.alt} fill sizes={FULL} quality={75} className="object-cover" />
      </div>
    </section>
  );
}

/** Two balanced lines: "HIIT &" / "Strength". */
function twoLines(name: string) {
  const spaces = [...name].flatMap((c, i) => (c === " " ? [i] : []));
  if (!spaces.length) return [name];
  const at = spaces.reduce((best, i) => (Math.abs(i - name.length / 2) < Math.abs(best - name.length / 2) ? i : best));
  return [name.slice(0, at), name.slice(at + 1)];
}

export function Disciplines({ content: t, gymName }: { content: SiteContent["disciplines"]; gymName: string }) {
  return (
    <section id="programs" className="lp-disciplines lp-dark" style={vars({ "--n": t.items.length })}>
      <div className="lp-pin">
        <PinnedTrack>
          <div className="lp-panel lp-panel-intro">
            <Title lines={t.title} />
            <p className="max-w-sm opacity-70">{t.text}</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {t.items.map((d, i) => (
                <li key={i} className="lp-key" style={vars({ "--plate": `var(--plate-${d.color})` })}>{d.name}</li>
              ))}
            </ul>
          </div>
          {t.items.map((d, i) => {
            const ring = `${d.name} — ${d.kg} kg — ${gymName} — `.toUpperCase();
            return (
              <article key={i} className="lp-panel">
                <div className="lp-plate" style={vars({ "--plate": `var(--plate-${d.color})`, "--on-plate": `var(--on-${d.color})` })}>
                  {/* not lazy: a plate waiting beside the screen would start loading only once it is visible */}
                  <div className="lp-plate-photo">
                    <Image src={d.image} alt={d.alt} fill loading="eager" fetchPriority="low" sizes="(min-width: 900px) 50vw, 110vw" quality={70} style={{ objectPosition: `${d.focus}% 50%` }} className="object-cover" />
                  </div>
                  <svg viewBox="0 0 200 200" aria-hidden className="lp-plate-text">
                    <defs>
                      <path id={`ring-${i}`} d="M100,100 m-91,0 a91,91 0 1,1 182,0 a91,91 0 1,1 -182,0" />
                    </defs>
                    <text>
                      <textPath href={`#ring-${i}`} textLength="566" lengthAdjust="spacing">{ring.repeat(2)}</textPath>
                    </text>
                  </svg>
                  <span className="lp-plate-hole" aria-hidden />
                </div>
                <div className="lp-panel-text">
                  <h3 className="lp-title" style={longest(twoLines(d.name))}>
                    {twoLines(d.name).map((l, n) => (
                      <span key={n} className="block">{l} </span>
                    ))}
                  </h3>
                  <p className="opacity-75">{d.text}</p>
                  <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
                    {d.tags.map((tag, n) => (
                      <li key={n}>{tag}</li>
                    ))}
                  </ul>
                  <Enquire choice={{ train: d.name }}>{t.enquire} {d.name}</Enquire>
                </div>
              </article>
            );
          })}
        </PinnedTrack>
      </div>
    </section>
  );
}

/** Rolls like the counter of an old scoreboard while it scrolls into view. Without support it simply shows the number. */
function Counter({ before, value, after }: { before: string; value: string; after: string }) {
  return (
    <>
      <span className="sr-only">{before}{value}{after}</span>
      <span aria-hidden className="lp-counter">
        {before}
        {[...value].map((d, i) => {
          const steps = Number(d) + 10 * i; // digits further right spin further
          return (
            <span key={i} className="lp-digit">
              <span style={vars({ "--steps": steps })}>
                {Array.from({ length: steps + 1 }, (_, n) => (
                  <span key={n}>{n % 10}</span>
                ))}
              </span>
            </span>
          );
        })}
        <sup>{after}</sup>
      </span>
    </>
  );
}

export function Results({ content: t }: { content: SiteContent["results"] }) {
  return (
    <section id="results" className="lp-light lp-pad">
      <div className="lp-head">
        <Title lines={t.title} />
        <p>{t.text}</p>
      </div>
      <ul className="lp-results">
        {t.items.map((r, i) => (
          <li key={i}>
            <Counter {...r} />
            <p>{r.text}</p>
          </li>
        ))}
      </ul>
      {t.note && <p className="pt-5 text-xs opacity-70">{t.note}</p>}
    </section>
  );
}

export function Spaces({ content: t }: { content: SiteContent["spaces"] }) {
  return (
    <section id="spaces" className="lp-spaces lp-dark" style={vars({ "--n": t.items.length })}>
      <div className="lp-spaces-pin">
        <h2 className="lp-spaces-title">
          {t.title.map((l, i) => (
            <span key={i} className="block">{l} </span>
          ))}
        </h2>
        {t.items.map((s, i) => (
          <article key={i} className="lp-space" style={vars({ "--i": i })}>
            <Image src={s.image} alt={s.alt} fill sizes={FULL} quality={70} className="object-cover" />
            <ul aria-hidden className="lp-space-list">
              {t.items.map((o, n) => (
                <li key={n} className={o === s ? undefined : "opacity-50"}>{o.name}</li>
              ))}
            </ul>
            <div className="lp-space-text">
              <h3 className="lp-title">{s.name}</h3>
              <p>{s.text}</p>
            </div>
          </article>
        ))}
      </div>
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
export function Membership({ content: t, packages }: { content: SiteContent["membership"]; packages: PublicPackage[] }) {
  return (
    <section id="packages" className="lp-light lp-pad">
      <div className="lp-head">
        <Title lines={t.title} />
        <p>{t.text}</p>
      </div>
      {packages.length === 0 && <p className="border-t border-current py-8">{t.empty}</p>}
      <ul className="lp-plans">
        {packages.map((p, i) => {
          const extra = t.extras.find((e) => e.name.toLowerCase() === p.name.trim().toLowerCase());
          const perks = extra?.perks ?? (p.description ? [p.description] : []);
          return (
            <li key={p.name}>
              <Barbell plates={Math.min(4, i + 2)} className="w-28" />
              <div>
                <h3 className="lp-title">{p.name}</h3>
                <p className="mt-2">
                  <strong>{formatMoney(p.price)}</strong> <span className="opacity-70">{periodLabel(p.duration_days)}</span>
                </p>
                {extra?.badge && <p className="lp-badge">{extra.badge}</p>}
              </div>
              <ul className="lp-perks">
                {perks.map((perk, n) => (
                  <li key={n}>{perk}</li>
                ))}
              </ul>
              <Enquire tone="dark" choice={{ membership: p.name }}>{t.enquire} {p.name}</Enquire>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Marquee({ items }: { items: string[] }) {
  const half = Array.from({ length: Math.max(2, Math.ceil(8 / items.length)) }, () => items).flat(); // long enough for a wide screen
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined}>
      {half.map((m, i) => (
        <li key={i} aria-hidden={i >= items.length || undefined}>{m}</li>
      ))}
    </ul>
  );
  return (
    <div className="lp-marquee">
      {row(false)}
      {row(true)}
    </div>
  );
}

export function Commit({ site, gym, memberships }: { site: SiteContent; gym: Gym; memberships: string[] }) {
  const t = site.commit;
  return (
    <section id="contact" className="lp-dark lp-pad">
      <Title lines={t.title} />
      <div className="lp-commit">
        <div>
          <p className="max-w-md text-xl leading-snug">{t.text}</p>
          <ol className="lp-steps">
            {t.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <address className="mt-10 space-y-1 text-sm not-italic opacity-75">
            <p><a href={`tel:${gym.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">{gym.phone}</a></p>
            <p><a href={`mailto:${gym.email}`} className="break-all hover:underline">{gym.email}</a></p>
            <p>{gym.address}</p>
            <p>{site.general.hours}</p>
          </address>
        </div>
        <CommitForm
          memberships={memberships}
          disciplines={site.disciplines.items.map(({ name, color }) => ({ name, color }))}
          coaches={site.coaches.items.map(({ name, role }) => ({ name, role }))}
          claim={site.general.claim}
          sent={t.sent}
          privacy={t.privacy}
        />
      </div>
    </section>
  );
}

export function LandingFooter({ site, gymName }: { site: SiteContent; gymName: string }) {
  const size = Math.min(330, 1000 / (Math.max(4, gymName.length) * 0.68)); // fills the width for a short or a long name
  return (
    <footer className="lp-dark lp-footer">
      <nav aria-label="Footer">
        <ul>
          {Object.entries(site.menu).map(([id, label]) => (
            <li key={id}><a href={`#${id}`}>{label}</a></li>
          ))}
          <li><Link href="/login">{landing.login}</Link></li>
        </ul>
        <a href="#home">{landing.top}</a>
      </nav>
      <svg viewBox={`0 0 1000 ${size * 0.78}`} role="img" aria-label={gymName}>
        <text x="0" y={size * 0.74} fontSize={size} textLength="1000" lengthAdjust="spacingAndGlyphs">{gymName.toUpperCase()}</text>
      </svg>
      <div className="flex justify-between gap-4 text-xs opacity-60">
        <p>© {new Date().getFullYear()} {gymName}</p>
        <p>{site.general.tagline}</p>
      </div>
    </footer>
  );
}
