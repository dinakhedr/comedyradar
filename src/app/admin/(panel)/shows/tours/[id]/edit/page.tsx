import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { card } from "@/components/dashboard/ui";
import { StatusPill } from "@/components/status";
import { TourForm } from "@/components/tours/tour-form";
import { requireSuperAdmin } from "@/lib/data/admin";
import { getAdminTourFormOptions } from "@/lib/data/admin-create";
import { getEditableTour } from "@/lib/data/my-tours";
import { getEditableShow } from "@/lib/data/my-shows";
import { deleteTour } from "@/app/actions/admin-delete";
import { ErrorNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import { plural } from "@/lib/admin-delete";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit tour" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS = { draft: "Draft", pending: "In review", published: "Live", archived: "Archived" } as const;

/** Delete for good, with a tick to also delete its dates (Dina, 2026-12-06: option A). */
async function DeleteTour({ id, name, msg }: { id: string; name: string; msg: string }) {
  const supabase = await createClient();
  const { count } = await supabase.from("shows").select("id", { count: "exact", head: true }).eq("tour_id", id);
  const n = count ?? 0;
  return (
    <section id="delete" aria-labelledby="delete-h" className={`${card} flex scroll-mt-6 flex-col gap-3 border-2 border-[#d12a1f]/40`}>
      <h2 id="delete-h" className="text-heading font-extrabold">
        Delete this tour
      </h2>
      <ul className="list-disc pl-5 text-sm">
        <li>The tour page and tour posters are removed for good.</li>
        <li>{n ? `This tour has ${plural(n, "date", "dates")}.` : "This tour has no dates."}</li>
      </ul>
      <form action={deleteTour} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={id} />
        {n > 0 && (
          <label className="flex min-h-11 items-start gap-3 text-sm font-bold">
            <input type="checkbox" name="with_dates" value="yes" className="mt-0.5 h-5 w-5 shrink-0 accent-[#d12a1f]" />
            <span>
              Also delete its {plural(n, "date", "dates")}.{" "}
              <span className="font-normal">Leave it empty to keep {n === 1 ? "it as a single show" : "them as single shows"}.</span>
            </span>
          </label>
        )}
        <p className="text-sm text-radar-purple/80">This can&apos;t be undone. To only hide the tour, set its Status to Archived instead.</p>
        <label className="flex min-h-11 items-start gap-3 text-sm font-bold">
          <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#d12a1f]" />
          I understand that {name} will be deleted for good.
        </label>
        {msg === "confirm" && <ErrorNote>Please tick the box first.</ErrorNote>}
        {msg === "error" && <ErrorNote>We couldn&apos;t delete it. Please try again.</ErrorNote>}
        <SubmitButton className="inline-flex min-h-11 items-center justify-center self-start rounded-button bg-[#d12a1f] px-5 text-[15px] font-extrabold text-white hover:bg-[#b0231a]">
          Delete tour
        </SubmitButton>
      </form>
    </section>
  );
}

async function Content({ params, searchParams }: PageProps<"/admin/shows/tours/[id]/edit">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  await requireSuperAdmin();
  // Duplicate of a tour show (?add=1&from=<show>): the new date copies that show (Dina, 2026-12-18).
  const from = typeof sp.from === "string" && UUID.test(sp.from) ? sp.from : null;
  const [tour, options, source] = await Promise.all([getEditableTour(id, { anyOwner: true }), getAdminTourFormOptions(), from ? getEditableShow(from) : null]);
  if (!tour) notFound();
  const copy = source?.tour_id === tour.id ? source : null;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-heading font-extrabold break-words">{tour.name}</h2>
        <StatusPill status={tour.status} label={STATUS[tour.status]} />
        {tour.status === "published" && (
          <a href={`/tours/${tour.slug}`} target="_blank" rel="noreferrer" className="text-sm font-extrabold underline">
            View the public page
          </a>
        )}
      </div>
      <TourForm {...options} tour={tour} admin focusDates={sp.add === "1" || !!copy} copy={copy} />
      <DeleteTour id={tour.id} name={tour.name} msg={typeof sp.msg === "string" ? sp.msg : ""} />
    </>
  );
}

/** Admin > Shows and tours > Tours > "+ Add a date" (?add=1) or "Edit dates, prices and more": edit any tour and add dates. */
export default function AdminEditTourPage({ params, searchParams }: PageProps<"/admin/shows/tours/[id]/edit">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Link href="/admin/shows?tab=tours" className="text-sm font-extrabold underline">
          Back to Shows and tours
        </Link>
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">EDIT TOUR</h1>
      </div>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
