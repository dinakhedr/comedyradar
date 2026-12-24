import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NewsletterBand } from "@/components/newsletter-band";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { VenuesListing, VenuesListingSkeleton } from "@/components/venues/venues-listing";
import { pageOpenGraph } from "@/lib/seo";

const title = "Comedy venues in Egypt: shows and directions";
const description =
  "Where stand-up comedy happens: every venue on Comedy Radar, its area and its upcoming shows, with dates, directions and ticket links.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/venues" },
  openGraph: pageOpenGraph("venues", title, description, "/venues"),
};

/** All published venues, with a city filter (spec section 4, /venues). */
export default function VenuesPage({ searchParams }: PageProps<"/venues">) {
  return (
    <>
      <SiteHeader />
      <main>
        <nav aria-label="Breadcrumb" className="mx-auto max-w-[1280px] px-[18px] pt-1 pb-3 text-small text-lavender-text md:px-8 md:pt-2 md:pb-4">
          <Link href="/" className="hover:text-white">
            Home
          </Link>{" "}
          <span aria-hidden="true">›</span> <span className="font-bold text-white">Venues</span>
        </nav>
        <Suspense fallback={<VenuesListingSkeleton />}>
          <VenuesListing searchParams={searchParams} />
        </Suspense>
        <NewsletterBand />
      </main>
      <SiteFooter />
    </>
  );
}
