import { getGym } from "@/lib/gym";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { HeroSlider, StatsBar } from "@/components/landing/HeroSlider";
import { About, CtaBanner, Features, Gallery, Highlights, Packages, Programs, Testimonials } from "@/components/landing/Sections";
import { Schedule } from "@/components/landing/Schedule";

export default async function HomePage() {
  const gym = await getGym();
  return (
    <>
      <Navbar gymName={gym.name} />
      <main>
        <HeroSlider />
        <StatsBar />
        <Highlights />
        <Programs />
        <About />
        <Schedule />
        <Features />
        <Packages />
        <Testimonials />
        <Gallery />
        <CtaBanner />
      </main>
      <Footer />
    </>
  );
}
