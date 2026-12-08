import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { accountCard, accountH2 } from "@/components/account/ui";
import { ProfileCard, yellowBtn } from "@/components/dashboard/ui";
import { PlusIcon } from "@/components/icons";
import { ClaimItem, siteOrigin } from "@/components/profiles/claim-item";
import { SuccessNote } from "@/components/status-note";
import { getMyProfiles } from "@/lib/data/dashboard";
import { getMyClaims } from "@/lib/data/profiles";

export const metadata: Metadata = { title: "My claims" };

const STEPS = [
  ["1 · Send", "Pick the page and show it's yours"],
  ["2 · Review", "Comedy Radar checks your proof"],
  ["3 · Manage", "Once approved, you manage the page"],
] as const;

async function Claims({ searchParams }: { searchParams: PageProps<"/account/claims">["searchParams"] }) {
  const [sp, claims, profiles, origin] = await Promise.all([searchParams, getMyClaims(), getMyProfiles(), siteOrigin()]);
  return (
    <>
      {typeof sp.created === "string" && (
        <SuccessNote>Your new page is saved. Comedy Radar will review it before it goes live.</SuccessNote>
      )}
      <section aria-labelledby="claims" className={accountCard}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="claims" className={accountH2}>
            My claims
          </h2>
          <Link href="/account/claims/new" className={yellowBtn}>
            <PlusIcon size={18} />
            Claim a page
          </Link>
        </div>
        <p className="-mt-2 text-sm text-radar-purple/80">
          Are you a comedian, or do you run a group, club or show organiser? Claim its page to manage it.
        </p>
        {claims.length === 0 ? (
          <p className="font-bold">You haven&apos;t claimed a page yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {claims.map((c) => (
              <ClaimItem key={c.id} c={c} origin={origin} />
            ))}
          </ul>
        )}
        <ol className="grid gap-2.5 sm:grid-cols-3">
          {STEPS.map(([step, text]) => (
            <li key={step} className="flex flex-col gap-0.5 rounded-2xl bg-lavender p-3 text-sm font-bold">
              <span className="text-xs font-extrabold tracking-wider text-radar-plum uppercase">{step}</span>
              {text}
            </li>
          ))}
        </ol>
      </section>
      {profiles.length > 0 && (
        <section aria-labelledby="pages" className={accountCard}>
          <h2 id="pages" className={accountH2}>
            Pages I manage
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {profiles.map((p) => (
              <ProfileCard key={`${p.kind}-${p.id}`} p={p} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** My account > My claims: every claim with its status, pages the account manages, and "Claim a page". */
export default function ClaimsPage({ searchParams }: PageProps<"/account/claims">) {
  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <Suspense fallback={<div className="h-80 rounded-[28px] bg-white/10" />}>
        <Claims searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
