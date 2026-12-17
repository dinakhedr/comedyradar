/**
 * Pictures from Supabase Storage (posters, photos, logos) go through Vercel's
 * image resizing (/_next/image) instead of straight from Supabase (2026-12-18).
 *
 * Why: the site used to send the full poster (often close to 1 MB) even into
 * small cards, straight from Supabase. That used up the Supabase Free plan's
 * 5 GB "cached egress" in December. Now Vercel fetches each picture from
 * Supabase about once a month, shrinks it to the size the screen needs (WebP),
 * and serves that copy from its own cache.
 *
 * The widths here must match `images.deviceSizes` / `images.imageSizes` in
 * next.config.ts, and the quality must be in `images.qualities`.
 */

/** Big widths (cards, Spotlight, poster pages). Same as images.deviceSizes. */
export const LARGE_WIDTHS = [640, 828, 1200, 1920] as const;
/** Small widths (avatars, logos, thumbnails, blurred fills). Same as images.imageSizes. */
export const SMALL_WIDTHS = [96, 256, 384] as const;
export const IMAGE_QUALITY = 75;

export type ImageWidth = (typeof LARGE_WIDTHS)[number] | (typeof SMALL_WIDTHS)[number];

const STORAGE_PATH = "/storage/v1/object/public/";

/** True for a public Supabase Storage picture (the only pictures we resize). */
export function isStorageImage(src: string | null | undefined): src is string {
  if (!src || !src.startsWith("https://")) return false;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (base) return src.startsWith(base.replace(/\/$/, "") + STORAGE_PATH);
  // No project address set (tests): fall back to the Supabase host shape.
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\//.test(src);
}

/** The resized address of a picture at one width; other pictures are returned as they are. */
export function resized(src: string, width: ImageWidth): string {
  if (!isStorageImage(src)) return src;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${IMAGE_QUALITY}`;
}

/**
 * `src`, `srcSet` and `sizes` for an <img>: the browser picks the smallest copy
 * that is sharp on the screen. `sizes` describes how wide the picture is shown
 * (for example "(min-width: 768px) 33vw, 100vw").
 */
export function responsive(src: string, sizes: string, widths: readonly ImageWidth[] = LARGE_WIDTHS) {
  if (!isStorageImage(src)) return { src };
  const list = [...widths].sort((a, b) => a - b);
  return {
    src: resized(src, list[list.length - 1]),
    srcSet: list.map((w) => `${resized(src, w)} ${w}w`).join(", "),
    sizes,
  };
}
