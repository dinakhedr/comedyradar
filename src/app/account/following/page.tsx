import type { Metadata } from "next";
import Link from "next/link";
import { accountCard, accountH2 } from "@/components/account/ui";
import { outlineBtn, yellowBtn } from "@/components/dashboard/ui";

export const metadata: Metadata = { title: "Following" };

/** My account > Following: comes later (roles plan). */
export default function FollowingPage() {
  return (
    <section aria-labelledby="following" className={`${accountCard} max-w-3xl`}>
      <h2 id="following" className={`${accountH2} flex items-center gap-2`}>
        Following
        <span className="rounded-full bg-laugh-pink px-2 py-px text-[11px] font-extrabold text-white">SOON</span>
      </h2>
      <p>
        Soon you can follow comedians, groups and venues, and hear first when they announce a show. Until then, see what&apos;s
        on.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <Link href="/shows" className={yellowBtn}>
          See all shows
        </Link>
        <Link href="/comedians" className={outlineBtn}>
          Browse comedians
        </Link>
      </div>
    </section>
  );
}
