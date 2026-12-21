import Link from "next/link";
import { MapIcon, PlusIcon, TicketIcon } from "@/components/icons";
import { outlineBtn, yellowBtn } from "@/components/dashboard/ui";

/**
 * Dashboard "Shows and tours": one page with two big tabs (Dina picked option A, 18 Dec 2026).
 * Shows lives at /dashboard/shows and Tours at /dashboard/tours, so each tab keeps its own
 * numbers, filters and list, and old links still work.
 */
export function ShowsToursHeader() {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h1 className="font-display text-[32px] leading-none md:text-[44px]">SHOWS AND TOURS</h1>
      <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/shows/new" className={yellowBtn}>
          <PlusIcon size={18} /> Add a show
        </Link>
        <Link href="/dashboard/tours/new" className={`${outlineBtn} bg-white`}>
          <MapIcon size={18} /> Add a tour
        </Link>
      </div>
    </div>
  );
}

export function ShowsToursTabs({ active, shows, tours }: { active: "shows" | "tours"; shows: number; tours: number }) {
  const items = [
    { id: "shows" as const, href: "/dashboard/shows", label: "Shows", count: shows, Icon: TicketIcon, hint: "upcoming" },
    { id: "tours" as const, href: "/dashboard/tours", label: "Tours", count: tours, Icon: MapIcon, hint: "active" },
  ];
  return (
    <nav aria-label="Shows or tours" className="flex gap-1 border-b-2 border-radar-purple/15">
      {items.map(({ id, href, label, count, Icon, hint }) => {
        const on = id === active;
        return (
          <Link
            key={id}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`-mb-[2px] inline-flex min-h-14 items-center gap-2.5 border-b-4 px-4 text-lg md:px-5 md:text-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-radar-purple ${
              on ? "border-radar-purple font-black text-radar-purple" : "border-transparent font-bold text-radar-purple/70 hover:text-radar-purple"
            }`}
          >
            <Icon size={22} />
            {label}
            <span
              className={`inline-flex h-[26px] min-w-[26px] items-center justify-center rounded-full px-1.5 text-[13px] font-extrabold text-radar-purple ${on ? "bg-spotlight-yellow" : "bg-white"}`}
            >
              {count}
              <span className="sr-only"> {hint}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Underlined link tabs with a count pill, styled like the Overview's tabs; links keep the filters. */
export function LinkTabs({
  label,
  tabs,
  accent = "yellow",
  compact = false,
}: {
  label: string;
  tabs: { href: string; label: string; count: number; on: boolean }[];
  /** Colour of the open tab's count pill: yellow (admin, dashboard) or pink (My favourites). */
  accent?: "yellow" | "pink";
  /** Tighter tabs, so many tabs fit in one row (admin Shows). */
  compact?: boolean;
}) {
  return (
    <nav aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto border-b border-radar-purple/15 px-1">
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={`-mb-px inline-flex min-h-11 shrink-0 items-center border-b-[3px] whitespace-nowrap ${compact ? "gap-1.5 px-2.5 text-[15px]" : "gap-2 px-4 text-base"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-radar-purple ${
            t.on ? "border-radar-purple font-extrabold text-radar-purple" : "border-transparent font-bold text-radar-purple/70 hover:text-radar-purple"
          }`}
        >
          {t.label}
          <span
            className={`inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-extrabold ${
              t.on ? (accent === "pink" ? "bg-laugh-pink text-white" : "bg-spotlight-yellow text-radar-purple") : "bg-lavender text-radar-purple"
            }`}
          >
            {t.count}
          </span>
        </Link>
      ))}
    </nav>
  );
}
