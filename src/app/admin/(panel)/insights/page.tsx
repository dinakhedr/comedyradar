import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { DailyChart } from "@/components/admin/insights/daily-chart";
import { card } from "@/components/dashboard/ui";
import { getAdminInsightsDaily } from "@/lib/data/admin";
import {
  cairoToday,
  change,
  clickRate,
  dayLabel,
  fillDays,
  parsePeriod,
  PEOPLE_SINCE,
  periodRange,
  PERIODS,
  sumDays,
  type PeriodKey,
} from "@/lib/insights";

export const metadata: Metadata = { title: "Insights" };

type Change = ReturnType<typeof change>;

function Tile({ label, value, delta, note }: { label: string; value: string; delta: Change; note: string }) {
  return (
    <div className={`${card} flex flex-col gap-1`}>
      <span className="text-sm font-bold text-radar-purple/75">{label}</span>
      <span className="font-display text-[34px] leading-none md:text-[40px]">{value}</span>
      <span className="text-xs text-radar-purple/70">
        {delta && delta.value !== 0 && (
          <strong className={delta.value > 0 ? "text-[#157A3F]" : "text-[#D12A1F]"}>
            {delta.value > 0 ? "▲" : "▼"} {Math.abs(delta.value)}
            {delta.unit === "%" ? "%" : " pt"}{" "}
          </strong>
        )}
        {delta && delta.value === 0 && <strong>No change </strong>}
        {note}
      </span>
    </div>
  );
}

function PeriodChips({ active }: { active: PeriodKey }) {
  return (
    <nav aria-label="Period" className="flex flex-wrap gap-2">
      {PERIODS.map((p) => (
        <Link
          key={p.key}
          href={p.key === "30" ? "/admin/insights" : `/admin/insights?period=${p.key}`}
          aria-current={p.key === active ? "page" : undefined}
          className={`flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-extrabold ${
            p.key === active ? "border-radar-purple bg-radar-purple text-white" : "border-radar-purple/15 bg-white text-radar-purple hover:border-radar-purple/40"
          }`}
        >
          {p.label}
        </Link>
      ))}
    </nav>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin/insights">["searchParams"] }) {
  await connection();
  const period = parsePeriod((await searchParams).period);
  const r = periodRange(period, cairoToday());
  const [cur, prev] = await Promise.all([getAdminInsightsDaily(r.from, r.to), getAdminInsightsDaily(r.prevFrom, r.prevTo)]);
  if (!cur) return <p className={card}>The insights could not be loaded. Please reload the page.</p>;

  const days = fillDays(cur, r.from, r.to);
  const now = sumDays(days);
  const before = prev ? sumDays(fillDays(prev, r.prevFrom, r.prevTo)) : null;
  const rate = clickRate(now);
  const rateBefore = before ? clickRate(before) : null;
  const vs = `vs previous ${period === "year" ? `${r.length} days` : `${period} days`}`;
  // Unique people only exist from PEOPLE_SINCE, so a comparison before then would mislead.
  const peopleCompare = before && r.prevFrom >= PEOPLE_SINCE;

  return (
    <>
      <PeriodChips active={period} />
      <section aria-label="Main numbers" className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <Tile label="Page views" value={now.views.toLocaleString("en")} delta={before ? change(now.views, before.views) : null} note={vs} />
        <Tile
          label="People"
          value={now.people.toLocaleString("en")}
          delta={peopleCompare ? change(now.people, before.people) : null}
          note={r.from < PEOPLE_SINCE ? `Unique visitors each day, added up. Counted since ${dayLabel(PEOPLE_SINCE)}.` : `Unique visitors each day, added up. ${vs}`}
        />
        <Tile label="Ticket clicks" value={now.clicks.toLocaleString("en")} delta={before ? change(now.clicks, before.clicks) : null} note={vs} />
        <Tile
          label="Click rate"
          value={rate === null ? "–" : `${rate}%`}
          delta={change(rate, rateBefore, "points")}
          note="Show page views that led to a Get tickets click"
        />
      </section>
      <section aria-labelledby="per-day" className={`${card} flex flex-col gap-3`}>
        <h2 id="per-day" className="text-heading font-extrabold">
          Views and ticket clicks per day
        </h2>
        <DailyChart days={days} />
        <p className="text-sm text-radar-purple/75">
          Page views count comedian, group, show and tour pages. Hover a day to see its numbers. Your own visits are never counted.
        </p>
      </section>
    </>
  );
}

/** Super admin Insights (visitor insights part 2): main numbers and the daily chart. */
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
