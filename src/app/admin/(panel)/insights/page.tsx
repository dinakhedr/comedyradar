import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { FindItem } from "@/components/admin/insights/find-item";
import { NumbersAndChart, WhereAndHow } from "@/components/admin/insights/sections";
import { TopListsSection } from "@/components/admin/insights/top-lists";
import { card } from "@/components/dashboard/ui";
import { findInsightItems, getAdminInsightsBreakdown, getAdminInsightsDaily, getAdminInsightsTop } from "@/lib/data/admin";
import { cairoToday, dayLabel, parsePeriod, PEOPLE_SINCE, periodRange } from "@/lib/insights";

export const metadata: Metadata = { title: "Insights" };

async function Content({ searchParams }: { searchParams: PageProps<"/admin/insights">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const period = parsePeriod(sp.period);
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 60) ?? "";
  const r = periodRange(period, cairoToday());
  const [cur, prev, mix, top, found] = await Promise.all([
    getAdminInsightsDaily(r.from, r.to),
    getAdminInsightsDaily(r.prevFrom, r.prevTo),
    getAdminInsightsBreakdown(r.from, r.to),
    getAdminInsightsTop(r.from, r.to),
    q ? findInsightItems(q) : Promise.resolve(null),
  ]);
  if (!cur) return <p className={card}>The insights could not be loaded. Please reload the page.</p>;

  return (
    <>
      <FindItem q={q} found={found} period={period} />
      <NumbersAndChart
        period={period}
        r={r}
        cur={cur}
        prev={prev}
        chartNote="Page views count comedian, group, show and tour pages. Hover a day to see its numbers. Your own visits are never counted."
      />
      <WhereAndHow mix={mix} since={r.from < PEOPLE_SINCE ? dayLabel(PEOPLE_SINCE) : null} />
      <TopListsSection top={top} period={period} />
    </>
  );
}

/** Super admin Insights: main numbers and daily chart (part 2), sources, places and devices (part 3), top lists (part 4), find one item (part 5). */
export default function AdminInsightsPage({ searchParams }: PageProps<"/admin/insights">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[32px] leading-none md:text-[44px]">INSIGHTS</h1>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} aria-busy="true" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
