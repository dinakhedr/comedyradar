/**
 * Two posters per show and tour (Dina, 2026-11-27):
 *   wide (poster_url, 1376 × 768)  used everywhere: Spotlight, cards, lists, search, tour banners.
 *   tall (poster_tall_url, 896 × 1200, 3:4)  used on the single show and tour pages, and in phone list
 *   rows (calendar day list, homepage Coming up list, Shows list; Dina, 2026-12-17).
 * If only one is there, it is used for both. A tour date with any poster of its
 * own uses its own; otherwise it uses the tour's. (The database views do the same.)
 */

export type PosterPair = { poster_url: string | null; poster_tall_url: string | null };
export type Posters = { wide: string | null; tall: string | null };

// Dina makes every poster in Google Flow at these two sizes (2026-11-27); the frames on the site match them.
export const WIDE_GUIDE = "Landscape, best size 1376 × 768.";
export const TALL_GUIDE = "Portrait 3:4, best size 896 × 1200.";

/** The two sizes, written for the show and tour forms (Dina, 2026-12-20: plain text, easy to read). */
export const WIDE_SIZE = "1376 × 768 px";
export const TALL_SIZE = "896 × 1200 px";
export const POSTER_FILES = "JPG, PNG or WebP, up to 10 MB.";
export const WIDE_MISSING = `Please add the wide poster (${WIDE_SIZE}).`;
export const TALL_MISSING = `Please add the tall poster (${TALL_SIZE}).`;

/**
 * Both posters are required (Dina, 2026-12-20) when a show or tour is published or sent for
 * review, and when the super admin saves it with any status but Draft. A draft may be saved
 * without them. A tour date may have none of its own: it uses the tour's posters.
 */
export function postersNeeded({ admin, intent, status, onTour }: { admin: boolean; intent: string; status: string; onTour: boolean }): boolean {
  if (onTour) return false;
  return admin ? status !== "draft" : intent !== "draft";
}

/** The poster errors for a save, given which posters the show or tour will have after it. */
export function missingPosters(has: { wide: boolean; tall: boolean }): { poster?: string; poster_tall?: string } {
  return { ...(has.wide ? {} : { poster: WIDE_MISSING }), ...(has.tall ? {} : { poster_tall: TALL_MISSING }) };
}

/** Whether a poster will be there after the save: a new file, or one already there that was not removed. */
export function posterAfterSave(newFile: unknown, removed: boolean, ...kept: (string | null | undefined)[]): boolean {
  return !!newFile || (!removed && kept.some((k) => !!(k && k.trim())));
}

/** Posters are shrunk in the browser to at most this many pixels on the long side before upload. */
export const POSTER_MAX_SIDE = 2000;
/** Files at or under this size that are already small enough are sent as they are. */
export const POSTER_KEEP_BYTES = 900_000;

/**
 * The size to shrink a poster to so two posters fit in one form save:
 * null = send the file as it is; otherwise the new width and height.
 */
export function shrinkTo(width: number, height: number, bytes: number, max = POSTER_MAX_SIDE): { width: number; height: number } | null {
  const long = Math.max(width, height);
  if (long <= max && bytes <= POSTER_KEEP_BYTES) return null;
  const scale = Math.min(1, max / long);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * True when a poster is wide enough to fill a wide box (cards, Spotlight, banners)
 * without losing much: then it fills the box, no blur. Tall and square posters
 * are shown whole with a blurred fill instead.
 */
export function posterFits(width: number, height: number): boolean {
  return height > 0 && width / height >= 1.2;
}

/**
 * True when a poster is tall enough to fill a tall phone thumbnail (3:4) without
 * losing much (tall 3:4 and 4:5 posters). Wide and square posters are shown whole
 * with a blurred fill instead.
 */
export function tallPosterFits(width: number, height: number): boolean {
  return height > 0 && width / height <= 0.85;
}

const clean = (v: string | null | undefined) => (v && v.trim() ? v : null);

export function pickPosters(own: Partial<PosterPair> | null | undefined, tour?: Partial<PosterPair> | null): Posters {
  const mine = { wide: clean(own?.poster_url), tall: clean(own?.poster_tall_url) };
  const src = mine.wide || mine.tall ? mine : { wide: clean(tour?.poster_url), tall: clean(tour?.poster_tall_url) };
  return { wide: src.wide ?? src.tall, tall: src.tall ?? src.wide };
}

export const hasPoster = (p: Partial<PosterPair> | null | undefined) => !!(clean(p?.poster_url) || clean(p?.poster_tall_url));
