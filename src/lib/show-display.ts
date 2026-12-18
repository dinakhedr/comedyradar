import type { BadgeTone } from "@/components/badge";
import type { ShowRow } from "@/lib/data/types";
import { withReferral } from "@/lib/ticket-links";

/** The small icon on a card pill (see CardPill). */
export type PillIcon = "new" | "strong" | "fading" | "soldout" | "group" | "visiting" | "place" | "tour" | "lineup" | "solo";
export type BadgeInfo = { label: string; tone: BadgeTone; icon?: PillIcon };

/** Short English country names for card pills ("AE" → "UAE"). */
const SHORT_COUNTRY: Record<string, string> = { AE: "UAE", GB: "UK", US: "USA", PS: "Palestine" };
export function countryLabel(code: string): string {
  const c = code.toUpperCase();
  if (SHORT_COUNTRY[c]) return SHORT_COUNTRY[c];
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c;
  } catch {
    return c;
  }
}

/**
 * The country of a show's city, as a label (Egypt included), for the flag on show cards
 * (Dina, 2026-12-15: every country is listed).
 */
export function showCountry(show: Pick<ShowRow, "country_code">): { code: string; label: string } | null {
  if (!/^[A-Za-z]{2}$/.test(show.country_code ?? "")) return null;
  return { code: show.country_code.toLowerCase(), label: countryLabel(show.country_code) };
}

/** Shows outside Egypt: the country as a pill (Dina, 2026-11-27). No longer on cards (2026-12-15). */
export function placeBadge(show: Pick<ShowRow, "country_code">): BadgeInfo | null {
  if (!show.country_code || show.country_code.toUpperCase() === "EG") return null;
  return { label: countryLabel(show.country_code), tone: "white", icon: "place" };
}

/**
 * "Group show" pill, or a teal "Club show" one when the group is a comedy club (Dina, 2026-12-01).
 * A show organiser's show (production house or venue) gets an orange "Organiser show" pill
 * (Dina, 2026-12-08).
 */
export function groupShowBadge(show: { headliner_is_club?: boolean | null; headliner_is_organiser?: boolean | null }): BadgeInfo {
  if (show.headliner_is_organiser) return { label: "Organiser show", tone: "orange", icon: "group" };
  // Same colour as the group's own tag: yellow GROUP, teal CLUB, orange ORGANISER (Dina, 2026-12-08).
  return show.headliner_is_club ? { label: "Club show", tone: "teal", icon: "group" } : { label: "Group show", tone: "yellow", icon: "group" };
}

/**
 * The one badge on a Coming up card (sold out, signal or visiting).
 * The country is no longer a badge: every card shows its flag + country in the date
 * strip (Dina, 2026-12-15), so shows abroad get their signal back.
 * No GROUP / CLUB / ORGANISER SHOW pill on any card (Dina, 2026-12-17).
 */
export function cardBadge(show: ShowRow): BadgeInfo | null {
  if (show.status === "sold_out") return { label: "Sold out", tone: "purple", icon: "soldout" };
  if (show.display_signal === "strong") return { label: "Strong", tone: "pink", icon: "strong" };
  if (show.display_signal === "fading") return { label: "Fading", tone: "pink", icon: "fading" };
  if (show.display_signal === "new") return { label: "New", tone: "yellow", icon: "new" };
  if (show.zone === "inbound") return { label: "Visiting", tone: "pink", icon: "visiting" };
  return null;
}

/**
 * The badge on a past show's card (Dina, 2026-12-09): only visiting, never sold out or a
 * signal, and no GROUP / CLUB / ORGANISER SHOW pill (Dina, 2026-12-17).
 */
export function pastBadge(show: ShowRow): BadgeInfo | null {
  if (show.zone === "inbound") return { label: "Visiting", tone: "pink", icon: "visiting" };
  return null;
}

/** The show has started, so it is shown as a past show (ENDED). */
export function isPastShow(show: Pick<ShowRow, "starts_at">, now: Date): boolean {
  return new Date(show.starts_at).getTime() <= now.getTime();
}

/** Signal badge on a Spotlight slide. */
export function signalBadge(show: ShowRow): BadgeInfo | null {
  if (show.status === "sold_out") return { label: "Sold out", tone: "purple" };
  if (show.display_signal === "strong") return { label: "Strong Signal", tone: "pink" };
  if (show.display_signal === "fading") return { label: "Fading Signal", tone: "pink" };
  if (show.display_signal === "new") return { label: "New Signal", tone: "yellow" };
  return null;
}

/** Type badge on a Spotlight slide (GROUP SHOW or CLUB SHOW, LINEUP, VISITING, ON TOUR, SOLO). */
export function typeBadge(show: ShowRow): BadgeInfo {
  if (show.headliner_type === "group") {
    if (show.headliner_is_organiser) return { label: "Organiser show", tone: "orange" };
    return show.headliner_is_club ? { label: "Club show", tone: "teal" } : { label: "Group show", tone: "yellow" };
  }
  if (show.zone === "inbound") return { label: "Visiting", tone: "purple" };
  if (show.zone === "outbound") return { label: "On tour", tone: "purple" };
  if (show.performer_count > 1) return { label: "Lineup", tone: "purple" };
  return { label: "Solo", tone: "purple" };
}

export function showHref(show: Pick<ShowRow, "slug">) {
  return `/shows/${show.slug}`;
}

export function performerHref(show: ShowRow): string | null {
  if (!show.headliner_slug) return null;
  return show.headliner_type === "group" ? `/groups/${show.headliner_slug}` : `/comedians/${show.headliner_slug}`;
}

/**
 * The rest of the lineup after the main act, for the show card (Dina, 2026-12-01, option A):
 * the card reads "Badr Nour, Fekry Tarek, Reem Nabil". Only when "Show all comedians equally"
 * is ticked (Dina, 2026-12-02); otherwise the card names just the main act.
 * Empty when the main act is alone.
 */
export function lineupRest(show: Pick<ShowRow, "headliner_name" | "lineup_names" | "equal_lineup" | "headliner_is_organiser">): string[] {
  // A show organiser's show always lists its comedians (Dina, 2026-12-08).
  if (!show.equal_lineup && !show.headliner_is_organiser) return [];
  const names = show.lineup_names ?? [];
  if (names.length < 2) return [];
  // The view lists the main act first; drop it however it is spelled there.
  return names[0] === show.headliner_name ? names.slice(1) : names.filter((n) => n !== show.headliner_name);
}

/**
 * Who a show card, list row or slide names (Dina, 2026-12-18): only comedians, never a group,
 * club or show organiser. A comedian main act leads (linked), with the rest of the lineup when
 * "Show all comedians equally" is ticked. When the main act is a group of any kind, the card
 * names every comedian on the bill instead, or no one when none is tagged.
 */
export function cardActs(
  show: Pick<ShowRow, "headliner_type" | "headliner_name" | "lineup_names" | "equal_lineup" | "headliner_is_organiser">,
): { lead: string | null; rest: string[] } {
  if (show.headliner_type === "group") {
    return { lead: null, rest: (show.lineup_names ?? []).filter((n) => n !== show.headliner_name) };
  }
  return { lead: show.headliner_name, rest: lineupRest(show) };
}

/** Takes the given group names out of each row's lineup names (rows with no group are kept as they are). */
export function dropGroupNames<T extends { lineup_names?: string[] | null; group_ids?: string[] | null }>(rows: T[], groupNames: string[]): T[] {
  const groups = new Set(groupNames);
  return rows.map((r) =>
    (r.group_ids ?? []).length > 0 ? { ...r, lineup_names: (r.lineup_names ?? []).filter((n) => !groups.has(n)) } : r,
  );
}

/** "A", "A and B", "A, B and C". */
export function joinNames(names: string[]): string {
  if (names.length < 2) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Where "Get tickets" goes: the official seller, or the show page when there is no link. */
export function ticketLink(show: ShowRow): { href: string; external: boolean } {
  if (show.ticket_url) return { href: withReferral(show.ticket_url, show.slug), external: true };
  return { href: showHref(show), external: false };
}
