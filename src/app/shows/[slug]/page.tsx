import type { Metadata } from "next";
import Link from "next/link";
import { KeepWithLastWord, VerifiedMark } from "@/components/verified/verified-seal";
import { contactHref } from "@/lib/contact";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { CardPill } from "@/components/badge";
import { Avatar, LineupCard, RoleTag, actRing, lineupRole } from "@/components/lineup-card";
import { NewsletterBand } from "@/components/newsletter-band";
import { CoverImage } from "@/components/placeholder-image";
import { ShowCard } from "@/components/show-card";
import { ShowActions } from "@/components/show/show-actions";
import { StickyTicketBar } from "@/components/show/sticky-ticket-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TrackedLink } from "@/components/analytics/tracked-link";
import { ticketsClickEvent } from "@/lib/analytics-events";
import { withReferral } from "@/lib/ticket-links";
import { bookingMessage, callHref, formatBookingPhone, whatsappHref } from "@/lib/booking-phone";
import { PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { formatShowDate } from "@/lib/dates";
import { getRelatedShows, getRenamedShowSlug, getShow, type Person, type ShowDetail } from "@/lib/data/show";
import type { ShowRow } from "@/lib/data/types";
import { audienceLine, formatLongDate, formatPrice, paragraphs, showBadges, ticketSite, timeLine } from "@/lib/show-page";
import { SITE_URL } from "@/lib/site";
import { joinNames } from "@/lib/show-display";
import { detailOpenGraph, langOf, posterOrBackup, sharePath, showPageTitle, fitTitle, metaDescription } from "@/lib/seo";
import { TrackView } from "@/components/page-tracker";
import { GROUP_LABEL, groupKind } from "@/lib/group-kind";
import { pageNow } from "@/lib/page-clock";
import { resized, responsive } from "@/lib/image-url";

const container = "mx-auto max-w-[1280px] px-[18px] md:px-8";
const h2 = "font-display text-[24px] md:text-[32px]";

export async function generateMetadata({ params }: PageProps<"/shows/[slug]">): Promise<Metadata> {
  const show = await showOrRedirect((await params).slug);
  if (!show) return { title: "Show not found" };
  const who = show.performers[0]?.name;
  const date = formatShowDate(new Date(show.starts_at)).split(" · ")[0];
  // Spec 12, with the show's own name first: "[Show]: [Comedian] live in [City], [Date]"
  // Kept to about 60 characters with " | Comedy Radar" (2026-12-24): drops the date first, then the city, then the comedian.
  const name = show.title.trim();
  const title = fitTitle(
    showPageTitle(show.title, who, show.city.name, date),
    who && `${name}: ${who} in ${show.city.name}`,
    who && `${name}: ${who}, ${date}`,
    `${name}: ${show.city.name}, ${date}`,
    `${name}, ${date}`,
    name,
  );
  const where = show.venue?.name ? `${show.venue.name}, ${show.city.name}` : show.city.name;
  const description = metaDescription(
    show.description,
    `${name}${who && name.toLowerCase() !== who.trim().toLowerCase() ? ` with ${who}` : ""} at ${where} on ${date}: showtime, directions and ticket links on Comedy Radar.`,
  );
  return {
    title,
    description,
    alternates: { canonical: `/shows/${show.slug}` },
    openGraph: detailOpenGraph(`/shows/${show.slug}`, title, description, posterOrBackup(show.poster_url, "show", show.slug, show.title)),
  };
}

/** The show, or a permanent redirect when `slug` is its link from before it was changed. */
async function showOrRedirect(slug: string): Promise<ShowDetail | null> {
  const show = await getShow(slug);
  if (show) return show;
  const now = await getRenamedShowSlug(slug);
  if (now) permanentRedirect(`/shows/${now}`);
  return null;
}

/** Show page (docs/website-spec.md, section 6.1). */
export default function ShowPage({ params }: PageProps<"/shows/[slug]">) {
  return (
    <>
      <SiteHeader />
      <main>
        <Suspense fallback={<ShowSkeleton />}>
          <ShowContent params={params} />
        </Suspense>
        <NewsletterBand />
      </main>
      <SiteFooter city={params.then(async (p) => (await getShow(p.slug))?.city.slug ?? null)} />
    </>
  );
}

function ShowSkeleton() {
  return (
    <div className={`${container} grid gap-6 pb-14 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-10`} aria-hidden="true">
      <div className="aspect-[3/4] rounded-[22px] bg-radar-plum md:rounded-[28px]" />
      <div className="flex flex-col gap-4">
        <div className="h-12 w-3/4 rounded-lg bg-radar-plum" />
        <div className="h-64 rounded-card bg-radar-plum" />
      </div>
    </div>
  );
}

/**
 * The tall show poster (or the only one), never cropped: the box follows the poster's own shape.
 * A very tall poster is capped at 3:4 (133% of the box width, the standard tall poster 896 × 1200) and the space
 * left at the sides shows a soft blurred copy of the same poster.
 */
function ShowPoster({ src, title, cancelled }: { src: string | null; title: string; cancelled: boolean }) {
  return (
    <div className="@container relative overflow-hidden rounded-[22px] bg-radar-plum md:rounded-[28px]">
      {src ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- posters come from Supabase Storage */}
          <img src={resized(src, 384)} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl brightness-75" />
          {/* eslint-disable-next-line @next/next/no-img-element -- posters come from Supabase Storage */}
          <img
            {...responsive(src, "(min-width: 768px) 40vw, 100vw")}
            alt={`Poster for ${title}`}
            fetchPriority="high"
            className="relative block h-auto max-h-[133.34cqw] w-full object-contain"
          />
        </>
      ) : (
        <CoverImage src={null} alt={`Poster for ${title}`} iconSize={88} className="aspect-[3/4] w-full" />
      )}
      {cancelled && <span aria-hidden="true" className="absolute inset-0 bg-radar-purple/55" />}
    </div>
  );
}

/**
 * Booking by phone (Dina, 2026-12-09): yellow WhatsApp (opens a chat with the booking
 * message typed in) and outline Call. Taps count as ticket clicks (data-ticket-via).
 */
function PhoneButtons({ show, phone, id, compact = false }: { show: ShowDetail; phone: string; id?: string; compact?: boolean }) {
  const event = (site: string) =>
    ticketsClickEvent({ id: show.id, title: show.title, performer: show.performers[0]?.name, city: show.city.name, zone: show.zone, site });
  const size = compact ? "min-h-11 px-3.5 py-2.5 text-[15px]" : "min-h-12 p-4 text-[17px] md:text-lg";
  return (
    <div id={id} className={`flex shrink-0 flex-wrap justify-end gap-2 ${compact ? "" : "w-full"}`}>
      {show.booking_whatsapp && (
        <TrackedLink
          href={whatsappHref(phone, bookingMessage(show.title, show.starts_at))}
          target="_blank"
          rel="noopener"
          data-ticket-show={show.id}
          data-ticket-via="whatsapp"
          event={event("whatsapp")}
          aria-label={`Book ${show.title} on WhatsApp`}
          className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] bg-spotlight-yellow font-extrabold text-radar-purple hover:bg-white ${size} ${compact ? "" : "flex-1"}`}
        >
          <WhatsAppIcon size={18} />
          WhatsApp
        </TrackedLink>
      )}
      {show.booking_calls && (
        <TrackedLink
          href={callHref(phone)}
          data-ticket-show={show.id}
          data-ticket-via="call"
          event={event("phone")}
          aria-label={`Call ${formatBookingPhone(phone)} to book ${show.title}`}
          className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] border-2 border-spotlight-yellow font-extrabold text-spotlight-yellow hover:bg-spotlight-yellow hover:text-radar-purple ${size} ${compact ? "" : "flex-1"}`}
        >
          <PhoneIcon size={18} />
          Call
        </TrackedLink>
      )}
    </div>
  );
}

function TicketCta({ show, id, compact = false }: { show: ShowDetail; id?: string; compact?: boolean }) {
  if (show.status === "published" && show.booking_phone) {
    return <PhoneButtons show={show} phone={show.booking_phone} id={id} compact={compact} />;
  }
  // Free Entry with no booking link (phone sticky bar): the pink words instead of "Tickets soon".
  if (show.free_entry && show.status === "published" && !show.ticket_url) {
    return (
      <span id={id} className="flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2 text-[15px] font-extrabold text-laugh-pink">
        <TicketIcon />
        Free Entry
      </span>
    );
  }
  if (show.status !== "published" || !show.ticket_url) {
    const text = show.status === "sold_out" ? "Sold out" : "Tickets soon";
    return (
      <span
        id={id}
        className={`block rounded-[14px] border-2 border-plum-line text-center font-extrabold text-lavender-text ${
          compact ? "shrink-0 whitespace-nowrap px-4 py-3 text-[15px]" : "p-4 text-[17px] md:text-lg"
        }`}
      >
        {text}
      </span>
    );
  }
  return (
    <TrackedLink
      id={id}
      href={withReferral(show.ticket_url, show.slug)}
      target="_blank"
      rel="noopener"
      data-ticket-show={show.id}
      event={ticketsClickEvent({
        id: show.id,
        title: show.title,
        performer: show.performers[0]?.name,
        city: show.city.name,
        zone: show.zone,
        ticketUrl: show.ticket_url,
      })}
      className={`block rounded-[14px] bg-spotlight-yellow text-center font-extrabold text-radar-purple hover:bg-white ${
        compact ? "shrink-0 whitespace-nowrap px-[18px] py-3 text-[15px] md:px-7" : "p-4 text-[17px] md:text-lg"
      }`}
    >
      {/* Free Entry (Dina, 2026-12-02): the link is a booking link. */}
      {show.free_entry ? "Book a spot" : "Get tickets"}
    </TrackedLink>
  );
}

function performerPageHref(p: ShowDetail["performers"][number]) {
  return p.kind === "group" ? `/groups/${p.slug}` : `/comedians/${p.slug}`;
}

function LineupRow({ performers }: { performers: ShowDetail["performers"] }) {
  return (
    <ul aria-label="Lineup" className="flex flex-wrap gap-x-6 gap-y-3">
      {performers.map((p) => {
        // Same label and ring as "On stage" (Dina, 2027-01-02), under the name: the photo is too small to hold it.
        const role = p.kind === "comedian" ? lineupRole(p) : null;
        return (
          <li key={`${p.kind}:${p.id}`} className="flex items-center gap-3">
            <Avatar person={p} ring={role?.ring ?? actRing(p)} size="h-11 w-11 md:h-12 md:w-12" />
            <div className="flex min-w-0 flex-col items-start gap-0.5">
              <Link href={performerPageHref(p)} className="text-[17px] leading-tight font-extrabold text-spotlight-yellow hover:text-white md:text-[19px]">
                <KeepWithLastWord text={p.name}>
                  <VerifiedMark kind={p.kind} slug={p.slug} size={18} className="ml-1.5" />
                </KeepWithLastWord>
              </Link>
              {role && <RoleTag role={role} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function PerformerRow({ show }: { show: ShowDetail }) {
  const main = show.performers[0];
  if (!main) return null;
  // A group, club or show organiser (Dina, 2026-12-08 / 2026-12-17) stands on its own line;
  // with "Show all comedians equally" ticked, the comedians follow side by side on the line below.
  const isGroup = main.kind === "group";
  // "Show all comedians equally" (Dina, 2026-12-01, option B): everyone side by side, like the main act.
  // Only comedians in the lineup lines, never a group, club or organiser (Dina, 2026-12-18).
  const comedians = show.performers.slice(1).filter((p) => p.kind === "comedian");
  if (show.equal_lineup && comedians.length > 0 && !isGroup) return <LineupRow performers={[main, ...comedians]} />;
  const href = performerPageHref(main);
  const sub =
    main.kind === "group"
      ? `${GROUP_LABEL[groupKind(main)]}${main.members.length ? ` · ${main.members.length} comedians` : ""}`
      : comedians.length > 0
        ? `With ${joinNames(comedians.map((p) => p.name))}`
        : "Comedian";
  const lead = (
    <div className="flex items-center gap-3">
      <Avatar person={main} ring={actRing(main)} size="h-11 w-11 md:h-12 md:w-12" />
      <div className="flex min-w-0 flex-col">
        <Link href={href} className="text-[17px] font-extrabold text-spotlight-yellow hover:text-white md:text-[19px]">
          <KeepWithLastWord text={main.name}>
            <VerifiedMark kind={main.kind} slug={main.slug} size={18} className="ml-1.5" />
          </KeepWithLastWord>
        </Link>
        <span className="text-[13px] text-lavender-text md:text-small">{sub}</span>
      </div>
    </div>
  );
  if (!(isGroup && show.equal_lineup && comedians.length > 0)) return lead;
  return (
    <div className="flex flex-col gap-4">
      {lead}
      <LineupRow performers={comedians} />
    </div>
  );
}

function DetailsPanel({ show }: { show: ShowDetail }) {
  const starts = new Date(show.starts_at);
  const ends = show.ends_at ? new Date(show.ends_at) : null;
  const cancelled = show.status === "cancelled";
  const price = formatPrice(show.price_min, show.price_max, show.currency);
  const free = show.free_entry;
  // A free show with no booking link: nothing to press, so the box only says Free Entry.
  const walkIn = free && show.status === "published" && !show.ticket_url && !show.booking_phone;
  const phone = show.status === "published" && show.booking_phone ? formatBookingPhone(show.booking_phone) : null;
  const audience = audienceLine(show.language, show.age_rating);
  const site = ticketSite(show.ticket_url);
  const place = [show.venue?.address, show.city.name, show.city.country_name].filter(Boolean).join(", ");
  const strike = cancelled ? "line-through text-lavender-text" : "";

  return (
    <div className="flex flex-col gap-3 rounded-[18px] bg-radar-plum p-4 md:gap-3.5 md:rounded-[20px] md:px-[22px] md:py-5">
      <div className="flex gap-3">
        <CalendarIcon />
        <div>
          <p className={`text-[15px] font-extrabold md:text-base ${strike}`}>{formatLongDate(starts)}</p>
          <p className={`text-[13px] text-lavender-text md:text-small ${cancelled ? "line-through" : ""}`}>{timeLine(starts, ends, show.doors_at ? new Date(show.doors_at) : null)}</p>
        </div>
      </div>
      <div className="flex gap-3">
        <PinIcon />
        <div>
          <p className={`text-[15px] font-extrabold md:text-base ${strike}`}>
            {show.venue ? (
              <KeepWithLastWord text={show.venue.name}>
                <VerifiedMark kind="venue" slug={show.venue.slug} size={16} className="ml-1.5" />
              </KeepWithLastWord>
            ) : (
              "Venue to be announced"
            )}
          </p>
          <p className="text-[13px] text-lavender-text md:text-small">
            {place}
            {show.venue?.map_url && !cancelled && (
              <>
                {" · "}
                <a href={show.venue.map_url} target="_blank" rel="noopener" className="font-extrabold text-spotlight-yellow hover:text-white">
                  Get directions
                </a>
              </>
            )}
          </p>
        </div>
      </div>
      {audience && (
        <div className="flex gap-3">
          <SpeechIcon />
          <div>
            <p className="text-[15px] font-extrabold md:text-base">{audience}</p>
            <p className="text-[13px] text-lavender-text md:text-small">As listed by the organiser</p>
          </div>
        </div>
      )}
      {cancelled ? (
        <p className="border-t-2 border-plum-line pt-3 text-base">No tickets are on sale for this show.</p>
      ) : (
        <>
          <div className="relative flex items-center justify-between gap-3 rounded-[14px] border-2 border-dashed border-plum-line bg-plum-deep py-3 pl-3.5 pr-3 md:px-4 md:py-3.5">
            <span aria-hidden="true" className="absolute -left-[9px] top-1/2 size-4 -translate-y-1/2 rounded-full bg-radar-plum" />
            <span aria-hidden="true" className="absolute -right-[9px] top-1/2 size-4 -translate-y-1/2 rounded-full bg-radar-plum" />
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.08em] text-lavender-text">
                <TicketIcon />
                {free ? "Entry" : phone ? "Book by phone" : "Tickets"}
              </p>
              {free ? (
                <p id={walkIn ? "main-tickets" : undefined} className="mt-0.5 whitespace-nowrap text-base font-extrabold text-laugh-pink md:text-lg">
                  Free Entry
                </p>
              ) : (
                price && <p className="mt-0.5 whitespace-nowrap text-[15px] font-extrabold md:text-base">{price}</p>
              )}
            </div>
            {!walkIn && <TicketCta show={show} id="main-tickets" compact />}
          </div>
          {free && show.status === "published" ? (
            <p className="flex gap-1.5 text-xs text-lavender-text md:text-[13px]">
              <InfoIcon />
              <span>
                {walkIn ? "No ticket needed. Just show up." : "Free, but the organiser asks you to book first"}
                {phone ? (
                  <>
                    {" on "}
                    <span className="font-bold whitespace-nowrap text-white">{phone}</span>.
                  </>
                ) : walkIn ? null : "."}
              </span>
            </p>
          ) : phone ? (
            <p className="flex gap-1.5 text-xs text-lavender-text md:text-[13px]">
              <InfoIcon />
              <span>
                Bookings are taken by the organiser on <span className="font-bold whitespace-nowrap text-white">{phone}</span>. Comedy Radar only lists the show.
              </span>
            </p>
          ) : show.status === "published" && site && (
            <p className="flex gap-1.5 text-xs text-lavender-text md:text-[13px]">
              <InfoIcon />
              <span>
                Tickets are sold by <span className="font-bold text-white">{site}</span>. Comedy Radar only lists the show.
              </span>
            </p>
          )}
        </>
      )}
      <Link
        href={contactHref("wrong_detail", `${SITE_URL}/shows/${show.slug}`)}
        className="self-center text-xs font-bold text-lavender-text underline hover:text-white md:text-[13px]"
      >
        Something wrong? Report a correction
      </Link>
    </div>
  );
}

/**
 * "On stage" (Dina, 2026-12-17): only the comedians, never the group card. The show's own
 * lineup; a plain group show with no comedians tagged lists the group's members instead.
 */
function OnStage({ show }: { show: ShowDetail }) {
  const lineup: (Person & { special_guest?: boolean; opening_act?: boolean; host?: boolean })[] = show.performers.filter((p) => p.kind === "comedian");
  const main = show.performers[0];
  const comedians =
    lineup.length === 0 && main?.kind === "group" && groupKind(main) === "group" ? main.members : lineup;
  if (comedians.length === 0) return null;

  return (
    <section aria-labelledby="on-stage" className={`${container} flex flex-col gap-3 pb-8 md:gap-5 md:pb-14`}>
      <h2 id="on-stage" className={h2}>
        On <span className="text-spotlight-yellow">stage</span>
      </h2>
      <LineupCard group={null} comedians={comedians} />
    </section>
  );
}

function Venue({ show }: { show: ShowDetail }) {
  const v = show.venue;
  if (!v) return null;
  const address = [v.address, show.city.name, show.city.country_name].filter(Boolean).join(", ");
  return (
    <section aria-labelledby="the-venue" className={`${container} flex flex-col gap-3 pb-8 md:gap-5 md:pb-14`}>
      <h2 id="the-venue" className={h2}>
        The venue
      </h2>
      <div className="flex flex-col gap-3 rounded-[18px] bg-radar-plum p-4 md:flex-row md:items-center md:justify-between md:gap-6 md:rounded-[24px] md:p-6">
        <div className="flex gap-3">
          <PinIcon />
          <div className="flex flex-col gap-1">
            <h3 className="text-[17px] font-extrabold md:text-xl">
              <Link href={`/venues/${v.slug}`} className="hover:text-spotlight-yellow">
                {v.name}
              </Link>
            </h3>
            <p className="text-small text-lavender-text">{address}</p>
            {v.capacity ? <p className="text-small text-lavender-text">Capacity {v.capacity.toLocaleString("en-US")}</p> : null}
          </div>
        </div>
        <div className="flex gap-2">
          {v.map_url && (
            <a
              href={v.map_url}
              target="_blank"
              rel="noopener"
              className="flex min-h-11 flex-1 items-center justify-center rounded-button bg-spotlight-yellow px-4 text-sm font-extrabold text-radar-purple hover:bg-white md:flex-none md:text-[15px]"
            >
              Get directions
            </a>
          )}
          <Link
            href={`/venues/${v.slug}`}
            className="flex min-h-11 flex-1 items-center justify-center rounded-button border-2 border-plum-line px-4 text-sm font-bold hover:border-spotlight-yellow md:flex-none md:text-[15px]"
          >
            <span className="md:hidden">Venue shows</span>
            <span className="hidden md:inline">All shows at this venue</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

function ShowRowSection({ id, title, accent, href, shows, now }: { id: string; title: string; accent: React.ReactNode; href: string; shows: ShowRow[]; now: Date }) {
  if (shows.length === 0) return null;
  return (
    <section aria-labelledby={id} className={`${container} flex flex-col gap-3 pb-8 md:gap-5 md:pb-14`}>
      <div className="flex items-end justify-between gap-3">
        <h2 id={id} className="font-display text-[22px] md:text-[32px]">
          {title} {accent}
        </h2>
        <Link href={href} className="text-small font-extrabold text-spotlight-yellow hover:text-white md:text-base">
          See all
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:gap-5">
        {shows.map((s) => (
          <ShowCard key={s.id} show={s} now={now} />
        ))}
      </div>
    </section>
  );
}

function performerLd(p: ShowDetail["performers"][number]) {
  return {
    "@type": p.kind === "group" ? "PerformingGroup" : "Person",
    name: p.name,
    url: `${SITE_URL}/${p.kind === "group" ? "groups" : "comedians"}/${p.slug}`,
  };
}

function eventJsonLd(show: ShowDetail) {
  const status =
    show.status === "cancelled" ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled";
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: show.title,
    startDate: show.starts_at,
    ...(show.ends_at ? { endDate: show.ends_at } : {}),
    eventStatus: status,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    url: `${SITE_URL}/shows/${show.slug}`,
    image: show.poster_url
      ? [...new Set([show.poster_url, show.poster_tall_url].filter(Boolean))]
      : [`${SITE_URL}${sharePath("show", show.slug)}`],
    ...(show.description ? { description: show.description } : {}),
    location: {
      "@type": "Place",
      name: show.venue?.name ?? show.city.name,
      address: {
        "@type": "PostalAddress",
        ...(show.venue?.address ? { streetAddress: show.venue.address } : {}),
        addressLocality: show.city.name,
        addressCountry: show.city.country_code,
      },
    },
    performer: show.performers.map(performerLd),
    // Organizers differ per show and are not stored, so the headliner (first
    // billed comedian or group) stands in as the organizer (Dina, 2026-11-30).
    ...(show.performers[0] ? { organizer: performerLd(show.performers[0]) } : {}),
    ...(show.free_entry ? { isAccessibleForFree: true } : {}),
    ...(show.free_entry && !show.ticket_url && show.status !== "cancelled"
      ? { offers: { "@type": "Offer", price: 0, priceCurrency: show.currency, availability: "https://schema.org/InStock" } }
      : {}),
    ...(show.ticket_url && show.status !== "cancelled"
      ? {
          offers: {
            "@type": "Offer",
            url: show.ticket_url,
            availability: show.status === "sold_out" ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
            ...(show.free_entry
              ? { price: 0, priceCurrency: show.currency }
              : show.price_min != null
                ? { price: show.price_min, priceCurrency: show.currency }
                : {}),
          },
        }
      : {}),
  };
}

async function ShowContent({ params }: { params: PageProps<"/shows/[slug]">["params"] }) {
  const { slug } = await params;
  const show = await showOrRedirect(slug);
  if (!show) notFound();

  const now = await pageNow();
  const cancelled = show.status === "cancelled";
  const badges = showBadges(show, show.performers, now);
  // "More from" = only the main act's own other shows (Dina, 2026-12-17), not shows that
  // happen to share a lineup comedian or group member.
  const lead = show.performers[0];
  const related = await getRelatedShows(
    show.id,
    show.city.slug,
    lead?.kind === "comedian" ? [lead.id] : [],
    lead?.kind === "group" ? [lead.id] : [],
  );
  const about = paragraphs(show.description);
  const goodToKnow = (show.good_to_know ?? []).map((x) => x.trim()).filter(Boolean);
  const main = show.performers[0];
  const location = [show.venue?.name, show.venue?.address, show.city.name].filter(Boolean).join(", ");

  return (
    <>
      <TrackView kind="show_view" id={show.id} />
      <script
        type="application/ld+json"
        // JSON-LD for search engines; "<" is escaped so the text cannot close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd(show)).replace(/</g, "\\u003c") }}
      />
      <nav aria-label="Breadcrumb" className={`${container} pt-1 pb-3 text-[13px] text-lavender-text md:pt-2 md:pb-5 md:text-small`}>
        <Link href="/" className="hidden hover:text-white md:inline">
          Home
        </Link>
        <span aria-hidden="true" className="hidden md:inline">
          {" "}›{" "}
        </span>
        <Link href="/shows" className="hover:text-white">
          Shows
        </Link>{" "}
        <span aria-hidden="true">›</span>{" "}
        <Link href={`/shows/city/${show.city.slug}`} className="hover:text-white">
          {show.city.name}
        </Link>{" "}
        <span aria-hidden="true">›</span> <span className="font-bold text-white">{show.title}</span>
      </nav>

      {cancelled && (
        <div className={`${container} pb-5`}>
          <div role="status" className="flex items-center gap-4 rounded-2xl bg-laugh-pink px-4 py-4 text-radar-purple md:px-[22px] md:py-[18px]">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-radar-purple text-[22px] font-extrabold text-laugh-pink">
              !
            </span>
            <div className="flex flex-col gap-0.5">
              <strong className="text-[17px] md:text-lg">This show was cancelled</strong>
              <span className="text-small md:text-[15px]">If you bought tickets, contact the ticket seller about refunds.</span>
            </div>
          </div>
        </div>
      )}

      <section className={`${container} grid gap-5 pb-8 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:items-start md:gap-10 md:pb-14`}>
        <ShowPoster src={show.poster_tall_url} title={show.title} cancelled={cancelled} />

        <div className="flex flex-col gap-3.5 md:gap-[18px]">
          <div className="flex flex-wrap gap-1.5 md:gap-2">
            {badges.map((b) => (
              <CardPill key={b.label} tone={b.tone} icon={b.icon} large>
                {b.label}
              </CardPill>
            ))}
          </div>
          <h1
            className={`font-display text-[36px] leading-[1.02] md:text-[52px] md:leading-none ${
              cancelled ? "text-lavender-text line-through decoration-laugh-pink" : ""
            }`}
          >
            <bdi lang={langOf(show.title)}>{show.title}</bdi>
          </h1>
          <PerformerRow show={show} />
          {show.tour && (
            <Link
              href={`/tours/${show.tour.slug}`}
              className="block rounded-xl bg-radar-plum px-3.5 py-3 text-small font-bold hover:bg-plum-deep md:self-start md:rounded-full md:px-4 md:py-2"
            >
              Part of <span className="font-extrabold text-spotlight-yellow">{show.tour.name}</span> · see all dates ›
            </Link>
          )}
          <DetailsPanel show={show} />
          {cancelled ? (
            main && (
              <Link
                href={main.kind === "group" ? `/groups/${main.slug}` : `/comedians/${main.slug}`}
                className="inline-flex min-h-12 items-center justify-center self-start rounded-button bg-spotlight-yellow px-5 font-extrabold text-radar-purple hover:bg-white"
              >
                See {main.name}&apos;s next shows
              </Link>
            )
          ) : (
            <ShowActions
              id={show.id}
              slug={show.slug}
              title={show.title}
              startsAt={show.starts_at}
              endsAt={show.ends_at}
              location={location}
              siteUrl={SITE_URL}
            />
          )}
        </div>
      </section>

      {(about.length > 0 || goodToKnow.length > 0) && (
        <section className={`${container} grid gap-6 pb-8 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-10 md:pb-14`}>
          {about.length > 0 && (
            <div className="flex flex-col gap-2.5 md:gap-3.5">
              <h2 id="about-show" className={h2}>
                About the show
              </h2>
              <div className="flex flex-col gap-3 text-[15px] leading-6 text-lavender md:text-[17px] md:leading-7">
                {about.map((p, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          )}
          {goodToKnow.length > 0 && (
            <div className="flex flex-col gap-2.5 md:gap-3.5">
              <h2 className={h2}>Good to know</h2>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-[21px] text-lavender md:gap-2 md:text-base md:leading-6">
                {goodToKnow.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <OnStage show={show} />
      <Venue show={show} />

      {main && (
        <ShowRowSection
          now={now}
          id="more-from"
          title="More from"
          accent={<span className="text-spotlight-yellow">{main.name}</span>}
          href={main.kind === "group" ? `/groups/${main.slug}` : `/comedians/${main.slug}`}
          shows={related.fromPerformers}
        />
      )}
      <ShowRowSection
        now={now}
        id="more-in"
        title="More in"
        accent={<span className="text-laugh-pink">{show.city.name}</span>}
        href={`/shows/city/${show.city.slug}`}
        shows={related.inCity}
      />

      {!cancelled && (
        <StickyTicketBar targetId="main-tickets" dateLine={formatShowDate(new Date(show.starts_at))}>
          <TicketCta show={show} compact />
        </StickyTicketBar>
      )}
    </>
  );
}

function CalendarIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="mt-0.5 shrink-0 text-spotlight-yellow">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10 H21 M8 3 V7 M16 3 V7" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="mt-0.5 shrink-0 text-spotlight-yellow">
      <path d="M12 21 C7 15 5 12 5 9 A7 7 0 0 1 19 9 C19 12 17 15 12 21 Z" />
      <circle cx="12" cy="9" r="2.5" />
    </svg>
  );
}

function SpeechIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 shrink-0 text-spotlight-yellow">
      <path d="M4 5 H16 A2 2 0 0 1 18 7 V13 A2 2 0 0 1 16 15 H10 L6 19 V15 H4 A2 2 0 0 1 2 13 V7 A2 2 0 0 1 4 5 Z M6 9 H14 M6 12 H11" />
    </svg>
  );
}

function TicketIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-spotlight-yellow">
      <path d="M3 8 V6 H21 V8 A2 2 0 0 0 21 12 A2 2 0 0 0 21 16 V18 H3 V16 A2 2 0 0 0 3 12 A2 2 0 0 0 3 8 Z" />
      <path d="M14 6 V18" strokeDasharray="2 2.5" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="mt-px shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11 V16.5 M12 7.8 V7.9" />
    </svg>
  );
}
