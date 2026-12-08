import Link from "next/link";
import { CLAIM_PATHS } from "@/lib/claim-paths";
import type { GroupKind } from "@/lib/group-kind";
import type { ClaimKind } from "@/lib/profile-forms";

/** The question at the top of the box, per kind of page. */
const QUESTION: Record<"comedian" | "venue" | GroupKind, string> = {
  comedian: "Is this you, or do you manage them?",
  group: "Are you in this group, or do you manage it?",
  club: "Do you run this club?",
  organiser: "Do you work for this organiser?",
  venue: "Do you run this venue?",
};

/**
 * "Claim this page" box at the bottom of public comedian, group and venue pages (roles plan,
 * claim-mockup.png). The button opens the claim form in My account; signed-out visitors are
 * sent to sign in first and come back to the form. No session is read here, so the page stays
 * fully cached.
 */
export function ClaimPageBox({
  kind,
  slug,
  groupKind = null,
  className = "",
}: {
  kind: ClaimKind;
  slug: string;
  groupKind?: GroupKind | null;
  className?: string;
}) {
  const question = QUESTION[kind === "group" ? (groupKind ?? "group") : kind];
  return (
    <aside aria-labelledby="claim-box-title" className={className}>
      <div className="flex flex-col gap-4 rounded-[18px] border-2 border-dashed border-spotlight-yellow/70 p-5 md:flex-row md:items-center md:justify-between md:gap-8 md:rounded-[24px] md:p-6">
        <div className="flex flex-col gap-1">
          <h2 id="claim-box-title" className="text-lg font-extrabold text-spotlight-yellow md:text-xl">
            {question}
          </h2>
          <p className="text-[15px] text-lavender-text md:text-base">
            Claim this page to keep it up to date and add shows yourself. It&apos;s free.
          </p>
        </div>
        <Link
          href={CLAIM_PATHS.account.claim(kind, slug)}
          className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-button bg-spotlight-yellow px-6 text-base font-extrabold text-radar-purple hover:bg-white"
        >
          Claim this page
        </Link>
      </div>
    </aside>
  );
}
