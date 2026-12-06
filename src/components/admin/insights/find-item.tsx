import Link from "next/link";
import { inputCls } from "@/components/auth/field-classes";
import { card, outlineBtn } from "@/components/dashboard/ui";
import { SearchIcon } from "@/components/icons";
import { ITEM_LABELS, itemHref, type FoundItem, type PeriodKey } from "@/lib/insights";

/** Search box: open the Insights of one comedian, group, tour or show (part 5). */
export function FindItem({ q, found, period }: { q: string; found: FoundItem[] | null; period: PeriodKey }) {
  return (
    <section aria-labelledby="find-item" className={`${card} flex flex-col gap-3`}>
      <h2 id="find-item" className="text-heading font-extrabold">
        See one comedian, group, tour or show
      </h2>
      <form action="/admin/insights" className="flex flex-wrap items-center gap-2">
        {period !== "30" && <input type="hidden" name="period" value={period} />}
        <label htmlFor="insights-q" className="sr-only">
          Name
        </label>
        <input id="insights-q" name="q" defaultValue={q} placeholder="Type a name, e.g. Badr Nour" className={`${inputCls} max-w-md flex-1`} />
        <button type="submit" className={`${outlineBtn} gap-2`}>
          <SearchIcon size={18} />
          Search
        </button>
      </form>
      {found && found.length === 0 && <p className="text-sm text-radar-purple/75">Nothing found for &quot;{q}&quot;.</p>}
      {found && found.length > 0 && (
        <ul className="flex flex-wrap gap-2">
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
      )}
      {!found && <p className="text-sm text-radar-purple/75">Or click any name in the lists below.</p>}
    </section>
  );
}
