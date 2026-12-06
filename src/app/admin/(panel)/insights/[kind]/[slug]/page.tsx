import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { NumbersAndChart, WhereAndHow } from "@/components/admin/insights/sections";
import { ShowTable } from "@/components/admin/insights/top-lists";
import { card } from "@/components/dashboard/ui";
import { ChevronLeft, ExternalIcon } from "@/components/icons";
import { getItemInsights } from "@/lib/data/admin";
import { cairoToday, dayLabel, isItemKind, ITEM_LABELS, parsePeriod, PEOPLE_SINCE, periodRange, PUBLIC_BASE } from "@/lib/insights";

export const metadata: Metadata = { title: "Insights" };

const COVERS: Record<string, string> = {
  comedian: "Their page and every show they perform in.",
  group: "The group's page and every show it performs in.",
  tour: "The tour page and all its dates.",
  show: "The show page and its Get tickets clicks.",
};

async function Content({ params, searchParams }: PageProps<"/admin/insights/[kind]/[slug]">) {
  await connection();
  const [{ kind, slug: rawSlug }, sp] = await Promise.all([params, searchParams]);
  if (!isItemKind(kind)) notFound();
  const slug = decodeURIComponent(rawSlug);
  const period = parsePeriod(sp.period);
  const r = periodRange(period, cairoToday());
  const item = await getItemInsights(kind, slug, r);
  if (!item) notFound();
  const base = `/admin/insights/${kind}/${encodeURIComponent(slug)}`;
  const date = item.extra?.starts_at
    ? new Date(item.extra.starts_at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" })
    : null;

  return (
    <>
      <header className="flex flex-col gap-2">
        <Link href={period === "30" ? "/admin/insights" : `/admin/insights?period=${period}`} className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-bold underline">
          <ChevronLeft size={16} />
          All insights
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-laugh-pink px-2.5 py-1 text-xs font-extrabold tracking-wider text-white uppercase">{ITEM_LABELS[item.kind]}</span>
          {item.extra?.club && <span className="rounded-full bg-[#2EC4B6] px-2.5 py-1 text-xs font-extrabold text-radar-purple">CLUB</span>}
          {date && <span className="text-sm font-bold text-radar-purple/75">{date}</span>}
        </div>
        <h1 className="font-display text-[30px] leading-tight uppercase md:text-[40px]">{item.name}</h1>
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-radar-purple/75">
          <span>Counts: {COVERS[item.kind]}</span>
          <Link href={`${PUBLIC_BASE[item.kind]}/${item.slug}`} target="_blank" className="inline-flex items-center gap-1 font-bold text-radar-purple underline">
            Public page
            <ExternalIcon size={14} />
          </Link>
        </p>
      </header>
      <NumbersAndChart
        period={period}
        r={r}
        cur={item.daily}
        prev={item.prev}
        base={base}
        chartNote="Hover a day to see its numbers. Yellow dots are this item's show days. Your own visits are never counted."
      />
      <WhereAndHow mix={item.breakdown} since={r.from < PEOPLE_SINCE ? dayLabel(PEOPLE_SINCE) : null} title="How people found this page" />
      {item.kind !== "show" && (
        <ShowTable
          id="item-shows"
          title="Shows"
          rows={item.shows}
          period={period}
          empty="No shows with views in this period and no upcoming shows."
          note="Newest first: upcoming shows, and past shows that had views or ticket clicks in this period."
        />
      )}
    </>
  );
}

/** Super admin Insights for one comedian, group, tour or show (visitor insights part 5). */
export default function ItemInsightsPage(props: PageProps<"/admin/insights/[kind]/[slug]">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} aria-busy="true" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
