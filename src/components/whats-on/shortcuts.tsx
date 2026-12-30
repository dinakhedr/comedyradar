import Link from "next/link";
import type { ReactNode } from "react";
import { getShowsPage } from "@/lib/data/shows";
import { cairoParts } from "@/lib/dates";
import { pageNow } from "@/lib/page-clock";
import { DEFAULT_FILTERS, type ShowsWhen } from "@/lib/shows-filters";
import { IdCardIcon, MapIcon, MicLineIcon, PeopleIcon, PlusIcon } from "../icons";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

type Tone = "yellow" | "pink" | "lilac";
const TILE: Record<Tone, string> = {
  yellow: "bg-spotlight-yellow",
  pink: "bg-laugh-pink",
  lilac: "bg-[#CDBEE6]",
};
const LABEL: Record<Tone, string> = {
  yellow: "text-spotlight-yellow",
  pink: "text-laugh-pink",
  lilac: "text-[#CDBEE6]",
};

/** One square app-style icon with its name under it, and a show count when there is one. */
function AppIcon({ href, name, tone, count, children }: { href: string; name: string; tone: Tone; count?: number; children: ReactNode }) {
  const label = count ? `${name}, ${count} ${count === 1 ? "show" : "shows"}` : name;
  return (
    <Link href={href} aria-label={label} className="group flex flex-col items-center gap-2 text-center hover:text-spotlight-yellow">
      <span
        className={`relative flex h-[62px] w-[62px] items-center justify-center rounded-[18px] text-radar-purple shadow-[0_6px_16px_rgba(0,0,0,0.25)] transition-transform group-hover:-translate-y-0.5 group-focus-visible:outline-3 group-focus-visible:outline-offset-2 group-focus-visible:outline-white motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 ${TILE[tone]}`}
      >
        {children}
        {count ? (
          <span className="absolute -top-1.5 -right-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 border-radar-purple bg-laugh-pink px-1.5 text-[11px] font-extrabold text-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </span>
      <span className="text-xs leading-tight font-bold">{name}</span>
    </Link>
  );
}

/** DEC, JAN… The display font sits high in its line, so it is nudged down to look centred. */
function MonthMark({ text }: { text: string }) {
  return <span className="translate-y-[0.14em] font-display text-[24px] leading-none tracking-normal uppercase">{text}</span>;
}

function Section({ title, tone, note, separator, children }: { title: string; tone: Tone; note?: ReactNode; separator?: boolean; children: ReactNode }) {
  return (
    <section className={separator ? "border-t border-white/20 pt-5" : undefined}>
      <h2 className={`${note ? "mb-1" : "mb-3"} text-xs font-extrabold tracking-[0.12em] uppercase ${LABEL[tone]}`}>{title}</h2>
      {note && <p className="mb-3 text-xs leading-snug text-lavender">{note}</p>}
      <div className="grid grid-cols-4 gap-x-3 gap-y-3.5">{children}</div>
    </section>
  );
}

/** A calendar with this week's row marked, for This week. */
function WeekIcon({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10 H20.5 M8 3 V7 M16 3 V7" />
      <rect x="6" y="12.5" width="12" height="3.5" rx="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** A small building, for Venues. */
function VenueIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 21V9l8-5 8 5v12" />
      <path d="M9 21v-6h6v6" />
      <path d="M2 21h20" />
    </svg>
  );
}

async function upcomingCount(when: ShowsWhen): Promise<number> {
  return (await getShowsPage({ ...DEFAULT_FILTERS, when })).total;
}

/**
 * Coming up (this week, this month and next month by name, each with its number of
 * shows), Explore and For comedians. The month names follow Cairo time.
 */
export async function WhatsOnShortcuts() {
  const now = await pageNow();
  const month = cairoParts(now).month - 1;
  const next = (month + 1) % 12;
  const [week, thisMonth, nextMonth] = await Promise.all([upcomingCount("week"), upcomingCount("month"), upcomingCount("next")]);

  return (
    <div className="flex flex-col gap-5">
      <Section title="Coming up" tone="yellow">
        <AppIcon href="/shows?when=week" name="This week" tone="yellow" count={week}>
          <WeekIcon />
        </AppIcon>
        <AppIcon href="/shows?when=month" name={MONTH_NAMES[month]} tone="yellow" count={thisMonth}>
          <MonthMark text={MONTH_NAMES[month].slice(0, 3)} />
        </AppIcon>
        <AppIcon href="/shows?when=next" name={MONTH_NAMES[next]} tone="yellow" count={nextMonth}>
          <MonthMark text={MONTH_NAMES[next].slice(0, 3)} />
        </AppIcon>
      </Section>
      <Section title="Explore" tone="pink" separator>
        <AppIcon href="/comedians" name="Comedians" tone="pink">
          <MicLineIcon size={28} />
        </AppIcon>
        <AppIcon href="/groups" name="Clubs" tone="pink">
          <PeopleIcon size={28} />
        </AppIcon>
        <AppIcon href="/venues" name="Venues" tone="pink">
          <VenueIcon />
        </AppIcon>
        <AppIcon href="/tours" name="Tours" tone="pink">
          <MapIcon size={28} />
        </AppIcon>
      </Section>
      <Section
        title="For comedians"
        tone="lilac"
        separator
        note={
          <>
            Comedians, groups and organisers can add their shows and run their own page. Start by{" "}
            <Link href="/signup" className="font-extrabold text-white underline underline-offset-2 hover:text-spotlight-yellow">
              creating a free account
            </Link>
            .
          </>
        }
      >
        <AppIcon href="/for-comedians" name="Add your shows" tone="lilac">
          <PlusIcon size={28} />
        </AppIcon>
        <AppIcon href="/account/claims/new" name="Claim your page" tone="lilac">
          <IdCardIcon size={28} />
        </AppIcon>
      </Section>
    </div>
  );
}

export function WhatsOnShortcutsSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-5">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((__, j) => (
            <div key={j} className="mx-auto h-[62px] w-[62px] animate-pulse rounded-[18px] bg-radar-plum motion-reduce:animate-none" />
          ))}
        </div>
      ))}
    </div>
  );
}
