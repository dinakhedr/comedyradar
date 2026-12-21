import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { card } from "@/components/dashboard/ui";
import { SocialHighlight } from "@/components/admin/social-highlight";
import { SocialImages } from "@/components/admin/social-images";
import { SocialShow } from "@/components/admin/social-show";
import { SocialMilestone } from "@/components/admin/social-milestone";
import { SocialTour } from "@/components/admin/social-tour";
import { SocialVenueLogo } from "@/components/admin/social-venue-logo";
import { getMilestoneCounts, getSocialComedians, getSocialShows, getSocialTours } from "@/lib/data/admin";
import { currentMonth } from "@/lib/social/highlight";
import { isMilestoneType } from "@/lib/social/milestone";
import { isTourDesign } from "@/lib/social/tour-post";
import { getCities } from "@/lib/data/home";

export const metadata: Metadata = { title: "Social images" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

type Tab = "feature" | "show" | "tour" | "venue" | "milestone" | "highlight";
// Old links used ?tab=solo (renamed to Show, 2026-11-30).
const isShowTab = (v: string) => v === "show" || v === "solo";
const tabOf = (v: string): Tab => (isShowTab(v) ? "show" : v === "tour" ? "tour" : v === "venue" ? "venue" : v === "milestone" ? "milestone" : v === "highlight" ? "highlight" : "feature");
const TABS: { value: Tab; label: string; href: string; intro: string }[] = [
  { value: "feature", label: "Comedian feature", href: "/admin/social", intro: "Pick a comedian to make the Comedian Feature post for Instagram (1080 × 1350)." },
  { value: "show", label: "Show", href: "/admin/social?tab=show", intro: "Pick a show (a comedian, or a club with its lineup) to make the Show post for Instagram (1080 × 1350)." },
  { value: "tour", label: "Tour", href: "/admin/social?tab=tour", intro: "Pick a tour and the dates to announce, to make the Tour post for Instagram (1080 × 1350)." },
  { value: "venue", label: "Venue logo", href: "/admin/social?tab=venue", intro: "Make a square ticket logo (1080 × 1080) for a venue that has no logo of its own." },
  { value: "milestone", label: "Milestones", href: "/admin/social?tab=milestone", intro: "Celebrate a milestone on Instagram (1080 × 1350): pick a type, check the number, download the card and copy the caption." },
  { value: "highlight", label: "Highlight covers", href: "/admin/social?tab=highlight", intro: "Pick a month and year to make the Instagram highlight cover (1080 × 1080). Instagram shows it as a circle." },
];

async function Content({ searchParams }: { searchParams: PageProps<"/admin/social">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const tab = tabOf(one(sp.tab));
  if (tab === "venue") return <SocialVenueLogo cities={await getCities()} />;
  if (tab === "milestone") {
    const type = one(sp.type);
    return <SocialMilestone counts={await getMilestoneCounts()} initialType={isMilestoneType(type) ? type : "comedians"} />;
  }
  if (tab === "highlight") return <SocialHighlight now={currentMonth()} />;
  if (tab === "tour") {
    const tours = await getSocialTours();
    const id = one(sp.tour);
    const design = one(sp.design);
    return <SocialTour tours={tours} initialId={tours.some((t) => t.id === id) ? id : ""} initialDesign={isTourDesign(design) ? design : "a"} />;
  }
  if (tab === "show") {
    const shows = await getSocialShows();
    const id = one(sp.show);
    return <SocialShow shows={shows} initialId={shows.some((s) => s.id === id) ? id : ""} />;
  }
  const comedians = await getSocialComedians();
  const slug = one(sp.slug);
  const initial = comedians.some((c) => c.slug === slug) ? slug : "";
  return <SocialImages comedians={comedians} initialSlug={initial} />;
}

async function Tabs({ searchParams }: { searchParams: PageProps<"/admin/social">["searchParams"] }) {
  const tab = tabOf(one((await searchParams).tab));
  const current = TABS.find((t) => t.value === tab)!;
  return (
    <>
      <p className="text-radar-purple/80">{current.intro}</p>
      <nav aria-label="Social image templates" className="-mx-1 flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={t.href}
            aria-current={t.value === tab ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-button px-3 text-[15px] font-extrabold ${t.value === tab ? "bg-stage-black text-white" : "bg-white hover:bg-lavender"}`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}

/** Social images (docs/social-templates.md): Instagram images made from the database. */
export default function AdminSocialPage({ searchParams }: PageProps<"/admin/social">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">SOCIAL IMAGES</h1>
        <Suspense fallback={<div className="h-[76px]" aria-hidden="true" />}>
          <Tabs searchParams={searchParams} />
        </Suspense>
      </div>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} aria-busy="true" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
