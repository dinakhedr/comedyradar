"use client";

import Link from "next/link";
import { HeartIcon } from "@/components/icons";
import { useFavourites } from "@/lib/favourites-client";

/**
 * Top bar heart for signed-in members (Dina, 2026-12-20, option D "pink ring").
 * A pink ring with a pink heart; once the member has favourites it fills pink with a
 * white heart and a yellow count. It opens My account > Favourites straight away (no menu).
 */
export function HeaderHeart() {
  const { ids } = useFavourites();
  const n = ids.size;
  return (
    <Link
      href="/account/favourites"
      aria-label={n ? `My favourites (${n})` : "My favourites"}
      title="My favourites"
      className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-laugh-pink transition-colors ${
        n ? "bg-laugh-pink text-white hover:bg-laugh-pink-deep" : "text-laugh-pink hover:bg-laugh-pink/15"
      }`}
    >
      <HeartIcon size={22} filled={n > 0} />
      {n > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 min-w-[22px] rounded-full border-2 border-radar-purple bg-spotlight-yellow px-1.5 text-center text-xs leading-[18px] font-black text-radar-purple"
        >
          {n > 99 ? "99+" : n}
        </span>
      )}
    </Link>
  );
}
