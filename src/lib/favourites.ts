/** Comedians with a show coming up first (soonest first), then the rest A to Z. */
export function sortFavourites<T extends { name: string; next: string | null }>(items: T[]): T[] {
  return items.slice().sort((a, b) => {
    if (a.next && b.next) return a.next.localeCompare(b.next);
    if (a.next || b.next) return a.next ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}
