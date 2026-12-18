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
import { AccessTabs } from "@/components/admin/access-tabs";

export const metadata: Metadata = { title: "Profiles" };

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard/profiles">["searchParams"] }) {
  const sp = await searchParams;
  const [profiles, venues, claims, origin] = await Promise.all([getMyProfiles(), getMyVenues(), getMyClaims(), siteOrigin()]);
  const created = typeof sp.created === "string" ? sp.created : null;
  const tab = sp.tab === "claims" ? "claims" : "profiles";

  return (
    <>
      {created && (
        <SuccessNote>
          Your profile is saved. Comedy Radar will review it before it goes live; drafts stay private until you send them.
        </SuccessNote>
      )}
      <section aria-label="Profiles and claims" className={card}>
        <AccessTabs
          label="Profiles and claims"
          idPrefix="prof"
          initial={tab}
          tabs={[
            {
              id: "profiles",
              label: "My profiles",
              count: profiles.length + venues.length,
              content:
                profiles.length + venues.length === 0 ? (
                  <p className="text-base text-radar-purple/80">You don&apos;t manage any profile yet.</p>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {profiles.map((p) => (
                      <ProfileCard key={`${p.kind}-${p.id}`} p={p} />
                    ))}
                    {venues.map((v) => (
                      <li key={`venue-${v.id}`} className="flex items-center gap-3 rounded-card border border-radar-purple/10 bg-white p-3">
                        <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                          <CoverImage src={v.logo_url} alt="" iconSize={24} className="h-full w-full" tone="deep" />
                        </span>
                        <span className="flex min-w-0 flex-col gap-1">
                          <span className="truncate font-extrabold">{v.name}</span>
                          <span className="text-sm text-radar-purple/75">
                            Venue · {v.city} · {v.role === "moderator" ? "Moderator" : "Manager"}
                          </span>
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
                ),
            },
            {
              id: "claims",
              label: "My claims",
              count: claims.length,
              content:
                claims.length === 0 ? (
                  <p className="text-base text-radar-purple/80">
                    You haven&apos;t claimed a profile yet. Use Create or claim a profile to send a claim.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {claims.map((c) => (
                      <ClaimItem key={c.id} c={c} origin={origin} />
                    ))}
                  </ul>
                ),
            },
          ]}
        />
      </section>
    </>
  );
}

/** Profiles the account manages and its claims (spec 11.4), in two tabs: My profiles and My claims (Dina, 18 Dec 2026). */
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
