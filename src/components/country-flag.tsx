/**
 * A country's flag as a picture (not an emoji), so it looks the same on every
 * device. A thin white edge keeps dark stripes (Syria, Egypt) visible on
 * dark photos and pills. Decorative: the country name is always written next to it or on the
 * card, so screen readers skip it unless a label is given.
 */
export function CountryFlag({ code, label, className = "" }: { code: string; label?: string; className?: string }) {
  if (!/^[A-Za-z]{2}$/.test(code)) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny SVG, no resizing needed
    <img
      src={`/flags/${code.toLowerCase()}.svg`}
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      width={24}
      height={18}
      loading="lazy"
      className={`inline-block aspect-[4/3] rounded-[3px] object-cover ring-1 ring-white/80 shadow-[0_1px_3px_rgba(0,0,0,0.45)] ${className}`}
    />
  );
}
