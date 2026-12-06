import Link from "next/link";
import { card } from "@/components/dashboard/ui";
import { ExternalIcon } from "@/components/icons";
import { itemHref, PUBLIC_BASE, showRate, type ItemKind, type PeriodKey, type TopLists, type TopPage, type TopShow } from "@/lib/insights";

const heading = "text-heading font-extrabold";
const n = (v: number) => v.toLocaleString("en");
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" });
const link = "font-bold underline decoration-radar-purple/25 underline-offset-2 hover:decoration-radar-purple";

/** Name opens its Insights; the small arrow opens the public page in a new tab. */
function ItemLink({ kind, slug, name, period }: { kind: ItemKind; slug: string; name: string; period: PeriodKey }) {
  return (
    <>
      <Link href={itemHref(kind, slug, period)} className={`${link} min-w-0 break-words`}>
        {name}
      </Link>
      <Link
        href={`${PUBLIC_BASE[kind]}/${slug}`}
        target="_blank"
        aria-label={`Open the public page of ${name}`}
        title="Open the public page"
        className="mt-0.5 shrink-0 text-radar-purple/50 hover:text-radar-purple"
      >
        <ExternalIcon size={14} />
      </Link>
    </>
  );
}

function PageList({ id, title, rows, kind, empty, period }: { id: string; title: string; rows: TopPage[]; kind: ItemKind; empty: string; period: PeriodKey }) {
  return (
    <section aria-labelledby={id} className={`${card} flex flex-col gap-3`}>
      <h2 id={id} className={heading}>
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-radar-purple/75">{empty}</p>
      ) : (
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b-2 border-lavender text-left text-xs font-extrabold text-radar-plum">
              <th scope="col" className="w-7 py-1.5">#</th>
              <th scope="col" className="py-1.5">Name</th>
              <th scope="col" className="w-14 py-1.5 text-right">Views</th>
              <th scope="col" className="w-16 py-1.5 text-right" title="Unique visitors each day, added up">People</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.slug} className="border-b border-lavender last:border-0">
                <td className="py-2 align-top font-bold text-radar-purple/60">{i + 1}</td>
                <td className="py-2 pr-2">
                  <span className="flex min-w-0 flex-wrap items-start gap-1.5">
                    <ItemLink kind={kind} slug={r.slug} name={r.name} period={period} />
                    {r.club && <span className="shrink-0 rounded-full bg-[#2EC4B6] px-1.5 py-0.5 text-[10px] font-extrabold text-radar-purple">CLUB</span>}
                  </span>
                </td>
                <td className="py-2 text-right align-top font-extrabold">{n(r.views)}</td>
                <td className="py-2 text-right align-top">{n(r.people)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export function ShowTable({ id, title, rows, note, period, empty = "No show views in this period." }: { id: string; title: string; rows: TopShow[]; note: string; period: PeriodKey; empty?: string }) {
  return (
    <section aria-labelledby={id} className={`${card} flex flex-col gap-3`}>
      <h2 id={id} className={heading}>
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-radar-purple/75">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] table-fixed text-sm">
            <thead>
              <tr className="border-b-2 border-lavender text-left align-bottom text-xs font-extrabold text-radar-plum">
                <th scope="col" className="w-7 py-1.5">#</th>
                <th scope="col" className="py-1.5">Show</th>
                <th scope="col" className="w-24 py-1.5 pl-2">Date</th>
                <th scope="col" className="w-14 py-1.5 text-right">Views</th>
                <th scope="col" className="w-16 py-1.5 text-right" title="Unique visitors each day, added up">People</th>
                <th scope="col" className="w-[4.5rem] py-1.5 pl-2 text-right">Ticket clicks</th>
                <th scope="col" className="w-16 py-1.5 pl-2 text-right">Click rate</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => {
                const rate = showRate(s);
                return (
                  <tr key={s.slug} className="border-b border-lavender last:border-0">
                    <td className="py-2 align-top font-bold text-radar-purple/60">{i + 1}</td>
                    <td className="py-2 pr-2">
                      <span className="flex min-w-0 items-start gap-1.5">
                        <ItemLink kind="show" slug={s.slug} name={s.title} period={period} />
                      </span>
                    </td>
                    <td className="py-2 pl-2 align-top whitespace-nowrap">{date(s.starts_at)}</td>
                    <td className="py-2 text-right align-top font-extrabold">{n(s.views)}</td>
                    <td className="py-2 text-right align-top">{n(s.people)}</td>
                    <td className="py-2 text-right align-top font-extrabold">{n(s.clicks)}</td>
                    <td className="py-2 text-right align-top">{rate === null ? "–" : `${rate}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-radar-purple/75">{note}</p>
    </section>
  );
}

/** Part 4: most viewed pages and shows with most ticket clicks. */
export function TopListsSection({ top, period }: { top: TopLists | null; period: PeriodKey }) {
  if (!top) return <p className={card}>The top lists could not be loaded. Please reload the page.</p>;
  return (
    <>
      <div className="grid gap-6 xl:grid-cols-2">
        <ShowTable id="top-shows" title="Most viewed shows" period={period} rows={top.shows} note="People are counted since 6 Dec 2026." />
        <ShowTable id="top-clicks" title="Most ticket clicks" period={period} rows={top.clicks} note="Click rate = ticket clicks per show page view." />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <PageList id="top-comedians" title="Most viewed comedians" period={period} rows={top.comedians} kind="comedian" empty="No comedian page views in this period." />
        <PageList id="top-groups" title="Most viewed groups and clubs" period={period} rows={top.groups} kind="group" empty="No group page views in this period." />
        <PageList id="top-tours" title="Most viewed tours" period={period} rows={top.tours} kind="tour" empty="No tour page views in this period." />
      </div>
    </>
  );
}
