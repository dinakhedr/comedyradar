"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SearchIcon } from "@/components/icons";
import { ITEM_LABELS, itemHref, type FoundItem, type Period } from "@/lib/insights";

/**
 * Small search box beside the INSIGHTS title: open the Insights of one comedian,
 * group, tour or show (part 5). Keeps the chosen period.
 */
export function FindBox() {
  const sp = useSearchParams();
  const keep = ["period", "from", "to"].flatMap((k) => (sp.get(k) ? [[k, sp.get(k)!] as const] : []));
  return <FindForm q={sp.get("q") ?? ""} keep={keep} />;
}

export function FindForm({ q = "", keep = [] }: { q?: string; keep?: (readonly [string, string])[] }) {
  return (
    <form action="/admin/insights" role="search" className="relative w-full max-w-64">
      {keep.map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor="insights-q" className="sr-only">
        See one comedian, group, tour or show
      </label>
      <input
        id="insights-q"
        name="q"
        defaultValue={q}
        placeholder="Comedian, group, tour or show"
        className="h-10 w-full rounded-full border-2 border-radar-purple/15 bg-white pr-11 pl-4 text-sm font-bold placeholder:font-normal placeholder:text-radar-purple/50 focus:border-radar-purple/50 focus:outline-none"
      />
      <button type="submit" aria-label="Search" title="Search" className="absolute top-0 right-0 flex size-10 items-center justify-center rounded-full text-radar-purple hover:text-laugh-pink">
        <SearchIcon size={18} />
      </button>
    </form>
  );
}

/** What the search found, shown under the title only after a search. */
export function FoundItems({ q, found, period }: { q: string; found: FoundItem[] | null; period: Period }) {
  if (!found) return null;
  if (found.length === 0) return <p className="text-sm font-bold text-radar-purple/75">Nothing found for &quot;{q}&quot;.</p>;
  return (
    <ul className="flex flex-wrap gap-2" aria-label={`Results for ${q}`}>
      {found.map((f) => (
        <li key={`${f.kind}-${f.slug}`}>
          <Link
            href={itemHref(f.kind, f.slug, period)}
            className="flex min-h-11 items-center gap-2 rounded-full border-2 border-radar-purple/15 bg-white px-4 text-sm font-bold hover:border-radar-purple/40"
          >
            <span className="rounded-full bg-lavender px-2 py-0.5 text-[11px] font-extrabold uppercase">{ITEM_LABELS[f.kind]}</span>
            {f.name}
            {f.note && <span className="text-radar-purple/60">· {f.note}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
