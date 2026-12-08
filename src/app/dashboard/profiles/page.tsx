import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { card, ProfileCard, yellowBtn } from "@/components/dashboard/ui";
import { ClaimItem, siteOrigin } from "@/components/profiles/claim-item";
import { getMyProfiles } from "@/lib/data/dashboard";
import { getMyClaims } from "@/lib/data/profiles";
import { SuccessNote } from "@/components/status-note";

export const metadata: Metadata = { title: "Profiles" };

async function Content({ searchParams }: { searchParams: PageProps<"/dashboard/profiles">["searchParams"] }) {
  const sp = await searchParams;
  const [profiles, claims, origin] = await Promise.all([getMyProfiles(), getMyClaims(), siteOrigin()]);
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
          <p className="text-base text-radar-purple/80">You don&apos;t manage any profile yet.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {profiles.map((p) => (
              <ProfileCard key={`${p.kind}-${p.id}`} p={p} />
            ))}
          </ul>
        )}
      </section>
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
