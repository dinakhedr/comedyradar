import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GroupsListing, GroupsListingSkeleton } from "@/components/groups/groups-listing";
import { NewsletterBand } from "@/components/newsletter-band";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageOpenGraph } from "@/lib/seo";

const title = "Comedy and improv groups in Egypt: next shows";
const description =
  "Comedy groups and improv troupes on Comedy Radar: who is in each group and their next shows and tours, with dates, venues and ticket links.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/groups" },
  openGraph: pageOpenGraph("groups", title, description, "/groups"),
};

/** All groups (docs/website-spec.md, 7.4). */
export default function GroupsPage({ searchParams }: PageProps<"/groups">) {
  return (
    <>
      <SiteHeader />
      <main>
        <nav aria-label="Breadcrumb" className="mx-auto max-w-[1280px] px-[18px] pt-1 pb-3 text-small text-lavender-text md:px-8 md:pt-2 md:pb-4">
          <Link href="/" className="hover:text-white">
            Home
          </Link>{" "}
          <span aria-hidden="true">›</span> <span className="font-bold text-white">Groups</span>
        </nav>
        <Suspense fallback={<GroupsListingSkeleton />}>
          <GroupsListing searchParams={searchParams} />
        </Suspense>
        <NewsletterBand />
      </main>
      <SiteFooter />
    </>
  );
}
