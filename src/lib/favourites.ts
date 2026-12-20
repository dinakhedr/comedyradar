/** Items with a show coming up first (soonest first), then the rest A to Z. */
export function sortFavourites<T extends { name: string; next: string | null }>(items: T[]): T[] {
  return items.slice().sort((a, b) => {
    if (a.next && b.next) return a.next.localeCompare(b.next);
    if (a.next || b.next) return a.next ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export const FAVOURITE_TABS = ["comedians", "groups", "venues"] as const;
export type FavouriteTab = (typeof FAVOURITE_TABS)[number];

/** ?tab= on My favourites; anything else opens Comedians. */
export function favouriteTab(v: string | string[] | undefined): FavouriteTab {
  const s = Array.isArray(v) ? v[0] : v;
  return (FAVOURITE_TABS as readonly string[]).includes(s ?? "") ? (s as FavouriteTab) : "comedians";
}
