import { slugify } from "./profile-forms";

/** Show web addresses: /shows/[slug]. Pure helpers shared by the show form and the server. */

export const SHOW_SLUG_MAX = 80;

/** Words that are pages under /shows themselves, so a show can't use them. */
const RESERVED = new Set(["calendar", "city", "new", "preview"]);

/**
 * The suggested link (Dina, 2026-12-25): the main comedian or group, the city, then the date.
 * Taher El Moataz Bellah in Cairo on 2026-12-26 → "taher-el-moataz-bellah-cairo-2026-12-26";
 * a group works the same way: "wit-squad-cairo-2026-12-26".
 * A performer name with no English letters (Arabic only) uses the show title instead, and "show" when neither has any.
 * The city is left out when the name already ends with it, and each part is left out until it is known.
 */
export function suggestShowSlug(
  performerName: string | null | undefined,
  cityName: string | null | undefined,
  date: string | null | undefined,
  title?: string | null,
): string {
  const name = slugify(performerName ?? "", "") || slugify(title ?? "", "") || "show";
  const city = slugify(cityName ?? "", "", 30);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date : "";
  const withCity = city && name !== city && !name.endsWith(`-${city}`) ? `${name}-${city}` : name;
  return day ? `${withCity}-${day}` : withCity;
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
