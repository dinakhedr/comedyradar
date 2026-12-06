import Link from "next/link";
import { card } from "@/components/dashboard/ui";
import { showRate, type TopLists, type TopPage, type TopShow } from "@/lib/insights";

const heading = "text-heading font-extrabold";
const n = (v: number) => v.toLocaleString("en");
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" });
const link = "font-bold underline decoration-radar-purple/25 underline-offset-2 hover:decoration-radar-purple";

function PageList({ id, title, rows, base, empty }: { id: string; title: string; rows: TopPage[]; base: string; empty: string }) {
  return (
    <section aria-labelledby={id} className={`${card} flex flex-col gap-3`}>
      <h2 id={id} className={heading}>
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-radar-purple/75">{empty}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-lavender text-left text-xs font-extrabold text-radar-plum">
              <th scope="col" className="w-6 py-1.5">#</th>
              <th scope="col" className="py-1.5">Name</th>
              <th scope="col" className="py-1.5 pl-4 text-right">Views</th>
              <th scope="col" className="py-1.5 pl-4 text-right" title="Unique visitors each day, added up">People</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.slug} className="border-b border-lavender last:border-0">
                <td className="py-2 font-bold text-radar-purple/60">{i + 1}</td>
                <td className="max-w-0 py-2 pr-2">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Link href={`${base}/${r.slug}`} className={`${link} truncate`} target="_blank">
                      {r.name}
                    </Link>
                    {r.club && <span className="shrink-0 rounded-full bg-[#2EC4B6] px-1.5 py-0.5 text-[10px] font-extrabold text-radar-purple">CLUB</span>}
                  </span>
                </td>
                <td className="py-2 text-right font-extrabold">{n(r.views)}</td>
                <td className="py-2 text-right">{n(r.people)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function ShowTable({ id, title, rows, note }: { id: string; title: string; rows: TopShow[]; note: string }) {
  return (
    <section aria-labelledby={id} className={`${card} flex flex-col gap-3`}>
      <h2 id={id} className={heading}>
        {title}
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-radar-purple/75">No show views in this period.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b-2 border-lavender text-left text-xs font-extrabold text-radar-plum">
                <th scope="col" className="w-6 py-1.5">#</th>
                <th scope="col" className="py-1.5">Show</th>
                <th scope="col" className="py-1.5 pl-4">Date</th>
                <th scope="col" className="py-1.5 pl-4 text-right">Views</th>
                <th scope="col" className="py-1.5 pl-4 text-right" title="Unique visitors each day, added up">People</th>
                <th scope="col" className="py-1.5 pl-4 text-right">Ticket clicks</th>
                <th scope="col" className="py-1.5 pl-4 text-right">Click rate</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => {
                const rate = showRate(s);
                return (
                  <tr key={s.slug} className="border-b border-lavender last:border-0">
                    <td className="py-2 font-bold text-radar-purple/60">{i + 1}</td>
                    <td className="max-w-[18rem] truncate py-2 pr-2">
                      <Link href={`/shows/${s.slug}`} className={link} target="_blank">
                        {s.title}
                      </Link>
                    </td>
                    <td className="py-2 pl-4 whitespace-nowrap">{date(s.starts_at)}</td>
                    <td className="py-2 text-right font-extrabold">{n(s.views)}</td>
                    <td className="py-2 text-right">{n(s.people)}</td>
                    <td className="py-2 text-right font-extrabold">{n(s.clicks)}</td>
                    <td className="py-2 text-right">{rate === null ? "–" : `${rate}%`}</td>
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
export function TopListsSection({ top }: { top: TopLists | null }) {
  if (!top) return <p className={card}>The top lists could not be loaded. Please reload the page.</p>;
  return (
    <>
      <div className="flex flex-col gap-6">
        <ShowTable id="top-shows" title="Most viewed shows" rows={top.shows} note="People are counted since 6 Dec 2026." />
        <ShowTable id="top-clicks" title="Most ticket clicks" rows={top.clicks} note="Click rate = ticket clicks per show page view." />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <PageList id="top-comedians" title="Most viewed comedians" rows={top.comedians} base="/comedians" empty="No comedian page views in this period." />
        <PageList id="top-groups" title="Most viewed groups and clubs" rows={top.groups} base="/groups" empty="No group page views in this period." />
        <PageList id="top-tours" title="Most viewed tours" rows={top.tours} base="/tours" empty="No tour page views in this period." />
      </div>
    </>
  );
}
