import type { Metadata } from "next";
import HeroSlideshow from "@/components/HeroSlideshow";
import HeroSearch from "@/components/HeroSearch";
import HeroQuickLinks from "@/components/HeroQuickLinks";
import CTAButtons from "@/components/CTAButtons";
import TrustBar from "@/components/TrustBar";
import FeesBand from "@/components/FeesBand";
import { TARGET_SUBURBS } from "@/lib/constants";

/**
 * TEMPORARY test page: the homepage hero with the background video swapped
 * for HeroSlideshow (six photos, crossfade + slow zoom/pan), so Mohammed can
 * compare before anything changes on the real homepage. Not linked anywhere,
 * not in the sitemap, noindex. Delete this route (and HeroSlideshow if it
 * isn't adopted) once a decision is made.
 *
 * The section, overlay and content below are copied from src/app/page.tsx
 * so the text, search bar and quick links match the live hero exactly;
 * see the comments there for why the sizes are what they are.
 */
export const metadata: Metadata = {
  title: "Hero Preview",
  robots: { index: false, follow: false },
};

export default function HeroPreviewPage() {
  return (
    <div>
      <section className="relative overflow-hidden flex flex-col min-h-109.25 -mt-14.25 min-[430px]:min-h-102.25 min-[430px]:-mt-7.25 sm:min-h-113.25 sm:-mt-8.25 lg:h-[clamp(560px,calc(100svh_-_72px),900px)] lg:mt-0">
        <HeroSlideshow />
        <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/72 to-black/55" />

        <div className="relative flex-1 w-full mx-auto max-w-6xl px-4 pt-20 pb-10 min-[430px]:pt-13 sm:pt-16 lg:py-0 flex flex-col items-center justify-center text-center text-white">
          <p className="text-shadow-hero text-brand-gold text-xs sm:text-sm uppercase tracking-[0.2em] font-medium">
            Home7 Real Estate
          </p>
          <h1 className="text-shadow-hero mt-3 font-display text-4xl sm:text-5xl lg:text-6xl text-white">
            Real Estate Agents in <span className="text-brand-gold">Liverpool</span>
          </h1>
          <p className="text-shadow-hero mt-3 text-slate-200 max-w-2xl text-lg">
            Your local property experts across {TARGET_SUBURBS.slice(0, 4).join(", ")} and
            beyond. Buying, selling, renting and property management.
          </p>

          <div className="mt-8 w-full">
            <HeroSearch />
          </div>

          <div className="mt-6">
            <HeroQuickLinks />
          </div>
        </div>
      </section>

      <CTAButtons />
      <TrustBar />
      <FeesBand />
    </div>
  );
}
