import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { archiveVenue, deleteVenue, moveVenueShows } from "@/app/actions/admin-delete";
import { card, outlineBtn } from "@/components/dashboard/ui";
import { ShowStatusPill, StatusPill } from "@/components/status";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import { plural } from "@/lib/admin-delete";
import { requireSuperAdmin } from "@/lib/data/admin";
import { formatShowDate } from "@/lib/dates";
import { STATUS_LABELS } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Delete venue" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const redBtn =
  "inline-flex min-h-11 items-center justify-center self-start rounded-button bg-[#d12a1f] px-5 text-[15px] font-extrabold text-white hover:bg-[#b0231a] disabled:opacity-50";

type Venue = { id: string; name: string; status: string; city_id: string; cities: { name: string } | null };
type Show = { id: string; title: string; starts_at: string; status: string };

async function Content({ params, searchParams }: PageProps<"/admin/venues/[id]/delete">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  await requireSuperAdmin();
  const msg = one(sp.msg);
  const supabase = await createClient();
  const { data: v } = await supabase.from("venues").select("id, name, status, city_id, cities(name)").eq("id", id).maybeSingle();
  const venue = v as unknown as Venue | null;
  if (!venue) notFound();
  const [{ data: showData }, { data: otherData }] = await Promise.all([
    supabase.from("shows").select("id, title, starts_at, status").eq("venue_id", id).order("starts_at", { ascending: false }).limit(500),
    supabase.from("venues").select("id, name, status").eq("city_id", venue.city_id).neq("id", id).order("name"),
  ]);
  const shows = (showData ?? []) as Show[];
  const others = (otherData ?? []) as { id: string; name: string; status: string }[];
  const city = venue.cities?.name ?? "this city";
  const n = shows.length;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-heading font-extrabold break-words">{venue.name}</h2>
        <span className="text-sm text-radar-purple/75">{city}</span>
        <StatusPill status={venue.status} label={STATUS_LABELS[venue.status as keyof typeof STATUS_LABELS]} />
      </div>
      {msg === "moved" && <SuccessNote>Done. The shows moved to the other venue.</SuccessNote>}
      {msg === "archived" && <SuccessNote>Done. The venue is archived: it is hidden on the site and its shows keep it.</SuccessNote>}
      {msg === "pick_venue" && <ErrorNote>Pick another venue in {city} first.</ErrorNote>}
      {msg === "has_shows" && <ErrorNote>Some shows still use this venue. Move them first.</ErrorNote>}
      {msg === "error" && <ErrorNote>Something went wrong. Please try again.</ErrorNote>}

      {n > 0 && (
        <section aria-labelledby="move-h" className={`${card} flex flex-col gap-4`}>
          <h2 id="move-h" className="text-heading font-extrabold">
            {plural(n, "show uses", "shows use")} this venue
          </h2>
          <p className="text-sm font-bold text-[#d12a1f]">
            Move {n === 1 ? "it" : "them"} to another venue first, then you can delete this one. Or archive the venue instead.
          </p>
          <ul className="flex flex-col divide-y divide-radar-purple/10 rounded-button border border-radar-purple/15">
            {shows.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                <span className="font-bold whitespace-nowrap">{formatShowDate(new Date(s.starts_at))}</span>
                <Link href={`/admin/shows/${s.id}/edit`} className="font-extrabold break-words hover:underline">
                  {s.title}
                </Link>
                <ShowStatusPill status={s.status} />
              </li>
            ))}
          </ul>
          {others.length > 0 ? (
            <form action={moveVenueShows} className="flex flex-wrap items-end gap-3">
              <input type="hidden" name="id" value={venue.id} />
              <label className="flex flex-col gap-1 text-sm font-extrabold">
                Move {n === 1 ? "this show" : `all ${n} shows`} to
                <select name="to" required defaultValue="" className="min-h-11 rounded-button border-2 border-radar-purple/25 bg-white px-3 text-[15px] font-bold">
                  <option value="" disabled>
                    Pick a venue in {city}
                  </option>
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                      {o.status !== "published" ? ` (${STATUS_LABELS[o.status as keyof typeof STATUS_LABELS] ?? o.status})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <SubmitButton className={outlineBtn}>Move {n === 1 ? "show" : "shows"}</SubmitButton>
            </form>
          ) : (
            <p className="text-sm">
              There is no other venue in {city} yet. Add one on the{" "}
              <Link href="/admin/venues" className="font-extrabold underline">
                Venues
              </Link>{" "}
              page first, or archive this venue.
            </p>
          )}
          {venue.status !== "archived" && (
            <form action={archiveVenue} className="flex flex-col gap-2 border-t border-radar-purple/10 pt-4">
              <input type="hidden" name="id" value={venue.id} />
              <p className="text-sm">
                <strong>Or archive instead:</strong> the venue is hidden on the site, and its shows keep it.
              </p>
              <SubmitButton className={`${outlineBtn} self-start`}>Archive venue</SubmitButton>
            </form>
          )}
        </section>
      )}

      <section id="delete" aria-labelledby="delete-h" className={`${card} flex flex-col gap-3 border-2 border-[#d12a1f]/40`}>
        <h2 id="delete-h" className="text-heading font-extrabold">
          Delete this venue
        </h2>
        <ul className="list-disc pl-5 text-sm">
          <li>The venue page and logo are removed for good.</li>
          {n > 0 && <li className="font-bold text-[#d12a1f]">You can delete it once no show uses it.</li>}
        </ul>
        <p className="text-sm text-radar-purple/80">This can&apos;t be undone.</p>
        <form action={deleteVenue} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={venue.id} />
          <fieldset disabled={n > 0} className="flex flex-col gap-3 disabled:opacity-50">
            <label className="flex min-h-11 items-start gap-3 text-sm font-bold">
              <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#d12a1f]" />
              I understand that {venue.name} will be deleted for good.
            </label>
            {msg === "confirm" && <ErrorNote>Please tick the box first.</ErrorNote>}
            <SubmitButton className={redBtn}>Delete venue</SubmitButton>
          </fieldset>
        </form>
      </section>
    </>
  );
}

/** Admin > Venues > trash icon: move the venue's shows, archive it, or delete it once no show uses it. */
export default function AdminDeleteVenuePage({ params, searchParams }: PageProps<"/admin/venues/[id]/delete">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Link href="/admin/venues" className="text-sm font-extrabold underline">
          Back to Venues
        </Link>
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">DELETE VENUE</h1>
      </div>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
