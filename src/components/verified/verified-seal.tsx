"use client";

import { useIsVerified, type VerifiedKind } from "./verified-context";

/**
 * Verified seal (Dina, 2026-12-19, option A "Yellow seal"): a small yellow seal with a
 * purple tick right after the name of a verified comedian or group. A mark, never a pill.
 */
export function SealIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  const pts: string[] = [];
  for (let i = 0; i < 24; i++) {
    const r = i % 2 === 0 ? 11.6 : 9.7;
    const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
    pts.push(`${(12 + r * Math.cos(a)).toFixed(2)},${(12 + r * Math.sin(a)).toFixed(2)}`);
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={`inline-block shrink-0 ${className}`}>
      <polygon points={pts.join(" ")} fill="#FFD60A" />
      <path d="M7.7 12.3l2.9 2.9 5.7-6.1" fill="none" stroke="#2B0B4F" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const NOTES: Record<VerifiedKind, string> = {
  comedian: "Verified page. Run by the comedian or their team.",
  group: "Verified page. Run by the group or their team.",
  venue: "Verified page. Run by the venue or their team.",
};
const NOTE = NOTES.comedian;

/** The seal alone, with its words for screen readers and a hover title. */
export function VerifiedSeal({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <span role="img" aria-label="Verified" title="Verified" className={`inline-flex shrink-0 align-[-0.15em] ${className}`}>
      <SealIcon size={size} />
    </span>
  );
}

/**
 * Profile page header: the seal with its note, shown on hover (computer) or tap / keyboard
 * focus (phone), as on the design canvas.
 */
export function VerifiedSealWithNote({
  size = 44,
  className = "",
  iconClassName = "",
  note = NOTE,
}: {
  size?: number;
  className?: string;
  /** Responsive size, e.g. "h-[30px] w-[30px] md:h-11 md:w-11" (overrides size). */
  iconClassName?: string;
  note?: string;
}) {
  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={`Verified. ${note}`}
      className={`group relative inline-flex shrink-0 cursor-help rounded-full outline-offset-4 focus-visible:outline-2 focus-visible:outline-spotlight-yellow ${className}`}
    >
      <SealIcon size={size} className={iconClassName} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-full right-0 z-20 mt-2.5 hidden w-max max-w-[260px] rounded-[10px] bg-white px-3 py-2 font-sans text-[13px] leading-snug font-extrabold tracking-normal text-radar-purple normal-case shadow-lg group-hover:block group-focus:block md:text-sm"
      >
        <span className="absolute -top-1.5 right-3 h-3 w-3 rotate-45 bg-white" />
        <span className="relative">{note}</span>
      </span>
    </span>
  );
}

/** The seal after a name, only when that page is verified. */
export function VerifiedMark({
  kind,
  slug,
  name,
  size = 16,
  className = "",
}: {
  kind?: VerifiedKind | null;
  slug?: string | null;
  name?: string | null;
  size?: number;
  className?: string;
}) {
  const verified = useIsVerified({ kind, slug, name });
  return verified ? <VerifiedSeal size={size} className={className} /> : null;
}

/** Profile header seal with note, only when verified. */
export function VerifiedHeaderMark({
  kind,
  slug,
  size = 44,
  className = "",
  iconClassName = "",
}: {
  kind: VerifiedKind;
  slug: string;
  size?: number;
  className?: string;
  iconClassName?: string;
}) {
  const verified = useIsVerified({ kind, slug });
  return verified ? <VerifiedSealWithNote size={size} className={className} iconClassName={iconClassName} note={NOTES[kind]} /> : null;
}

/**
 * Keeps the last word of a name and the seal after it on one line, so the seal never
 * drops to a line of its own (Dina, 2026-12-19).
 */
export function KeepWithLastWord({ text, children }: { text: string; children: React.ReactNode }) {
  const i = text.trimEnd().lastIndexOf(" ");
  if (i < 0) {
    return (
      <span className="whitespace-nowrap">
        {text}
        {children}
      </span>
    );
  }
  return (
    <>
      {text.slice(0, i + 1)}
      <span className="whitespace-nowrap">
        {text.slice(i + 1)}
        {children}
      </span>
    </>
  );
}
