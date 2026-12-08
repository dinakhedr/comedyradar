/**
 * The three kinds of group (Dina): a comedy group (yellow GROUP tag), a comedy club
 * (teal CLUB tag, 2026-11-28) and a show organiser such as a production house or a venue
 * that puts on shows (orange ORGANISER tag, 2026-12-08). Clubs and organisers have no members.
 */
export type GroupKind = "group" | "club" | "organiser";

export function groupKind(g: { is_club?: boolean | null; is_organiser?: boolean | null }): GroupKind {
  if (g.is_organiser) return "organiser";
  if (g.is_club) return "club";
  return "group";
}

/** Short tag on photos and cards. */
export const GROUP_TAG: Record<GroupKind, string> = { group: "Group", club: "Club", organiser: "Organiser" };
/** Longer label on its own page, show and tour pages. */
export const GROUP_LABEL: Record<GroupKind, string> = { group: "Comedy group", club: "Comedy club", organiser: "Show organiser" };
/** Badge tone (see Badge). */
export const GROUP_TONE = { group: "yellow", club: "teal", organiser: "orange" } as const satisfies Record<GroupKind, string>;
/** Ring / border colour class. */
export const GROUP_BORDER: Record<GroupKind, string> = {
  group: "border-spotlight-yellow",
  club: "border-club-teal",
  organiser: "border-organiser-orange",
};
/** Background class for the small tag under a round photo. */
export const GROUP_BG: Record<GroupKind, string> = {
  group: "bg-spotlight-yellow",
  club: "bg-club-teal",
  organiser: "bg-organiser-orange",
};

/** The two flags for the Type choice on Admin > Groups > Add new / Edit ("group_type"). */
export function groupTypeFlags(value: unknown): { is_club: boolean; is_organiser: boolean } {
  return { is_club: value === "club", is_organiser: value === "organiser" };
}
