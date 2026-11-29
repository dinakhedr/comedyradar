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
import { jsonLdHtml, pageOpenGraph, siteJsonLd } from "@/lib/seo";

const title = "Stand-up comedy in Cairo this month | Comedy Radar";
const description =
  "If it's live and it's funny, it's on the radar. Every stand-up show in Egypt, Egyptian comedians on tour and visiting comedians, in one place.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: pageOpenGraph("home", "Comedy Radar", description, "/"),
};

/** Homepage v2 (docs/website-spec.md, section 5). */
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      {/* Who we are, for search engines: Comedy Radar + its search box (spec 12). */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(siteJsonLd()) }} />
      <SiteHeader />
      <main>
        <Hero searchParams={searchParams} />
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
