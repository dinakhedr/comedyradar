import { slugify } from "./profile-forms";

/** Show web addresses: /shows/[slug]. Pure helpers shared by the show form and the server. */

export const SHOW_SLUG_MAX = 80;

/** Words that are pages under /shows themselves, so a show can't use them. */
const RESERVED = new Set(["calendar", "city", "new", "preview"]);

/**
 * The suggested link: the title, or the main comedian or group when the title has no
 * English letters (an Arabic-only title), then the date.
 * "Taher live" + 2026-12-26 → "taher-live-2026-12-26";
 * "ليلة كوميدية" by Taher El Moataz Bellah → "taher-el-moataz-bellah-2026-12-26".
 */
export function suggestShowSlug(title: string, performerName: string | null | undefined, date: string | null | undefined): string {
  const name = slugify(title, "") || slugify(performerName ?? "", "") || "show";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date : "";
  return day ? `${name}-${day}` : name;
}

/** What someone typed in the link box, cleaned the same way: "Taher Live!" → "taher-live". */
export function cleanShowSlug(typed: string): string {
  return slugify(typed, "", SHOW_SLUG_MAX);
}

/** Checks a typed link. Empty means "use the suggestion". */
export function checkShowSlug(typed: string): { slug: string | null; error?: string } {
  if (!typed.trim()) return { slug: null };
  const slug = cleanShowSlug(typed);
  if (slug.length < 3 || !/[a-z]/.test(slug)) return { slug: null, error: "Please use at least 3 English letters or numbers, with at least one letter." };
  if (RESERVED.has(slug)) return { slug: null, error: "This word is used by another page. Please add more to the link." };
  return { slug };
}
