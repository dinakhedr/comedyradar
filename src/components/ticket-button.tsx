import Link from "next/link";
import type { ShowRow } from "@/lib/data/types";
import { ticketsClickEvent } from "@/lib/analytics-events";
import { showHref, ticketLink } from "@/lib/show-display";
import { TrackedLink } from "./analytics/tracked-link";
import { TicketIcon } from "./icons";

const sizes = {
  sm: "px-4 py-2.5 text-sm",
  md: "px-5 py-3 text-[15px]",
  lg: "px-6 py-3.5 text-[17px]",
};

/**
 * Yellow "Get tickets" (or outline "Join waitlist" when sold out); `shortLabels` gives "Tickets" / "Waitlist" (phone cards).
 * `outline` (show cards, Dina 2026-11-28): Get tickets uses the same yellow outline as Join waitlist, so cards have less yellow.
 * Ticket links open the official seller in a new tab and send `get_tickets_click`.
 * Free Entry shows (Dina, 2026-12-02, option B): a pink ticket icon with "Free Entry"
 * ("Free" with `shortLabels`), plain text rather than a button.
 * Booking by phone (Dina, 2026-12-09): "Book" opens the show page, where the WhatsApp
 * and Call buttons are, so nobody calls from a card by mistake.
 */
export function TicketButton({
  show,
  size = "sm",
  sponsored = false,
  full = false,
  shortLabels = false,
  outline = false,
}: {
  show: ShowRow;
  size?: keyof typeof sizes;
  sponsored?: boolean;
  full?: boolean;
  shortLabels?: boolean;
  outline?: boolean;
}) {
  const width = full ? "w-full justify-center" : "";
  if (show.status === "sold_out") {
    return (
      <Link
        href={showHref(show)}
        className={`inline-flex min-h-11 items-center rounded-button border-2 border-spotlight-yellow font-extrabold text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple ${sizes[size]} ${width}`}
      >
        {shortLabels ? "Waitlist" : "Join waitlist"}
      </Link>
    );
  }
  if (show.free_entry) {
    const text = size === "sm" ? "text-[15px]" : size === "md" ? "text-base" : "text-lg";
    return (
      <span className={`inline-flex min-h-11 items-center gap-1.5 font-extrabold whitespace-nowrap text-laugh-pink ${text} ${full ? "w-full justify-center" : ""}`}>
        <TicketIcon size={size === "sm" ? 18 : 20} />
        {shortLabels ? "Free" : "Free Entry"}
      </span>
    );
  }
  const look = outline
    ? "border-2 border-spotlight-yellow text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple"
    : "bg-spotlight-yellow text-radar-purple hover:bg-white";
  const cls = `inline-flex min-h-11 items-center rounded-button font-extrabold ${look} ${sizes[size]} ${width}`;
  if (show.booking_phone) {
    return (
      <Link href={showHref(show)} className={cls} aria-label={`Book ${show.title}`}>
        Book
      </Link>
    );
  }
  const link = ticketLink(show);
  if (link.external) {
    return (
      <TrackedLink
        href={link.href}
        target="_blank"
        rel={sponsored ? "noopener sponsored" : "noopener"}
        data-ticket-show={show.id}
        className={cls}
        aria-label={`Get tickets for ${show.title}`}
        event={ticketsClickEvent({
          id: show.id,
          title: show.title,
          performer: show.headliner_name,
          city: show.city_name,
          zone: show.zone,
          ticketUrl: show.ticket_url,
        })}
      >
        {shortLabels ? "Tickets" : "Get tickets"}
      </TrackedLink>
    );
  }
  return (
    <Link href={link.href} className={cls} aria-label={`Get tickets for ${show.title}`}>
      {shortLabels ? "Tickets" : "Get tickets"}
    </Link>
  );
}
