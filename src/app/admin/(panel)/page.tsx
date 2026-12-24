import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { PeriodPicker } from "@/components/admin/period-picker";
import { card, TopNumberCard } from "@/components/dashboard/ui";
import { CalendarIcon, EyeIcon, GlobeIcon, InstagramIcon, MicLineIcon, PeopleIcon, PinIcon, SaveIcon, StarIcon, TicketIcon, UserIcon } from "@/components/icons";
import { emptySlides, followerGain, gainText, instagramProblem, plural, problemCount } from "@/lib/admin-overview";
import { formatShowDate } from "@/lib/dates";
import { getAttention, getOverviewNumbers, type Attention, type OverviewNumbers, type QueueItem } from "@/lib/data/admin";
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

/** "Right now": today's numbers; the dates don't change them. */
function RightNow({ o }: { o: OverviewNumbers }) {
  const weekGain = followerGain(o.followers_week, o.followers);
  // Roles nobody has are left out, to keep the note short.
  const roles = [
    o.accounts.managers && plural(o.accounts.managers, "Manager"),
    o.accounts.moderators && plural(o.accounts.moderators, "Moderator"),
    o.accounts.members && plural(o.accounts.members, "Member"),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section aria-labelledby="right-now" className="flex flex-col gap-3">
      <h2 id="right-now" className={sectionTitle}>
        Right now <span className="font-bold tracking-normal normal-case">· today&apos;s numbers, the dates above don&apos;t change these</span>
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4 min-[88rem]:grid-cols-7">
        <TopNumberCard short label="Upcoming shows" icon={<CalendarIcon size={22} />} tile="bg-spotlight-yellow" value={n(o.upcoming_shows)} note={`${n(o.upcoming_7)} in the next 7 days`} />
        <TopNumberCard short label="Active tours" icon={<GlobeIcon size={22} />} tile="bg-[#E6DAF7]" value={n(o.active_tours)} note="with dates still to come" />
        <TopNumberCard short label="Comedians" icon={<MicLineIcon size={22} />} tile="bg-[#FFD3E2]" value={n(o.comedians)} note={`${n(o.comedians_verified)} verified`} />
        <TopNumberCard short label="Groups & clubs" icon={<PeopleIcon size={22} />} tile="bg-[#DDF5E5]" value={n(o.groups)} note={`${plural(o.clubs, "club")} · ${plural(o.organisers, "organiser")}`} />
        <TopNumberCard short label="Venues" icon={<PinIcon size={22} />} tile="bg-[#C9B0F2]" value={n(o.venues)} note={`in ${plural(o.venue_cities, "city", "cities")}`} />
        <TopNumberCard
          short
          label="Accounts"
          icon={<UserIcon size={22} />}
          tile="bg-[#FFF1B8]"
          value={n(o.accounts.total)}
          note={roles}
        />
        <TopNumberCard
          short
          label="Followers"
          icon={<InstagramIcon size={22} />}
          tile="bg-[#FFD3E2]"
          value={o.followers === null ? "–" : n(o.followers)}
          note={
            weekGain === null ? (
              "on Instagram"
            ) : (
              <>
                <strong className={weekGain > 0 ? "text-[#157A3F]" : weekGain < 0 ? "text-[#D12A1F]" : ""}>{gainText(weekGain)}</strong> on Instagram in the last 7 days
              </>
            )
          }
        />
      </div>
    </section>
  );
}

/** "In this period": numbers for the chosen dates, each with a link to its details. */
function InPeriod({ o, period, r }: { o: OverviewNumbers; period: Period; r: ReturnType<typeof periodRange> }) {
  const insights = (hash = "") => periodHref("/admin/insights", period, {}, hash);
  const gain = followerGain(o.followers_start, o.followers_end);
  // Spotlight clicks are kept per day only since the upgrade; All time adds up every placement instead.
  const spot = period.key === "all" ? o.spotlight_clicks_total : o.spotlight_clicks;
  const spotNote = period.key !== "all" && r.from < o.spotlight_daily_since ? `Counted by day since ${dayLabel(o.spotlight_daily_since)} · ` : "";
  return (
    <section aria-labelledby="in-period" className="flex flex-col gap-3">
      <h2 id="in-period" className={sectionTitle}>
        In this period <span className="font-bold tracking-normal normal-case">· {periodLabel(period, r)}</span>
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-6">
        <TopNumberCard
          short
          label="People"
          icon={<PeopleIcon size={22} />}
          tile="bg-[#DDF5E5]"
          value={n(o.people)}
          note={
            <>
              {r.from < PEOPLE_SINCE ? `Counted since ${dayLabel(PEOPLE_SINCE)} · ` : "Visitors each day, added up · "}
              <Link href={insights()} className="underline">
                details
              </Link>
            </>
          }
        />
        <TopNumberCard
          short
          label="Page views"
          icon={<EyeIcon size={22} />}
          tile="bg-[#E6DAF7]"
          value={n(o.views)}
          note={
            <>
              Shows, comedians, groups, tours ·{" "}
              <Link href={insights("per-day")} className="underline">
                details
              </Link>
            </>
          }
        />
        <TopNumberCard
          short
          label="Ticket clicks"
          icon={<TicketIcon size={22} />}
          tile="bg-[#FFD3E2]"
          value={n(o.clicks)}
          note={
            <>
              Sent to ticket sites ·{" "}
              <Link href={insights("ticket-sites")} className="underline">
                by site
              </Link>
            </>
          }
        />
        <TopNumberCard
          short
          label="Spotlight clicks"
          icon={<StarIcon size={22} />}
          tile="bg-spotlight-yellow"
          value={n(spot)}
          note={
            <>
              {spotNote || "On the homepage slides · "}
              <Link href="/admin/spotlight" className="underline">
                Spotlight
              </Link>
            </>
          }
        />
        <TopNumberCard
          short
          label="New followers"
          icon={<InstagramIcon size={22} />}
          tile="bg-[#FFD3E2]"
          value={gain === null ? "–" : `${gain > 0 ? "+" : ""}${n(gain)}`}
          note={
            <>
              On Instagram ·{" "}
              <Link href={insights("instagram")} className="underline">
                chart
              </Link>
            </>
          }
        />
        <TopNumberCard
          short
          label="New accounts"
          icon={<UserIcon size={22} />}
          tile="bg-[#FFF1B8]"
          value={n(o.new_accounts)}
          note={
            <>
              Sign-ups ·{" "}
              <Link href="/admin/accounts" className="underline">
                accounts
              </Link>
            </>
          }
        />
      </div>
    </section>
  );
}

/** One Needs attention card: pink top when something needs fixing, green with a tick when all is well. */
function AttentionCard({ title, count, ok, children }: { title: string; count: number | string; ok: string | false; children?: ReactNode }) {
  return (
    <section className={`${card} flex flex-col gap-2 border-t-[5px] ${ok ? "border-[#157A3F]" : "border-laugh-pink"}`}>
      <div className="flex items-center gap-2">
        <h3 className="flex-1 text-lg font-extrabold">{title}</h3>
        <span className={`min-w-8 rounded-full px-2 text-center text-sm font-extrabold ${ok ? "bg-lavender" : "bg-laugh-pink text-white"}`}>{count}</span>
      </div>
      {ok ? (
        <p className="flex items-center gap-1.5 text-sm font-bold text-[#157A3F]">
          <SaveIcon size={16} />
          {ok}
        </p>
      ) : (
        children
      )}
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

/** Needs attention: one card per kind of problem, with a quick way to fix it. */
function NeedsAttention({ a, igProblem }: { a: Attention; igProblem: string | null }) {
  const waiting = a.queue.reduce((t, q) => t + q.count, 0);
  const empty = emptySlides(a);
  const spotlightIssues = empty + a.spotlight_ending.length;
  const problems = problemCount(a, igProblem);
  return (
    <section aria-labelledby="attention" className="flex flex-col gap-4 rounded-[24px] border-[3px] border-laugh-pink bg-laugh-pink/5 p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="attention" className="font-display text-[26px] leading-none md:text-[30px]">
          NEEDS ATTENTION
        </h2>
        <span className={`rounded-full px-3 py-0.5 text-sm font-extrabold ${problems ? "bg-laugh-pink text-white" : "bg-[#157A3F] text-white"}`}>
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
                  action={<span className="rounded-full bg-laugh-pink px-2 text-xs font-extrabold text-white">{q.count}</span>}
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

        <AttentionCard title="Site errors (last 7 days)" count={a.errors.count} ok={a.errors.count === 0 && "No errors"}>
          <p className="text-sm">
            {plural(a.errors.count, "error")}, seen {plural(a.errors.times, "time")}.
          </p>
          <Link href="/admin/activity?tab=errors" className={`${link} self-start text-sm`}>
            See the errors
          </Link>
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

        <AttentionCard title="Instagram connection" count={igProblem ? "!" : "OK"} ok={!igProblem && `Connected${a.instagram?.token_ends ? `, token good until ${dayLabel(a.instagram.token_ends)}` : ""}`}>
          <p className="text-sm font-bold">{igProblem}</p>
          <Link href="/admin/insights#instagram" className={`${link} self-start text-sm`}>
            See Instagram on Insights
          </Link>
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
  const [o, a] = await Promise.all([getOverviewNumbers(r.from, r.to), getAttention()]);
  if (!o || !a) return <p className={card}>The overview could not be loaded. Please reload the page.</p>;
  const igProblem = instagramProblem(a.instagram, instagramConnected(), new Date(), today);

  return (
    <>
      <PeriodPicker period={period} range={r} base="/admin" today={today} />
      <RightNow o={o} />
      <InPeriod o={o} period={period} r={r} />
      <NeedsAttention a={a} igProblem={igProblem} />
    </>
  );
}

/** Admin overview (spec 11.5 item 1): numbers for any dates, then what needs fixing. */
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
