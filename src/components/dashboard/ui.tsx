import Link from "next/link";
import { CoverImage } from "@/components/placeholder-image";
import { profileStatus, ROLE_LABELS, type ManagedProfile } from "@/lib/dashboard";
import { StatusPill } from "@/components/status";

/** Shared pieces of the creator dashboard: white cards, tags, profile cards. */

export const card = "rounded-card bg-white p-4 md:p-6";
export const yellowBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-button bg-spotlight-yellow px-4 text-[15px] font-extrabold text-radar-purple hover:bg-spotlight-yellow/80 disabled:opacity-70";
export const outlineBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-button border-2 border-radar-purple px-4 text-[15px] font-extrabold text-radar-purple hover:bg-lavender disabled:opacity-70";

const tones = {
  pink: "bg-laugh-pink text-radar-purple",
  yellow: "bg-spotlight-yellow text-radar-purple",
  purple: "bg-radar-purple text-white",
  outline: "border border-radar-purple/30 text-radar-purple",
};
export type Tone = keyof typeof tones;

export function Tag({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-extrabold tracking-wider uppercase ${tones[tone]}`}>{children}</span>;
}

export function ProfileCard({ p }: { p: ManagedProfile }) {
  const status = profileStatus(p);
  const href = p.status === "published" ? `/${p.kind === "group" ? "groups" : "comedians"}/${p.slug}` : null;
  return (
    <li className="flex items-center gap-3 rounded-card border border-radar-purple/10 bg-white p-3">
      <span className="h-14 w-14 shrink-0 overflow-hidden rounded-full">
        <CoverImage src={p.photo_url} alt="" iconSize={24} className="h-full w-full" tone="deep" />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-extrabold">{p.name}</span>
        <span className="text-sm text-radar-purple/75">
          {p.kind === "group" ? "Group" : "Comedian"} · {ROLE_LABELS[p.role]}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <StatusPill status={status.kind} label={status.label} />
          <Link href={`/dashboard/p/${p.slug}/edit${p.kind === "group" ? "?type=group" : ""}`} className="text-sm font-extrabold underline">
            {p.role === "manager" ? "Edit" : "Open"}
            <span className="sr-only"> {p.name}</span>
          </Link>
          {href && (
            <Link href={href} className="text-sm font-extrabold underline">
              View page
            </Link>
          )}
        </span>
      </span>
    </li>
  );
}

/**
 * Number card with a large coloured icon tile on the left (Dina picked layout A, 18 Dec 2026). Used on Overview and Shows.
 * The standard for number cards in admin and super admin too (Dina, 20 Dec 2026). `compact` is for rows of five
 * (Admin > Spotlight): it trims the padding, keeps the title and caption on one line, and when the card itself is
 * narrow (a laptop-width window) puts the icon tile above the text, so the five still fit in one row.
 */
export function NumberCard({ label, value, note, icon, tile, trend, compact }: { label: string; value: string; note?: React.ReactNode; icon: React.ReactNode; tile: string; trend?: React.ReactNode; compact?: boolean }) {
  const one = compact ? " truncate" : "";
  const body = (
    <>
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-2xl text-radar-purple ${tile} ${
          compact ? "h-11 w-11 @[13rem]:h-14 @[13rem]:w-14" : "h-14 w-14"
        }`}
      >
        {icon}
      </span>
      <div className="flex w-full min-w-0 flex-col gap-1">
        <span className={`text-sm font-bold text-radar-purple/80${one}`} title={compact ? label : undefined}>{label}</span>
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display text-[32px] leading-none">{value}</span>
          {trend}
        </span>
        {note ? (
          <span className={`text-xs text-radar-purple/70${one}`}>{note}</span>
        ) : (
          // An empty caption line keeps a compact card's title and number level with its neighbours'.
          compact && <span aria-hidden="true" className="invisible text-xs">&nbsp;</span>
        )}
      </div>
    </>
  );
  if (!compact) return <div className={`${card} flex items-center gap-4`}>{body}</div>;
  return (
    <div className={`${card} @container min-w-0 md:p-5!`}>
      <div className="flex flex-col items-start gap-2 @[13rem]:flex-row @[13rem]:items-center @[13rem]:gap-3">{body}</div>
    </div>
  );
}

/**
 * Number card with the icon tile on top, so six fit in one row (Admin > Accounts, Dina picked B, 18 Dec 2026).
 * `short` puts the number beside the icon, for a lower card (Admin > Overview, Dina, 24 Dec 2026).
 */
export function TopNumberCard({ label, value, note, icon, tile, short }: { label: string; value: string; note?: React.ReactNode; icon: React.ReactNode; tile: string; short?: boolean }) {
  const iconTile = <span className={`inline-flex shrink-0 items-center justify-center text-radar-purple ${short ? "h-10 w-10 rounded-xl" : "h-11 w-11 rounded-[14px]"} ${tile}`}>{icon}</span>;
  const title = <span className="text-sm font-bold text-radar-purple/80">{label}</span>;
  // The display font sits high in its line, so beside the icon it is moved down to look centred.
  const number = <span className={`font-display text-[32px] leading-none${short ? " inline-block translate-y-[5px]" : ""}`}>{value}</span>;
  const caption = note && <span className="text-xs text-radar-purple/70">{note}</span>;
  if (short) {
    return (
      <div className={`${card} flex flex-col gap-1 p-4!`}>
        <div className="mb-1 flex items-center gap-2.5">
          {iconTile}
          {number}
        </div>
        {title}
        {caption}
      </div>
    );
  }
  return (
    <div className={`${card} flex flex-col gap-2 p-4!`}>
      {iconTile}
      {title}
      {number}
      {caption}
    </div>
  );
}

export function StatTile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className={`${card} flex flex-col gap-1`}>
      <span className="text-sm font-bold text-radar-purple/75">{label}</span>
      <span className="font-display text-[34px] leading-none md:text-[40px]">{value.toLocaleString("en")}</span>
      {note && <span className="text-xs text-radar-purple/70">{note}</span>}
    </div>
  );
}
