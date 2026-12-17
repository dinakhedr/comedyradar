import { resized } from "@/lib/image-url";

/** First letter of the name, for the round avatar. */
export function initialOf(name: string): string {
  return (name.trim()[0] ?? "?").toUpperCase();
}

/** The account's round photo, or the first letter of the name on yellow when there is no photo. */
export function AccountAvatar({ name, photo, size = 40 }: { name: string; photo: string | null; size?: number }) {
  const style = { width: size, height: size };
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- account photos come from Supabase Storage
      <img src={resized(photo, 96)} alt="" aria-hidden="true" style={style} className="shrink-0 rounded-full bg-lavender object-cover" />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...style, fontSize: Math.round(size * 0.45) }}
      className="flex shrink-0 items-center justify-center rounded-full bg-spotlight-yellow font-extrabold text-radar-purple"
    >
      {initialOf(name)}
    </span>
  );
}
