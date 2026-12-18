import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { card, ProfileCard, yellowBtn } from "@/components/dashboard/ui";
import { ClaimItem, siteOrigin } from "@/components/profiles/claim-item";
import { getMyProfiles, getMyVenues } from "@/lib/data/dashboard";
import { CoverImage } from "@/components/placeholder-image";
import { StatusPill } from "@/components/status";
import { getMyClaims } from "@/lib/data/profiles";
import { SuccessNote } from "@/components/status-note";

export const metadata: Metadata = { title: "Profiles" };

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard/profiles">["searchParams"] }) {
  const sp = await searchParams;
  const [profiles, venues, claims, origin] = await Promise.all([getMyProfiles(), getMyVenues(), getMyClaims(), siteOrigin()]);
  const created = typeof sp.created === "string" ? sp.created : null;

  return (
    <>
      {created && (
        <SuccessNote>
          Your profile is saved. Comedy Radar will review it before it goes live; drafts stay private until you send them.
        </SuccessNote>
      )}
      <section aria-labelledby="mine" className={`${card} flex flex-col gap-4`}>
        <h2 id="mine" className="text-heading font-extrabold">
          My profiles
        </h2>
        {profiles.length === 0 ? (
          <p className="text-base text-radar-purple/80">
            {venues.length ? "You don't manage a comedian or group." : "You don't manage any profile yet."}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {profiles.map((p) => (
              <ProfileCard key={`${p.kind}-${p.id}`} p={p} />
            ))}
          </ul>
        )}
      </section>
      {venues.length > 0 && (
        <section aria-labelledby="my-venues" className={`${card} flex flex-col gap-4`}>
          <h2 id="my-venues" className="text-heading font-extrabold">
            My venues
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {venues.map((v) => (
              <li key={v.id} className="flex items-center gap-3 rounded-card border border-radar-purple/10 bg-white p-3">
                <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                  <CoverImage src={v.logo_url} alt="" iconSize={24} className="h-full w-full" tone="deep" />
                </span>
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="truncate font-extrabold">{v.name}</span>
                  <span className="text-sm text-radar-purple/75">Venue · {v.city} · {v.role === "moderator" ? "Moderator" : "Manager"}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    {v.status !== "published" && <StatusPill status="pending" label="Not live" />}
                    <Link href={`/dashboard/venues/${v.id}`} className="text-sm font-extrabold underline">
                      {v.role === "moderator" ? "Open" : "Edit"}
                      <span className="sr-only"> {v.name}</span>
                    </Link>
                    {v.status === "published" && (
                      <Link href={`/venues/${v.slug}`} className="text-sm font-extrabold underline">
                        View page
                      </Link>
                    )}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {claims.length > 0 && (
        <section aria-labelledby="claims" className={`${card} flex flex-col gap-4`}>
          <h2 id="claims" className="text-heading font-extrabold">
            My claims
          </h2>
          <ul className="flex flex-col gap-3">
            {claims.map((c) => (
              <ClaimItem key={c.id} c={c} origin={origin} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Profiles the account manages and its claims (spec 11.4). */
export default function ProfilesPage({ searchParams }: PageProps<"/dashboard/profiles">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-[36px] leading-none md:text-[48px]">PROFILES</h1>
        <Link href="/dashboard/profiles/new" className={yellowBtn}>
          Create or claim a profile
        </Link>
      </div>
      <Suspense fallback={<div className={`${card} h-48 animate-pulse`} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
