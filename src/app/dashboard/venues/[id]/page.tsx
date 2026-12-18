import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { card } from "@/components/dashboard/ui";
import { MyVenueForm } from "@/components/dashboard/my-venue-form";
import { ErrorNote } from "@/components/status-note";
import { getMyVenues, requireAccount } from "@/lib/data/dashboard";

export const metadata: Metadata = { title: "Edit venue" };

async function Content({ params }: { params: PageProps<"/dashboard/venues/[id]">["params"] }) {
  const { id } = await params;
  const [account, venues] = await Promise.all([requireAccount(), getMyVenues()]);
  const venue = venues.find((v) => v.id === id);
  if (!venue) notFound();
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-extrabold tracking-wider text-radar-purple/75 uppercase">Venue · {venue.role === "moderator" ? "Moderator" : "Manager"}</p>
        <h1 className="font-display text-[34px] leading-none break-words md:text-[46px]">{venue.name.toUpperCase()}</h1>
        <p className="flex flex-wrap gap-x-3 text-base text-radar-purple/80">
          <span>{venue.area ? `${venue.area}, ${venue.city}` : venue.city}</span>
          {venue.status === "published" && (
            <Link href={`/venues/${venue.slug}`} className="font-extrabold underline">
              View the public page
            </Link>
          )}
        </p>
      </div>
      {account.is_suspended ? (
        <ErrorNote stay>This account is suspended. Please contact comedyradarnetwork@gmail.com.</ErrorNote>
      ) : venue.role === "moderator" ? (
        // Moderators work on the venue's shows; only Managers change the venue's details (Dina, 18 Dec 2026).
        <section className={`${card} flex flex-col gap-3`}>
          <p className="text-base">
            As a Moderator, you can add and edit this venue&apos;s shows. Only the venue&apos;s Managers can change its details and logo.
          </p>
          <Link href="/dashboard/shows" className="self-start text-sm font-extrabold underline">
            Go to my shows
          </Link>
        </section>
      ) : (
        <MyVenueForm venue={venue} />
      )}
    </>
  );
}

/** A venue Manager edits their venue: everything except the name and city (Dina, 8 Dec 2026).
 *  A venue Moderator sees the venue and works on its shows (18 Dec 2026). */
export default function MyVenuePage({ params }: PageProps<"/dashboard/venues/[id]">) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/dashboard/profiles" className="self-start text-sm font-extrabold underline">
        Back to my pages
      </Link>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}
