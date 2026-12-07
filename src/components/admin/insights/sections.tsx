import Link from "next/link";
import { Bars } from "@/components/admin/insights/bars";
import { DailyChart } from "@/components/admin/insights/daily-chart";
import { card } from "@/components/dashboard/ui";
import { flagOf } from "@/lib/countries";
import {
  change,
  clickRate,
  countryName,
  dayLabel,
  DEVICE_LABELS,
  chartStart,
  fillDays,
  PEOPLE_SINCE,
  periodRange,
  PERIODS,
  SOURCE_LABELS,
  sumDays,
  type Breakdown,
  type DayRow,
  type PeriodKey,
} from "@/lib/insights";

/** Pieces of the super admin Insights pages, shared by the whole-site page and the one-item page. */

type Change = ReturnType<typeof change>;

export function Tile({ label, value, delta, note }: { label: string; value: string; delta: Change; note: string }) {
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

export function PeriodChips({ active, base = "/admin/insights" }: { active: PeriodKey; base?: string }) {
  return (
    <nav aria-label="Period" className="flex flex-wrap gap-2">
      {PERIODS.map((p) => (
        <Link
          key={p.key}
          href={p.key === "30" ? base : `${base}?period=${p.key}`}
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

/** Period buttons, the four tiles and the daily chart (parts 2 and 5). */
export function NumbersAndChart({
  period,
  r,
  cur,
  prev,
  base,
  chartNote,
}: {
  period: PeriodKey;
  r: ReturnType<typeof periodRange>;
  cur: DayRow[];
  prev: DayRow[] | null;
  base?: string;
  chartNote: string;
}) {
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
      <PeriodChips active={period} base={base} />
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
        <DailyChart days={days.filter((d) => d.day >= chartStart(r.from))} />
        <p className="text-sm text-radar-purple/75">
          {chartNote}
        </p>
      </section>
    </>
  );
}

const heading = "text-heading font-extrabold";

/** Part 3: how people found the site, where they are and their device. */
export function WhereAndHow({ mix, since, title = "How people found Comedy Radar" }: { mix: Breakdown | null; since: string | null; title?: string }) {
  if (!mix) return <p className={card}>Sources and places could not be loaded. Please reload the page.</p>;
  const total = mix.views;
  const none = "No visits with these details yet.";
  return (
    <>
      <section aria-labelledby="sources" className={`${card} flex flex-col gap-3`}>
        <h2 id="sources" className={heading}>
          {title}
        </h2>
        <Bars
          tone="pink"
          total={total}
          empty={none}
          rows={mix.sources.filter((s) => s.views > 0).map((s) => ({
            label: SOURCE_LABELS[s.key] ?? s.key,
            value: s.views,
            extra: `${(s.clicks ?? 0).toLocaleString("en")} ticket clicks`,
          }))}
        />
        <p className="text-sm text-radar-purple/75">
          Share of page views. &quot;Direct or unknown&quot; includes typed links and apps that hide where the visit came from.
          {since && ` Counted since ${since}.`}
        </p>
      </section>
      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="countries" className={`${card} flex flex-col gap-3`}>
          <h2 id="countries" className={heading}>
            Countries
          </h2>
          <Bars
            total={total}
            empty={none}
            rows={mix.countries.map((c) => ({ label: `${flagOf(c.key)} ${countryName(c.key)}`.trim(), value: c.views }))}
          />
        </section>
        <section aria-labelledby="cities" className={`${card} flex flex-col gap-3`}>
          <h2 id="cities" className={heading}>
            Cities
          </h2>
          <Bars
            total={total}
            empty="No city has 3 or more visits yet."
            rows={mix.cities.map((c) => ({ label: c.key, value: c.views, extra: countryName(c.country ?? "") }))}
          />
        </section>
        <section aria-labelledby="devices" className={`${card} flex flex-col gap-3`}>
          <h2 id="devices" className={heading}>
            Phone or computer
          </h2>
          <Bars total={total} empty={none} rows={mix.devices.map((d) => ({ label: DEVICE_LABELS[d.key] ?? d.key, value: d.views }))} />
          <p className="text-sm text-radar-purple/75">City and country are a rough guess from the internet connection, never an exact address.</p>
        </section>
      </div>
    </>
  );
}

