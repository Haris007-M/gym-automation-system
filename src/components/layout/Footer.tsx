import Link from "next/link";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { brand, contact, footer, navLinks, programs, socials } from "@/config/site-data";
import { getGym } from "@/lib/gym";
import { Logo } from "@/components/ui/Logo";

const heading = "display text-base text-fg";

export async function Footer() {
  const gym = await getGym();
  return (
    <footer id="contact" className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-page gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
        <div className="space-y-4">
          <Logo name={gym.name} />
          <p className="max-w-xs text-sm text-fg-muted">{brand.description}</p>
          <ul className="flex flex-wrap gap-2" aria-label="Social media">
            {socials.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-fg/25 px-3 py-1.5 text-xs font-semibold hover:border-accent hover:text-accent-text"
                >
                  {s.label} <ArrowUpRight className="size-3" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Footer">
          <h2 className={heading}>Explore</h2>
          <ul className="mt-4 space-y-2 text-sm text-fg-muted">
            {navLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-accent-text">{l.label}</Link>
              </li>
            ))}
            <li><Link href="/login" className="hover:text-accent-text">Member login</Link></li>
          </ul>
        </nav>

        <div>
          <h2 className={heading}>Programs</h2>
          <ul className="mt-4 space-y-2 text-sm text-fg-muted">
            {programs.map((p) => (
              <li key={p.title}>
                <Link href="/#programs" className="hover:text-accent-text">{p.title}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className={heading}>Visit us</h2>
          <ul className="mt-4 space-y-3 text-sm text-fg-muted">
            <li className="flex items-center gap-3"><Phone className="size-4 shrink-0 text-accent-text dark:text-accent" aria-hidden /> {gym.phone}</li>
            <li className="flex items-center gap-3 break-all"><Mail className="size-4 shrink-0 text-accent-text dark:text-accent" aria-hidden /> {gym.email}</li>
            <li className="flex items-center gap-3"><MapPin className="size-4 shrink-0 text-accent-text dark:text-accent" aria-hidden /> {gym.address}</li>
            <li className="flex items-center gap-3"><Clock className="size-4 shrink-0 text-accent-text dark:text-accent" aria-hidden /> {contact.hours}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-page px-4 py-5 text-center text-xs text-fg-muted sm:px-6 sm:text-left">
          © {new Date().getFullYear()} {gym.name}. {footer.rights} {footer.note}
        </p>
      </div>
    </footer>
  );
}
