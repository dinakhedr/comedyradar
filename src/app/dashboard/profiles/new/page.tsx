import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { card } from "@/components/dashboard/ui";
import { ProfileSearch } from "@/components/profiles/profile-search";

export const metadata: Metadata = { title: "Create or claim a profile" };

/** Create or claim a profile, step 1 (spec 11.4 item 2). */
export default function NewProfilePage({ searchParams }: PageProps<"/dashboard/profiles/new">) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Link href="/dashboard/profiles" className="text-sm font-extrabold underline">
          Back to Profiles
        </Link>
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">CREATE OR CLAIM A PROFILE</h1>
      </div>
      <Suspense fallback={<div className={`${card} h-40 animate-pulse`} />}>
        <ProfileSearch searchParams={searchParams} area="dashboard" />
      </Suspense>
    </div>
  );
}
