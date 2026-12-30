import { getGym } from "@/lib/gym";
import { getPublicPackages } from "@/lib/packages";
import { getSite } from "@/lib/website/load";
import { colorVars } from "@/config/website";
import { Coaches } from "@/components/landing/Coaches";
import { Header } from "@/components/landing/Header";
import { Commit, Disciplines, Ethos, Hero, LandingFooter, Marquee, Membership, Results, Spaces } from "@/components/landing/Sections";
import "@/components/landing/landing.css";

export default async function HomePage() {
  const [gym, packages, site] = await Promise.all([getGym(), getPublicPackages(), getSite()]);
  return (
    <div className="lp" style={colorVars(site.colors)}>
      <Header gymName={gym.name} claim={site.general.claim} links={site.menu} />
      <main>
        <Hero content={site.hero} claim={site.general.claim} />
        <Ethos content={site.ethos} />
        <Disciplines content={site.disciplines} gymName={gym.name} />
        <Results content={site.results} />
        <Coaches content={site.coaches} />
        <Spaces content={site.spaces} />
        <Membership content={site.membership} packages={packages} />
        <Marquee items={site.marquee.items} />
        <Commit site={site} gym={gym} memberships={packages.map((p) => p.name)} />
      </main>
      <LandingFooter site={site} gymName={gym.name} />
    </div>
  );
}
