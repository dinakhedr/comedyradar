import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { accountH2 } from "@/components/account/ui";
import { ProfileSearch } from "@/components/profiles/profile-search";

export const metadata: Metadata = { title: "Claim a page" };

/** My account > My claims > Claim a page: search first, then claim or add a new page. Members never leave My account. */
export default function ClaimSearchPage({ searchParams }: PageProps<"/account/claims/new">) {
  return (
    <div className="flex max-w-3xl flex-col gap-5 text-radar-purple">
      <div className="flex flex-col gap-1 text-white">
        <Link href="/account/claims" className="text-sm font-extrabold underline">
          Back to My claims
        </Link>
        <h2 className={accountH2}>Claim a page</h2>
      </div>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-card bg-white/10" />}>
        <ProfileSearch searchParams={searchParams} area="account" />
      </Suspense>
    </div>
  );
}
