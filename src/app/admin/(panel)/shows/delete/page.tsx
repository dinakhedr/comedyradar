import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { deleteShows } from "@/app/actions/admin-delete";
import { card } from "@/components/dashboard/ui";
import { ShowStatusPill } from "@/components/status";
import { ErrorNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import { deleteIds, plural, showsReturn } from "@/lib/admin-delete";
import { requireSuperAdmin } from "@/lib/data/admin";
import { formatShowDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Delete shows" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
type Row = {
  id: string;
  title: string;
  starts_at: string;
  status: string;
  tour_id: string | null;
  venues: { name: string } | null;
  cities: { name: string } | null;
};

async function Content({ searchParams }: { searchParams: PageProps<"/admin/shows/delete">["searchParams"] }) {
  await connection();
  await requireSuperAdmin();
  const sp = await searchParams;
  const ids = deleteIds(one(sp.ids));
  const ret = showsReturn(one(sp.ret));
  const msg = one(sp.msg);
  const supabase = await createClient();
  const [{ data }, { count: spots }] = await Promise.all([
    ids.length
      ? supabase.from("shows").select("id, title, starts_at, status, tour_id, venues!shows_venue_id_fkey(name), cities(name)").in("id", ids).order("starts_at")
      : Promise.resolve({ data: [] }),
    ids.length
      ? supabase.from("spotlight_placements").select("id", { count: "exact", head: true }).in("show_id", ids)
      : Promise.resolve({ count: 0 }),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  if (rows.length === 0) {
    return (
      <section className={`${card} flex flex-col gap-3`}>
        <p className="font-bold">These shows are not here any more. They may have been deleted already.</p>
        <Link href={ret} className="self-start text-sm font-extrabold underline">
          Back to Shows and tours
        </Link>
      </section>
    );
  }
  const n = rows.length;
  const what = n === 1 ? "this show" : `these ${n} shows`;
  const tourDates = rows.filter((r) => r.tour_id).length;
  return (
    <section aria-labelledby="delete-h" className={`${card} flex flex-col gap-4 border-2 border-[#d12a1f]/40`}>
      <h2 id="delete-h" className="text-heading font-extrabold">
        Delete {what}?
      </h2>
      <ul className="flex flex-col divide-y divide-radar-purple/10 rounded-button border border-radar-purple/15">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
            <span className="font-bold whitespace-nowrap">{formatShowDate(new Date(r.starts_at))}</span>
            <span className="font-extrabold break-words">{r.title}</span>
            <span className="text-radar-purple/70">{[r.venues?.name, r.cities?.name].filter(Boolean).join(" · ")}</span>
            <ShowStatusPill status={r.status} />
          </li>
        ))}
      </ul>
      <ul className="list-disc pl-5 text-sm">
        <li>The show {n === 1 ? "page and its posters are" : "pages and their posters are"} removed for good.</li>
        <li>
          {spots ? `${plural(spots, "Spotlight placement", "Spotlight placements")} and the` : "The"} ticket click counts go with{" "}
          {n === 1 ? "it" : "them"}.
        </li>
        {tourDates > 0 && <li>{plural(tourDates, "of them is a tour date", "of them are tour dates")}. The tour itself stays.</li>}
      </ul>
      <p className="text-sm text-radar-purple/80">
        This can&apos;t be undone. To only hide {n === 1 ? "the show" : "them"}, use Unpublish instead.
      </p>
      <form action={deleteShows} className="flex flex-col gap-3">
        <input type="hidden" name="ret" value={ret} />
        {rows.map((r) => (
          <input key={r.id} type="hidden" name="ids" value={r.id} />
        ))}
        <label className="flex min-h-11 items-start gap-3 text-sm font-bold">
          <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#d12a1f]" />
          {n === 1
            ? `I understand that "${rows[0].title}" will be deleted for good.`
            : `I understand that these ${n} shows will be deleted for good.`}
        </label>
        {msg === "confirm" && <ErrorNote>Please tick the box first.</ErrorNote>}
        {msg === "error" && <ErrorNote>We couldn&apos;t delete {n === 1 ? "it" : "them"}. Please try again.</ErrorNote>}
        <div className="flex flex-wrap items-center gap-4">
          <SubmitButton className="inline-flex min-h-11 items-center justify-center rounded-button bg-[#d12a1f] px-5 text-[15px] font-extrabold text-white hover:bg-[#b0231a]">
            {n === 1 ? "Delete show" : `Delete ${n} shows`}
          </SubmitButton>
          <Link href={ret} className="text-sm font-extrabold underline">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}

/** Admin > Shows and tours > trash icon or "Delete" for the ticked shows: confirm, then delete for good. */
export default function AdminDeleteShowsPage({ searchParams }: PageProps<"/admin/shows/delete">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Link href="/admin/shows" className="text-sm font-extrabold underline">
          Back to Shows and tours
        </Link>
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">DELETE SHOWS</h1>
      </div>
      <Suspense fallback={<div className={`${card} h-64 animate-pulse`} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
