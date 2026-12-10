import type { Metadata } from "next";
import { after, connection } from "next/server";
import { Suspense } from "react";
import { CountsSwitch } from "@/components/admin/insights/counts-switch";
import { GaSection, GaSectionLoading } from "@/components/admin/insights/ga-section";
import { gaIncludesAdmin } from "@/lib/ga";
import { FindBox, FindForm, FoundItems } from "@/components/admin/insights/find-item";
import { InstagramSection } from "@/components/admin/insights/instagram-section";
import { NumbersAndChart, WhereAndHow } from "@/components/admin/insights/sections";
import { TopListsSection } from "@/components/admin/insights/top-lists";
import { card } from "@/components/dashboard/ui";
import { findInsightItems, getAdminInsightsBreakdown, getAdminInsightsDaily, getAdminInsightsTop, getAdminInstagram, getAdminTicketSitesRange } from "@/lib/data/admin";
import { backfillDue } from "@/lib/instagram";
import { hasInstagramToday, instagramConnected, saveInstagramToday } from "@/lib/instagram-server";
import { cairoToday, dayLabel, parsePeriod, PEOPLE_SINCE, periodRange } from "@/lib/insights";

export const metadata: Metadata = { title: "Insights" };

async function Content({ searchParams }: { searchParams: PageProps<"/admin/insights">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const today = cairoToday();
  const period = parsePeriod(sp, today);
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 60) ?? "";
  const includeAdmin = gaIncludesAdmin(sp.ga);
  const r = periodRange(period, today);
  const connected = instagramConnected();
  const [cur, prev, mix, top, found, ig, igToday, sites] = await Promise.all([
    getAdminInsightsDaily(r.from, r.to),
    r.compare ? getAdminInsightsDaily(r.prevFrom, r.prevTo) : Promise.resolve(null),
    getAdminInsightsBreakdown(r.from, r.to),
    getAdminInsightsTop(r.from, r.to),
    q ? findInsightItems(q) : Promise.resolve(null),
    getAdminInstagram(r.from, r.to),
    connected ? hasInstagramToday() : Promise.resolve(true),
    getAdminTicketSitesRange(r.from, r.to),
  ]);
  // Back-up for the daily schedule: if today has no follower count yet, fetch it after the page is sent.
  // Also retry while the past month hasn't been rebuilt (at most every 10 minutes).
  const retryBackfill = connected && backfillDue(ig?.status ?? null);
  if (!igToday || retryBackfill) after(() => saveInstagramToday().then(() => undefined));
  if (!cur) return <p className={card}>The insights could not be loaded. Please reload the page.</p>;

  return (
    <>
      <FoundItems q={q} found={found} period={period} />
      <NumbersAndChart
        period={period}
        r={r}
        cur={cur}
        prev={prev}
        keep={includeAdmin ? { ga: "all" } : undefined}
        chartNote="Page views count comedian, group, show and tour pages. Hover a day to see its numbers. Your own visits are never counted."
      />
      <InstagramSection ig={ig} connected={connected} from={r.from} to={r.to} today={today} />
      <Suspense fallback={<GaSectionLoading />}>
        <GaSection from={r.from} to={r.to} period={period} includeAdmin={includeAdmin} />
      </Suspense>
      <WhereAndHow mix={mix} since={r.from < PEOPLE_SINCE ? dayLabel(PEOPLE_SINCE) : null} />
      <TopListsSection top={top} period={period} sites={sites} />
    </>
  );
}

/** Super admin Insights: main numbers and daily chart (part 2), sources, places and devices (part 3), top lists (part 4), find one item (part 5). */
export default function AdminInsightsPage({ searchParams }: PageProps<"/admin/insights">) {
  return (
    <div className="group flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">INSIGHTS</h1>
        <Suspense fallback={<FindForm />}>
          <FindBox />
        </Suspense>
        <div className="ml-auto">
          <CountsSwitch />
        </div>
      </div>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} aria-busy="true" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
