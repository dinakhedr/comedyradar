import type { Metadata } from "next";
import { Suspense } from "react";
import { accountCard, accountH2 } from "@/components/account/ui";
import { FavouritesList, type FavouriteItem } from "@/components/favourites/favourites-list";
import { getComediansListing } from "@/lib/data/comedians";
import { requireAccount } from "@/lib/data/dashboard";
import { formatShowDate } from "@/lib/dates";
import { sortFavourites } from "@/lib/favourites";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Favourites" };

async function Favourites() {
  await requireAccount();
  const supabase = await createClient();
  const [{ data: rows }, listing] = await Promise.all([
    supabase.from("favourites").select("comedian_id").limit(2000),
    getComediansListing(),
  ]);
  const saved = new Set(((rows ?? []) as { comedian_id: string }[]).map((r) => r.comedian_id));
  const items: FavouriteItem[] = sortFavourites(
    listing.comedians
      .filter((c) => saved.has(c.id))
      .map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        photo_url: c.photo_url,
        country_code: c.country_code,
        country_name: c.country_name,
        next: c.next_show?.starts_at ?? null,
        next_label: c.next_show
          ? [formatShowDate(new Date(c.next_show.starts_at)), c.next_show.city_name].filter(Boolean).join(" · ")
          : null,
        on_tour: c.on_tour,
      })),
  );
  return (
    <section aria-labelledby="favourites" className={accountCard}>
      <div className="flex flex-col gap-1">
        <h2 id="favourites" className={accountH2}>
          My favourites
        </h2>
        <p className="text-sm text-radar-purple/80 md:text-base">
          {items.length === 0
            ? "Tap the pink heart on a comedian's page to keep them here."
            : `${items.length} ${items.length === 1 ? "comedian" : "comedians"}. The ones with a show coming up are first.`}
        </p>
      </div>
      <FavouritesList items={items} />
    </section>
  );
}

/** My account > Favourites (Dina, 2026-12-20): the top bar heart opens this page. */
export default function FavouritesPage() {
  return (
    <Suspense fallback={<div className="h-80 rounded-[28px] bg-white/10" />}>
      <Favourites />
    </Suspense>
  );
}
