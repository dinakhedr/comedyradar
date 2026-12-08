import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { card } from "@/components/dashboard/ui";
import { CoverImage } from "@/components/placeholder-image";
import { ClaimForm } from "@/components/profiles/claim-form";
import { requireAccount } from "@/lib/data/dashboard";
import { getClaimTarget } from "@/lib/data/profiles";
import { claimHeading, publicPagePath } from "@/lib/claim-paths";
import { claimKind } from "@/lib/profile-forms";
import { ErrorNote } from "@/components/status-note";

export const metadata: Metadata = { title: "Claim a page" };

async function Content({ params }: { params: PageProps<"/account/claims/[kind]/[slug]">["params"] }) {
  const { kind: rawKind, slug } = await params;
  const kind = claimKind(rawKind);
  if (!kind) notFound();
  const [account, target] = await Promise.all([requireAccount(), getClaimTarget(kind, decodeURIComponent(slug))]);
  if (!target) notFound();

  return (
    <>
      <div className="flex items-center gap-4 text-white">
        <span className="h-16 w-16 shrink-0 overflow-hidden rounded-full md:h-20 md:w-20">
          <CoverImage src={target.photo_url} alt="" iconSize={28} className="h-full w-full" tone="deep" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-sm font-extrabold tracking-wider text-lavender-text uppercase">{claimHeading(kind, target.group_kind)}</p>
          <h1 className="font-display text-[30px] leading-none break-words md:text-[42px]">{target.name.toUpperCase()}</h1>
          {target.place && <p className="text-sm font-bold">{target.place}</p>}
          <Link href={publicPagePath(kind, target.slug)} className="text-sm font-extrabold underline">
            View the public page
          </Link>
        </div>
      </div>
      {target.has_admin && (
        <p className="rounded-card border-2 border-laugh-pink bg-white px-4 py-3 text-base font-bold text-radar-purple">
          Someone already manages this page. If you work with them, ask them to add you to their team. Claim it only if
          you think the access is wrong.
        </p>
      )}
      {account.is_suspended ? (
        <ErrorNote stay>This account is suspended. Please contact comedyradarnetwork@gmail.com.</ErrorNote>
      ) : (
        <div className="text-radar-purple"><ClaimForm kind={kind} profileId={target.id} profileName={target.name} email={account.email} groupKind={target.group_kind} area="account" /></div>
      )}
    </>
  );
}

/** My account: claim an existing page (spec 11.3), same form as the Dashboard. */
export default function AccountClaimPage({ params }: PageProps<"/account/claims/[kind]/[slug]">) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Link href="/account/claims/new" className="self-start text-sm font-extrabold underline">
        Back to search
      </Link>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}
