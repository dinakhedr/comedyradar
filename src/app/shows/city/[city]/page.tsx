import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NewsletterBand } from "@/components/newsletter-band";
import { findCity, ShowsListing, ShowsListingSkeleton } from "@/components/shows/shows-listing";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { breadcrumbJsonLd, jsonLdHtml, pageOpenGraph, fitTitle, clipText } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/shows/city/[city]">): Promise<Metadata> {
  const city = await findCity((await params).city);
  if (!city) return { title: "City not found" };
  // Words people search for ("stand-up comedy in Cairo") lead the title (SEO task, 2026-12-18).
  // Kept to about 60 characters with " | Comedy Radar" (2026-12-24).
  const title = fitTitle(
    `Stand-up comedy in ${city.name}: shows and tickets`,
    `Stand-up comedy shows in ${city.name}`,
    `Stand-up comedy in ${city.name}`,
  );
  const description = clipText(
    `Every upcoming stand-up comedy show in ${city.name}, ${city.country_name}: dates, venues, comedians and ticket links, all in one place on Comedy Radar.`,
  );
  return {
    title,
    description,
    alternates: { canonical: `/shows/city/${city.slug}` },
    openGraph: pageOpenGraph("shows", title, description, `/shows/city/${city.slug}`),
  };
}

/** Shows in one city: the All shows page with the city filter preset (spec 7.1). */
export default function CityShowsPage({ params, searchParams }: PageProps<"/shows/city/[city]">) {
  return (
    <>
      <SiteHeader />
      <main>
        <Suspense fallback={<ShowsListingSkeleton />}>
          <CityShows params={params} searchParams={searchParams} />
        </Suspense>
        <NewsletterBand />
      </main>
      <SiteFooter city={params.then((p) => p.city)} />
    </>
  );
}

async function CityShows({ params, searchParams }: Pick<PageProps<"/shows/city/[city]">, "params" | "searchParams">) {
  const city = await findCity((await params).city);
  if (!city) notFound();
  const crumbs = breadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Shows", path: "/shows" },
    { name: city.name, path: `/shows/city/${city.slug}` },
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(crumbs) }} />
      <nav aria-label="Breadcrumb" className="mx-auto max-w-[1280px] px-[18px] pt-1 pb-3 text-small text-lavender-text md:px-8 md:pt-2 md:pb-4">
        <Link href="/" className="hover:text-white">
          Home
        </Link>{" "}
        <span aria-hidden="true">›</span>{" "}
        <Link href="/shows" className="hover:text-white">
          Shows
        </Link>{" "}
        <span aria-hidden="true">›</span> <span className="font-bold text-white">{city.name}</span>
      </nav>
      <ShowsListing searchParams={searchParams} city={city} />
    </>
  );
}
