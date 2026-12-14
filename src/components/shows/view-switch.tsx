import Link from "next/link";
import { CalendarIcon, ListIcon } from "../icons";

/** List | Calendar switch at the top of All shows (Dina, 2026-12-08). */
export function ViewSwitch({ view, listHref, calendarHref, className = "" }: { view: "list" | "calendar"; listHref: string; calendarHref: string; className?: string }) {
  const item = "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-extrabold md:flex-none";
  const on = "bg-spotlight-yellow text-radar-purple";
  const off = "text-white hover:text-spotlight-yellow";
  return (
    <nav aria-label="Shows view" className={`flex gap-1 rounded-full bg-radar-plum p-1 ${className}`}>
      <Link href={listHref} aria-current={view === "list" ? "page" : undefined} className={`${item} ${view === "list" ? on : off}`}>
        <ListIcon size={18} />
        List
      </Link>
      <Link href={calendarHref} aria-current={view === "calendar" ? "page" : undefined} className={`${item} ${view === "calendar" ? on : off}`}>
        <CalendarIcon size={18} />
        Calendar
      </Link>
    </nav>
  );
}
