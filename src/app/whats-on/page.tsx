import type { Metadata } from "next";
import { Suspense } from "react";
import { WhatsOnFeatured, WhatsOnFeaturedSkeleton } from "@/components/whats-on/featured";
import { WhatsOnHero } from "@/components/whats-on/hero";
import { WhatsOnNewsletter } from "@/components/whats-on/newsletter";
import { WhatsOnShortcuts, WhatsOnShortcutsSkeleton } from "@/components/whats-on/shortcuts";
import { CalendarIcon, GlobeIcon } from "@/components/icons";
import Link from "next/link";

const title = "What's on";
const description = "Comedy Radar shortcuts: featured shows, the shows calendar, this week and the coming months, comedians, clubs and venues.";

/**
 * The page linked from the @comedy_radar Instagram bio, in place of Linktree
 * (Dina, 2026-12-20, canvas "Chosen: F with your edits"). It is not linked from the
 * site's menus and stays out of search results and the sitemap.
 */
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/whats-on" },
  robots: { index: false, follow: true },
};

export default function WhatsOnPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col bg-[radial-gradient(ellipse_90%_420px_at_50%_0%,#4A1470_0%,#2B0B4F_70%)]">
      <WhatsOnHero />
      <div className="flex flex-col gap-[18px] pt-4 pb-5">
        <Suspense fallback={<WhatsOnFeaturedSkeleton />}>
          <WhatsOnFeatured />
        </Suspense>
        <div className="px-[22px]">
          <Link
            href="/shows/calendar"
            className="group flex min-h-[108px] items-center justify-center gap-3.5 rounded-[26px] bg-spotlight-yellow text-radar-purple shadow-[0_10px_24px_rgba(0,0,0,0.3)] transition-transform hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <CalendarIcon size={48} />
            <span className="font-display text-[21px] uppercase tracking-[0.03em]">Show full calendar</span>
          </Link>
        </div>
        <div className="px-[22px]">
          <Suspense fallback={<WhatsOnShortcutsSkeleton />}>
            <WhatsOnShortcuts />
          </Suspense>
        </div>
        <div className="px-[22px]">
          <WhatsOnNewsletter />
        </div>
      </div>
      <footer className="mt-auto flex justify-center px-[22px] pb-8">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-small font-bold text-lavender-text hover:text-spotlight-yellow">
          <GlobeIcon size={18} />
          Visit comedyradar.net
        </Link>
      </footer>
    </main>
  );
}
