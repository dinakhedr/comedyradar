import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NewsletterBand } from "@/components/newsletter-band";
import { ShowsCalendar, ShowsCalendarSkeleton } from "@/components/shows/shows-calendar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageOpenGraph } from "@/lib/seo";

const title = "Stand-up comedy shows calendar in Egypt";
const description = "This month's stand-up comedy shows on a calendar. Pick a day to see its shows, or filter by date, country, city or comedian.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/shows/calendar" },
  openGraph: pageOpenGraph("shows", title, description, "/shows/calendar"),
};

/** All shows, Calendar view (Dina, 2026-12-08). */
export default function ShowsCalendarPage({ searchParams }: PageProps<"/shows/calendar">) {
  return (
    <>
      <SiteHeader />
      <main>
        <nav aria-label="Breadcrumb" className="mx-auto max-w-[1280px] px-[18px] pt-1 pb-3 text-small text-lavender-text md:px-8 md:pt-2 md:pb-4">
          <Link href="/" className="hover:text-white">
            Home
          </Link>{" "}
          <span aria-hidden="true">›</span>{" "}
          <Link href="/shows" className="hover:text-white">
            Shows
          </Link>{" "}
          <span aria-hidden="true">›</span> <span className="font-bold text-white">Calendar</span>
        </nav>
        <Suspense fallback={<ShowsCalendarSkeleton />}>
          <ShowsCalendar searchParams={searchParams} />
        </Suspense>
        <NewsletterBand />
      </main>
      <SiteFooter />
    </>
  );
}
