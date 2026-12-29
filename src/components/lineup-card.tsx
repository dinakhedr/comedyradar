import Link from "next/link";
import type { Person } from "@/lib/data/show";
import { Badge } from "./badge";
import { VerifiedMark } from "./verified/verified-seal";
import { CoverImage } from "./placeholder-image";
import { GROUP_TAG, GROUP_TONE, groupKind } from "@/lib/group-kind";

const RING = { yellow: "border-spotlight-yellow", pink: "border-laugh-pink", teal: "border-club-teal", orange: "border-organiser-orange" } as const;

/**
 * Ring colour for a show's main act: teal for a comedy club, orange for a show organiser,
 * yellow for a group, pink for a comedian.
 */
export function actRing(p: { kind: "group" | "comedian"; is_club?: boolean; is_organiser?: boolean }): keyof typeof RING {
  return p.kind === "comedian" ? "pink" : GROUP_TONE[groupKind(p)];
}

export function Avatar({ person, ring, size }: { person: Person; ring: keyof typeof RING; size: string }) {
  return (
    <span
      className={`block shrink-0 overflow-hidden rounded-full border-[3px] ${RING[ring]} ${size}`}
    >
      <CoverImage src={person.photo_url} alt="" iconSize={28} className="h-full w-full" tone="deep" />
    </span>
  );
}

/**
 * "On stage" / "On this tour": the group card ("View group page") and a
 * circle for each comedian, each linking to their page.
 */
export function LineupCard({
  group,
  comedians,
}: {
  group: (Person & { is_club?: boolean; is_organiser?: boolean }) | null;
  comedians: (Person & { special_guest?: boolean; opening_act?: boolean; host?: boolean })[];
}) {
  return (
    <div
      className={`flex flex-col gap-3.5 rounded-[18px] bg-radar-plum p-4 md:rounded-[24px] md:p-6 ${
        group ? "md:grid md:grid-cols-[280px_minmax(0,1fr)] md:items-center md:gap-7" : ""
      }`}
    >
      {group && (
        <div className="flex items-center gap-3 md:flex-col md:items-stretch md:gap-2.5">
          <CoverImage
            src={group.photo_url}
            alt=""
            iconSize={36}
            className="h-16 w-16 shrink-0 rounded-[14px] md:h-[180px] md:w-full md:rounded-[18px]"
          />
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              <Badge tone={GROUP_TONE[groupKind(group)]}>{GROUP_TAG[groupKind(group)]}</Badge>
              <span className="text-[17px] font-extrabold">
                {group.name}
                <VerifiedMark kind="group" slug={group.slug} size={16} className="ml-1.5" />
              </span>
            </div>
            <Link href={`/groups/${group.slug}`} className="text-small font-extrabold text-spotlight-yellow hover:text-white">
              {`View ${GROUP_TAG[groupKind(group)].toLowerCase()} page ›`}
            </Link>
          </div>
        </div>
      )}
      {comedians.length > 0 && (
        <ul className="grid grid-cols-3 gap-x-2 gap-y-3.5 sm:grid-cols-4 md:grid-cols-5 md:gap-5">
          {comedians.map((c, i) => (
            <li key={c.id}>
              <Link href={`/comedians/${c.slug}`} className="group flex flex-col items-center gap-1.5 text-center">
                {c.special_guest || c.opening_act || c.host ? (
                  // Special guest (Dina, 2026-12-01): yellow ring and a yellow label on the bottom of the photo.
                  // Opening act (Dina, 2026-12-17): the same, in teal.
                  // Host (Dina, 2026-12-30): the same, in pink.
                  <span className="relative mb-1.5 block">
                    <Avatar person={c} ring={c.special_guest ? "yellow" : c.opening_act ? "teal" : "pink"} size="h-[72px] w-[72px] md:h-[88px] md:w-[88px]" />
                    <span
                      className={`absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 rounded-md px-1.5 py-[2px] text-[9px] font-extrabold tracking-wider whitespace-nowrap text-radar-purple uppercase md:px-2 md:text-[10px] ${
                        c.special_guest ? "bg-spotlight-yellow" : c.opening_act ? "bg-club-teal" : "bg-laugh-pink"
                      }`}
                    >
                      {c.special_guest ? "Special guest" : c.opening_act ? "Opening act" : "Host"}
                    </span>
                  </span>
                ) : (
                  <Avatar person={c} ring={i % 2 === 0 ? "pink" : "yellow"} size="h-[72px] w-[72px] md:h-[88px] md:w-[88px]" />
                )}
                <span className="text-[13px] font-extrabold group-hover:text-spotlight-yellow md:text-[15px]">
                  {c.name}
                  <VerifiedMark kind="comedian" slug={c.slug} size={14} className="ml-1" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
