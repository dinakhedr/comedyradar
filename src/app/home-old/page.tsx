import type { Metadata } from "next";
import { Suspense } from "react";
import { ComediansToTrack } from "@/components/home/comedians-to-track";
import { ComingUp, ComingUpSkeleton } from "@/components/home/coming-up";
import { Hero } from "@/components/home/hero";
import { OnTour } from "@/components/home/on-tour";
import { SpotlightSection } from "@/components/home/spotlight-section";
import { VenuesRow } from "@/components/home/venues-row";
import { NewsletterBand } from "@/components/newsletter-band";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/**
 * The previous homepage (v2), kept as a draft at Dina's ask (2026-12-12).
 * Opens at /?version=oldhome (a rewrite in next.config.ts). Not indexed:
 * the real homepage is "/".
 */
export const metadata: Metadata = {
  title: { absolute: "Comedy Radar (previous homepage)" },
  robots: { index: false, follow: false },
  alternates: { canonical: "/" },
};

export default function OldHomePage({ searchParams }: PageProps<"/home-old">) {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <SpotlightSection />
        <Suspense fallback={<ComingUpSkeleton />}>
          <ComingUp searchParams={searchParams} />
        </Suspense>
        <OnTour />
        <ComediansToTrack />
        <VenuesRow />
        <NewsletterBand />
      </main>
      <SiteFooter />
    </>
  );
}
