import type { Metadata } from "next";
import Link from "next/link";
import { after as afterResponse, connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { PeriodPicker } from "@/components/admin/period-picker";
import { card, TopNumberCard } from "@/components/dashboard/ui";
import { CalendarIcon, EyeIcon, GlobeIcon, InstagramIcon, MicLineIcon, PeopleIcon, PinIcon, SaveIcon, StarIcon, TicketIcon, UserIcon } from "@/components/icons";
import { cairoTime, emptySlides, followerGain, instagramProblem, pagesProblem, plural, problemCount, sitemapProblem, STORAGE_LIMITS, STORAGE_WARN, usedPercent } from "@/lib/admin-overview";
import { formatShowDate } from "@/lib/dates";
import { getAttention, getOverviewListings, getOverviewNumbers, getSiteHealth, type Attention, type OverviewListings, type OverviewNumbers, type QueueItem, type SiteHealth } from "@/lib/data/admin";
import { googleCheckDue } from "@/lib/google-search";
import { checkGoogleSearch, googleSearchConfigured } from "@/lib/google-search-server";
import { cairoToday, dayLabel, parsePeriod, PEOPLE_SINCE, periodHref, periodLabel, periodRange, type Period } from "@/lib/insights";
import { instagramConnected } from "@/lib/instagram-server";

export const metadata: Metadata = { title: "Overview" };

const QUEUE_LABELS: Record<QueueItem["type"], string> = {
  claims: "Claims",
  profiles: "New profiles",
  shows: "Shows",
  venues: "Venues",
  names: "Name changes",
};
const ago = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
};
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Cairo" }).replace(",", "");
const n = (v: number) => v.toLocaleString("en");

const sectionTitle = "text-xs font-extrabold tracking-[1.5px] text-radar-purple/70 uppercase";
const link = "font-extrabold underline hover:text-laugh-pink";

/** "+5", or "0" when nothing was added. */
const added = (v: number) => (v > 0 ? `+${n(v)}` : n(v));

function NumbersRow({ id, title, dates, className, children }: { id: string; title: string; dates: string; className: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className={sectionTitle}>
        {title} <span className="font-bold tracking-normal normal-case">· {dates}</span>
      </h2>
      <div className={`grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 ${className}`}>{children}</div>
    </section>
  );
}

/**
 * "Listings": shows and tours taking place in the chosen dates, and comedians, groups and
 * venues added in them. All time shows the whole site.
 */
function Listings({ l, all, dates }: { l: OverviewListings; all: boolean; dates: string }) {
  return (
    <NumbersRow id="listings" title="Listings" dates={dates} className="xl:grid-cols-5">
      <TopNumberCard short label="Shows" icon={<CalendarIcon size={22} />} tile="bg-spotlight-yellow" value={n(l.shows)} note={all ? `${n(l.shows_upcoming)} still to come` : "taking place in these dates"} />
      <TopNumberCard short label="Tours" icon={<GlobeIcon size={22} />} tile="bg-[#E6DAF7]" value={n(l.tours)} note={all ? `${n(l.tours_active)} with dates still to come` : "with a show in these dates"} />
      <TopNumberCard
        short
        label={all ? "Comedians" : "New comedians"}
        icon={<MicLineIcon size={22} />}
        tile="bg-[#FFD3E2]"
        value={all ? n(l.comedians) : added(l.comedians)}
        note={all ? `${n(l.verified)} verified` : `${n(l.comedians_total)} in total`}
      />
      <TopNumberCard
        short
        label={all ? "Groups & clubs" : "New groups & clubs"}
        icon={<PeopleIcon size={22} />}
        tile="bg-[#DDF5E5]"
        value={all ? n(l.groups) : added(l.groups)}
        note={all ? `${plural(l.clubs, "club")} · ${plural(l.organisers, "organiser")}` : `${n(l.groups_total)} in total`}
      />
      <TopNumberCard
        short
        label={all ? "Venues" : "New venues"}
        icon={<PinIcon size={22} />}
        tile="bg-[#C9B0F2]"
        value={all ? n(l.venues) : added(l.venues)}
        note={all ? `in ${plural(l.cities, "city", "cities")}` : `${n(l.venues_total)} in total`}
      />
    </NumbersRow>
  );
}

/** "Audience": visits, clicks, followers and accounts for the chosen dates, each with a link to its details. */
function Audience({ o, period, r, dates }: { o: OverviewNumbers; period: Period; r: ReturnType<typeof periodRange>; dates: string }) {
  const insights = (hash = "") => periodHref("/admin/insights", period, {}, hash);
  const all = period.key === "all";
  const gain = followerGain(o.followers_start, o.followers_end);
  // Spotlight clicks are kept per day only since the upgrade; All time adds up every placement instead.
  const spot = all ? o.spotlight_clicks_total : o.spotlight_clicks;
  const spotNote = !all && r.from < o.spotlight_daily_since ? `Counted by day since ${dayLabel(o.spotlight_daily_since)} · ` : "On the homepage slides · ";
  // Roles nobody has are left out, to keep the note short.
  const roles = [
    o.accounts.managers && plural(o.accounts.managers, "Manager"),
    o.accounts.moderators && plural(o.accounts.moderators, "Moderator"),
    o.accounts.members && plural(o.accounts.members, "Member"),
  ]
    .filter(Boolean)
    .map((role) => `${role} · `)
    .join("");
  const more = (href: string, text: string) => (
    <Link href={href} className="underline">
      {text}
    </Link>
  );
  return (
    <NumbersRow id="audience" title="Audience" dates={dates} className="xl:grid-cols-6">
      <TopNumberCard
        short
        label="People"
        icon={<PeopleIcon size={22} />}
        tile="bg-[#DDF5E5]"
        value={n(o.people)}
        note={
          <>
            {r.from < PEOPLE_SINCE ? `Counted since ${dayLabel(PEOPLE_SINCE)} · ` : "Visitors each day, added up · "}
            {more(insights(), "details")}
          </>
        }
      />
      <TopNumberCard short label="Page views" icon={<EyeIcon size={22} />} tile="bg-[#E6DAF7]" value={n(o.views)} note={<>Shows, comedians, groups, tours · {more(insights("per-day"), "details")}</>} />
      <TopNumberCard short label="Ticket clicks" icon={<TicketIcon size={22} />} tile="bg-[#FFD3E2]" value={n(o.clicks)} note={<>Sent to ticket sites · {more(insights("ticket-sites"), "by site")}</>} />
      <TopNumberCard
        short
        label="Spotlight clicks"
        icon={<StarIcon size={22} />}
        tile="bg-spotlight-yellow"
        value={n(spot)}
        note={
          <>
            {spotNote}
            {more("/admin/spotlight", "Spotlight")}
          </>
        }
      />
      <TopNumberCard
        short
        label={all ? "Followers" : "New followers"}
        icon={<InstagramIcon size={22} />}
        tile="bg-[#FFD3E2]"
        value={all ? (o.followers === null ? "–" : n(o.followers)) : gain === null ? "–" : added(gain)}
        note={
          <>
            {all || o.followers === null ? "On Instagram · " : `${n(o.followers)} on Instagram now · `}
            {more(insights("instagram"), "chart")}
          </>
        }
      />
      <TopNumberCard
        short
        label={all ? "Accounts" : "New accounts"}
        icon={<UserIcon size={22} />}
        tile="bg-[#FFF1B8]"
        value={all ? n(o.accounts.total) : added(o.new_accounts)}
        note={
          <>
            {all ? roles : `${n(o.accounts.total)} in total · `}
            {more("/admin/accounts", "accounts")}
          </>
        }
      />
    </NumbersRow>
  );
}

/**
 * One Needs attention card: the title on its own coloured strip (Dina picked A, 24 Dec 2026), pink
 * when something needs fixing, green with a tick below when all is well. `before` and `after` show either way.
 */
function AttentionCard({ title, count, ok, children, before, after }: { title: string; count: number | string; ok: string | false; children?: ReactNode; before?: ReactNode; after?: ReactNode }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-card bg-white">
      <div className={`flex items-center gap-2 px-4 py-3 md:px-6 ${ok ? "bg-[#DDF5E5]" : "bg-[#FFD3E2]"}`}>
        <h3 className="min-w-0 flex-1 text-lg leading-snug font-extrabold">{title}</h3>
        <span className={`min-w-8 shrink-0 rounded-full px-2 text-center text-sm font-extrabold ${ok ? "bg-white" : "bg-laugh-pink"}`}>{count}</span>
      </div>
      <div className="flex flex-col gap-2 px-4 pt-3 pb-4 md:px-6 md:pb-5">
        {before}
        {ok ? (
          <p className="flex items-center gap-1.5 text-sm font-bold text-[#157A3F]">
            <SaveIcon size={16} />
            {ok}
          </p>
        ) : (
          children
        )}
        {after}
      </div>
    </section>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col divide-y divide-radar-purple/10 text-sm">{children}</ul>;
}
function Row({ name, note, action }: { name: ReactNode; note?: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex min-h-10 items-center gap-3 py-1.5">
      <span className="min-w-0 flex-1 truncate font-bold">{name}</span>
      {note && <span className="shrink-0 text-xs text-radar-purple/70">{note}</span>}
      {action && <span className="shrink-0 text-sm">{action}</span>}
    </li>
  );
}
const More = ({ count, shown, href }: { count: number; shown: number; href: string }) =>
  count > shown ? <Row name={`+ ${n(count - shown)} more`} action={<Link href={href} className={link}>See all</Link>} /> : null;

/** Site health card for one Supabase free plan limit: a bar, pink from half full. */
function StorageCard({ title, bytes, limit, of }: { title: string; bytes: number; limit: number; of: string }) {
  const percent = usedPercent(bytes, limit);
  const high = percent >= STORAGE_WARN;
  const used = `${n(Math.max(1, Math.round(bytes / 1024 ** 2)))} MB of ${of} used`;
  return (
    <AttentionCard
      title={title}
      count={`${percent}%`}
      ok={!high && used}
      before={
        <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-lavender">
          <div className={`h-full rounded-full ${high ? "bg-laugh-pink" : "bg-[#157A3F]"}`} style={{ width: `${Math.min(100, percent)}%` }} />
        </div>
      }
      after={!high && <p className="text-xs text-radar-purple/70">Supabase free plan. Turns pink at {STORAGE_WARN}%.</p>}
    >
      <p className="text-sm font-bold">{used}. Over half of the free Supabase space is gone.</p>
    </AttentionCard>
  );
}

const searchConsole = (
  <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className={`${link} self-start text-sm`}>
    Open Search Console
  </a>
);

/**
 * Site health (Dina, 31 Dec 2026): is anything broken behind the scenes? Follower saves were
 * blocked for 9 days unnoticed, so this sits above Needs attention.
 */
function SiteHealthSection({ a, h, igProblem, now }: { a: Attention; h: SiteHealth | null; igProblem: string | null; now: Date }) {
  const g = h?.google ?? null;
  const report = g?.report ?? null;
  const pages = pagesProblem(g);
  const sitemap = sitemapProblem(g, now);
  const problems = [
    igProblem,
    a.errors.count > 0,
    h && pages,
    h && sitemap,
    h && usedPercent(h.db_bytes, STORAGE_LIMITS.db) >= STORAGE_WARN,
    h && usedPercent(h.file_bytes, STORAGE_LIMITS.files) >= STORAGE_WARN,
  ].filter(Boolean).length;
  return (
    <section aria-labelledby="site-health" className="flex flex-col gap-4 rounded-[24px] border-[3px] border-radar-plum bg-radar-plum/5 p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="site-health" className="font-display text-[26px] leading-none md:text-[30px]">
          SITE HEALTH
        </h2>
        <span className={`rounded-full px-3 py-0.5 text-sm font-extrabold ${problems ? "bg-laugh-pink" : "bg-[#157A3F] text-white"}`}>
          {problems ? plural(problems, "thing") : "All good"}
        </span>
        {g && <span className="text-xs text-radar-purple/80">Google checked {cairoTime(g.checked_at)}</span>}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <AttentionCard
          title="Instagram save"
          count={igProblem ? "!" : "OK"}
          ok={!igProblem && (h?.instagram_auto_at ? `Saved by itself ${cairoTime(h.instagram_auto_at)}` : "Connected")}
          after={!igProblem && a.instagram?.token_ends && <p className="text-xs text-radar-purple/70">Token good until {dayLabel(a.instagram.token_ends)}.</p>}
        >
          <p className="text-sm font-bold">{igProblem}</p>
          <Link href="/admin/insights#instagram" className={`${link} self-start text-sm`}>
            See the followers chart
          </Link>
        </AttentionCard>

        {h && (
          <AttentionCard
            title="Pages on Google"
            count={pages ? (g?.ok && report?.main.missing.length) || "!" : "OK"}
            ok={!pages && report ? `All ${report.main.checked} main pages are on Google` : false}
            after={
              report &&
              report.others.checked > 0 && (
                <p className="text-xs text-radar-purple/70">
                  {n(report.others.found)} of {n(report.others.checked)} city pages and upcoming shows are on Google too. New pages can take a few weeks.
                </p>
              )
            }
          >
            {g?.ok && report?.main.missing.length ? (
              <Rows>
                {report.main.missing.slice(0, 5).map((p) => (
                  <Row key={p} name={p === "/" ? "Homepage" : p} note="not on Google yet" />
                ))}
                {report.main.missing.length > 5 && <Row name={`+ ${n(report.main.missing.length - 5)} more`} />}
              </Rows>
            ) : (
              <p className="text-sm font-bold">{pages}</p>
            )}
            {searchConsole}
          </AttentionCard>
        )}

        {h && (
          <AttentionCard
            title="Sitemap"
            count={sitemap ? "!" : "OK"}
            ok={!sitemap && report?.sitemap?.read_at ? `Google read it ${cairoTime(report.sitemap.read_at)}, no errors` : false}
            after={<p className="text-xs text-radar-purple/70">The list of your pages that Google uses to find new ones.</p>}
          >
            <p className="text-sm font-bold">{sitemap}</p>
            {searchConsole}
          </AttentionCard>
        )}

        <AttentionCard title="Site errors (last 7 days)" count={a.errors.count} ok={a.errors.count === 0 && "No errors"}>
          <p className="text-sm">
            {plural(a.errors.count, "error")}, seen {plural(a.errors.times, "time")}.
          </p>
          <Link href="/admin/activity?tab=errors" className={`${link} self-start text-sm`}>
            See the errors
          </Link>
        </AttentionCard>

        {h && <StorageCard title="Database size" bytes={h.db_bytes} limit={STORAGE_LIMITS.db} of="500 MB" />}
        {h && <StorageCard title="Photos and posters" bytes={h.file_bytes} limit={STORAGE_LIMITS.files} of="1 GB" />}
      </div>
    </section>
  );
}

/** Needs attention: one card per kind of problem, with a quick way to fix it. */
function NeedsAttention({ a }: { a: Attention }) {
  const waiting = a.queue.reduce((t, q) => t + q.count, 0);
  const empty = emptySlides(a);
  const spotlightIssues = empty + a.spotlight_ending.length;
  const problems = problemCount(a);
  return (
    <section aria-labelledby="attention" className="flex flex-col gap-4 rounded-[24px] border-[3px] border-laugh-pink bg-laugh-pink/5 p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="attention" className="font-display text-[26px] leading-none md:text-[30px]">
          NEEDS ATTENTION
        </h2>
        <span className={`rounded-full px-3 py-0.5 text-sm font-extrabold ${problems ? "bg-laugh-pink" : "bg-[#157A3F] text-white"}`}>
          {problems ? plural(problems, "thing") : "All good"}
        </span>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <AttentionCard title="Review queue" count={waiting} ok={waiting === 0 && "Nothing waiting for review"}>
          <Rows>
            {a.queue
              .filter((q) => q.count > 0)
              .map((q) => (
                <Row
                  key={q.type}
                  name={QUEUE_LABELS[q.type]}
                  note={q.oldest ? `oldest ${ago(q.oldest)}` : undefined}
                  action={<span className="rounded-full bg-laugh-pink px-2 text-xs font-extrabold">{q.count}</span>}
                />
              ))}
          </Rows>
          <Link href="/admin/review" className={`${link} self-start text-sm`}>
            Open the Review queue
          </Link>
        </AttentionCard>

        <AttentionCard title="Next 7 days, no ticket link" count={a.no_ticket.count} ok={a.no_ticket.count === 0 && "Every show this week has a ticket link"}>
          <Rows>
            {a.no_ticket.items.map((s) => (
              <Row key={s.id} name={s.title} note={formatShowDate(new Date(s.starts_at))} action={<Link href={`/admin/shows/${s.id}/edit`} className={link}>Add link</Link>} />
            ))}
            <More count={a.no_ticket.count} shown={a.no_ticket.items.length} href="/admin/shows" />
          </Rows>
        </AttentionCard>

        <AttentionCard title="Upcoming shows, no poster" count={a.no_poster.count} ok={a.no_poster.count === 0 && "Every upcoming show has a poster"}>
          <Rows>
            {a.no_poster.items.map((s) => (
              <Row key={s.id} name={s.title} note={shortDate(s.starts_at)} action={<Link href={`/admin/shows/${s.id}/edit`} className={link}>Add poster</Link>} />
            ))}
            <More count={a.no_poster.count} shown={a.no_poster.items.length} href="/admin/shows" />
          </Rows>
        </AttentionCard>

        <AttentionCard title="Spotlight" count={spotlightIssues} ok={spotlightIssues === 0 && `All ${a.spotlight_slides} slides are taken`}>
          <Rows>
            {empty > 0 && (
              <Row
                name={a.spotlight_live === 0 ? "Nothing picked: no Spotlight on the homepage" : `${plural(empty, "empty slide")} of ${a.spotlight_slides}`}
                action={<Link href="/admin/spotlight" className={link}>Add a show</Link>}
              />
            )}
            {a.spotlight_ending.map((s, i) => (
              <Row key={i} name={s.title} note={`ends ${shortDate(s.ends_at)}`} action={<Link href="/admin/spotlight" className={link}>Extend</Link>} />
            ))}
          </Rows>
        </AttentionCard>

        <AttentionCard title="New messages" count={a.messages.count} ok={a.messages.count === 0 && "No new messages"}>
          <Rows>
            {a.messages.items.map((m, i) => (
              <Row key={i} name={m.name || "Someone"} note={m.topic ? `${m.topic} · ${ago(m.created_at)}` : ago(m.created_at)} />
            ))}
          </Rows>
          <Link href="/admin/messages" className={`${link} self-start text-sm`}>
            Read messages
          </Link>
        </AttentionCard>

        <AttentionCard title="Comedians with shows, no Manager" count={a.no_manager.count} ok={a.no_manager.count === 0 && "Every comedian with shows has a Manager"}>
          <p className="text-sm">
            {a.no_manager.items.map((c, i) => (
              <span key={c.id}>
                {i > 0 && ", "}
                <Link href={`/admin/comedians/${c.id}/edit`} className="font-bold underline hover:text-laugh-pink">
                  {c.name}
                </Link>
              </span>
            ))}
            {a.no_manager.count > a.no_manager.items.length && ` and ${n(a.no_manager.count - a.no_manager.items.length)} more`}
          </p>
          <p className="text-xs text-radar-purple/70">Comedians you added who perform soon. Invite them to claim their page.</p>
        </AttentionCard>

        <AttentionCard title="Finished tours" count={a.tours_done.count} ok={a.tours_done.count === 0 && "No finished tours still published"}>
          <Rows>
            {a.tours_done.items.map((t) => (
              <Row
                key={t.id}
                name={t.name}
                note={t.last ? `last ${shortDate(t.last)}` : "no dates"}
                action={<Link href={`/admin/shows/tours/${t.id}/edit`} className={link}>Edit</Link>}
              />
            ))}
            <More count={a.tours_done.count} shown={a.tours_done.items.length} href="/admin/shows?tab=tours" />
          </Rows>
          <p className="text-xs text-radar-purple/70">Every date has passed but the tour is still published. Add a date or archive it.</p>
        </AttentionCard>
      </div>
    </section>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const today = cairoToday();
  const period = parsePeriod(sp, today);
  const r = periodRange(period, today);
  const all = period.key === "all";
  const dates = periodLabel(period, r);
  const [l, o, a, h] = await Promise.all([getOverviewListings(all ? null : r), getOverviewNumbers(r.from, r.to), getAttention(), getSiteHealth()]);
  if (!l || !o || !a) return <p className={card}>The overview could not be loaded. Please reload the page.</p>;
  const now = new Date();
  const igProblem = instagramProblem(a.instagram, instagramConnected(), now, today, h?.instagram_auto_at);
  // Back-up for the daily check: ask Google after the page is sent when the last answer is old.
  if (h && googleSearchConfigured() && googleCheckDue(h.google)) afterResponse(() => checkGoogleSearch());

  return (
    <>
      <PeriodPicker period={period} range={r} base="/admin" today={today} />
      <Listings l={l} all={all} dates={dates} />
      <Audience o={o} period={period} r={r} dates={dates} />
      <SiteHealthSection a={a} h={h} igProblem={igProblem} now={now} />
      <NeedsAttention a={a} />
    </>
  );
}

/** Admin overview (spec 11.5 item 1): numbers for any dates, then site health and what needs fixing. */
export default function AdminOverviewPage({ searchParams }: PageProps<"/admin">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[32px] leading-none md:text-[44px]">OVERVIEW</h1>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} aria-busy="true" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
