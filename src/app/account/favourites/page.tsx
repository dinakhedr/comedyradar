import type { Metadata } from "next";
import { Suspense } from "react";
import { accountCard, accountH2 } from "@/components/account/ui";
import { LinkTabs } from "@/components/dashboard/shows-tours";
import { FavouritesList, type FavouriteItem } from "@/components/favourites/favourites-list";
import { venuePlace } from "@/components/venue-logo";
import { getComediansListing } from "@/lib/data/comedians";
import { requireAccount } from "@/lib/data/dashboard";
import { getGroupsListing } from "@/lib/data/groups";
import { getVenuesListing } from "@/lib/data/venues";
import { formatShowDate } from "@/lib/dates";
import { favouriteTab, sortFavourites, type FavouriteTab } from "@/lib/favourites";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Favourites" };

type SP = Promise<Record<string, string | string[] | undefined>>;

const showLabel = (at: string, city: string | null) => [formatShowDate(new Date(at)), city].filter(Boolean).join(" · ");

/** The ids saved in one list. A list that can't be read (e.g. its table isn't there yet) is empty. */
async function savedIds(table: string, column: string): Promise<Set<string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).select(column).limit(2000);
  if (error) console.error("favourites", table, error.message);
  return new Set(((data ?? []) as unknown as Record<string, string>[]).map((r) => r[column]));
}

async function comedianItems(): Promise<FavouriteItem[]> {
  const [saved, listing] = await Promise.all([savedIds("favourites", "comedian_id"), getComediansListing()]);
  return sortFavourites(
    listing.comedians
      .filter((c) => saved.has(c.id))
      .map((c) => ({
        kind: "comedian" as const,
        id: c.id,
        name: c.name,
        href: `/comedians/${c.slug}`,
        photo_url: c.photo_url,
        country_code: c.country_code,
        place: c.country_name,
        next: c.next_show?.starts_at ?? null,
        next_label: c.next_show ? showLabel(c.next_show.starts_at, c.next_show.city_name) : null,
        quiet_label: c.on_tour ? "On tour" : "No dates yet",
      })),
  );
}

async function groupItems(): Promise<FavouriteItem[]> {
  const [saved, listing] = await Promise.all([savedIds("favourite_groups", "group_id"), getGroupsListing()]);
  return sortFavourites(
    listing.groups
      .filter((g) => saved.has(g.id))
      .map((g) => ({
        kind: "group" as const,
        id: g.id,
        name: g.name,
        href: `/groups/${g.slug}`,
        photo_url: g.photo_url,
        country_code: g.country_code,
        place: g.country_name,
        next: g.next_show_at,
        next_label: g.next_show_at ? showLabel(g.next_show_at, g.next_city_name) : null,
        quiet_label: g.on_tour ? "On tour" : "No dates yet",
      })),
  );
}

async function venueItems(): Promise<FavouriteItem[]> {
  const [saved, all] = await Promise.all([savedIds("favourite_venues", "venue_id"), getVenuesListing()]);
  return all
    .filter((v) => saved.has(v.id))
    .sort((a, b) => b.upcoming - a.upcoming || a.name.localeCompare(b.name))
    .map((v) => ({
      kind: "venue" as const,
      id: v.id,
      name: v.name,
      href: `/venues/${v.slug}`,
      photo_url: v.logo_url,
      country_code: v.country_code,
      place: `${venuePlace(v.area, v.city.name)} · ${v.country_name}`,
      next: null,
      next_label: v.upcoming ? `${v.upcoming} ${v.upcoming === 1 ? "show" : "shows"} coming up` : null,
      quiet_label: "No shows right now",
    }));
}

const TAB_INFO: Record<FavouriteTab, { label: string; one: string; many: string; empty: string; order: string }> = {
  comedians: {
    label: "Comedians",
    one: "comedian",
    many: "comedians",
    empty: "Tap the pink heart on a comedian's page to keep them here.",
    order: "The ones with a show coming up are first.",
  },
  groups: {
    label: "Groups",
    one: "group",
    many: "groups",
    empty: "Tap the pink heart on a group's page to keep it here.",
    order: "The ones with a show coming up are first.",
  },
  venues: {
    label: "Venues",
    one: "venue",
    many: "venues",
    empty: "Tap the pink heart on a venue's page to keep it here.",
    order: "The ones with the most shows coming up are first.",
  },
};

const KIND = { comedians: "comedian", groups: "group", venues: "venue" } as const;

async function Favourites({ searchParams }: { searchParams: SP }) {
  await requireAccount();
  const tab = favouriteTab((await searchParams).tab);
  const [comedians, groups, venues] = await Promise.all([comedianItems(), groupItems(), venueItems()]);
  const lists: Record<FavouriteTab, FavouriteItem[]> = { comedians, groups, venues };
  const items = lists[tab];
  const info = TAB_INFO[tab];
  return (
    <section aria-labelledby="favourites" className={accountCard}>
      <h2 id="favourites" className={accountH2}>
        My favourites
      </h2>
      {/* Three tabs, underlined with a pink count on the open one (Dina, 2026-12-21). */}
      <LinkTabs
        label="Favourites tabs"
        accent="pink"
        tabs={(Object.keys(TAB_INFO) as FavouriteTab[]).map((t) => ({
          href: t === "comedians" ? "/account/favourites" : `/account/favourites?tab=${t}`,
          label: TAB_INFO[t].label,
          count: lists[t].length,
          on: t === tab,
        }))}
      />
      <p className="text-sm text-radar-purple/80 md:text-base">
        {items.length === 0 ? info.empty : `${items.length} ${items.length === 1 ? info.one : info.many}. ${info.order}`}
      </p>
      <FavouritesList key={tab} kind={KIND[tab]} items={items} />
    </section>
  );
}

/** My account > Favourites (Dina, 2026-12-20): the top bar heart opens this page. */
export default function FavouritesPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<div className="h-80 rounded-[28px] bg-white/10" />}>
      <Favourites searchParams={searchParams} />
    </Suspense>
  );
}
