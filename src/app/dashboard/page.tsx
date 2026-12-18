import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowDownIcon, ArrowUpIcon, CopyIcon, EditIcon, IdCardIcon, MapIcon, PlusIcon, SoldOutIcon, TicketIcon, WhatsAppIcon } from "@/components/icons";
import { card, yellowBtn } from "@/components/dashboard/ui";
import { AccessTabs } from "@/components/admin/access-tabs";
import { CopyButton } from "@/components/dashboard/copy-button";
import { CoverImage } from "@/components/placeholder-image";
import { siteOrigin } from "@/components/profiles/claim-item";
import { updateShowStatus } from "@/app/actions/shows";
import { getOverviewPlus, type OvShow, type OverviewPlus, type ProfileHealth } from "@/lib/data/overview";
import { firstName, pickProfile, profileStatus, ROLE_LABELS, SHOW_STATUS_LABELS, type ManagedProfile } from "@/lib/dashboard";
import { formatShowDate } from "@/lib/dates";
import { countIncomingRequests, getMyProfiles, getMyVenues, requireAccount, type ManagedVenue } from "@/lib/data/dashboard";
import { getMyInvites } from "@/lib/data/team";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { ShowStatusPill, StatusPill } from "@/components/status";
import { dashboardHome } from "@/lib/account-forms";

export const metadata: Metadata = { title: "Overview" };

const TZ = "Africa/Cairo";
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleString("en-GB", { timeZone: TZ, ...o });
const n = (v: number) => v.toLocaleString("en");

function Svg({ d, size = 22 }: { d: React.ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d}
    </svg>
  );
}
const CalendarIcon = () => <Svg d={<><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10 H20.5 M8 3 V7 M16 3 V7" /></>} size={26} />;
const EyeIcon = () => <Svg d={<><path d="M2 12 C5 6.5 9 4.5 12 4.5 C15 4.5 19 6.5 22 12 C19 17.5 15 19.5 12 19.5 C9 19.5 5 17.5 2 12 Z" /><circle cx="12" cy="12" r="3" /></>} size={26} />;
const PercentIcon = () => <Svg d={<><path d="M19 5 L5 19" /><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /></>} size={26} />;
const UserPlusIcon = () => <Svg d={<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20 A6.5 6.5 0 0 1 15.5 20" /><path d="M19 8 V14 M16 11 H22" /></>} size={24} />;
const LinkIcon = () => <Svg d={<><path d="M10 14 A4 4 0 0 0 15.7 14 L19 10.7 A4 4 0 0 0 13.3 5 L12 6.3" /><path d="M14 10 A4 4 0 0 0 8.3 10 L5 13.3 A4 4 0 0 0 10.7 19 L12 17.7" /></>} size={18} />;

/** Change against the 30 days before: green with an up arrow, or a quiet down arrow. */
function Trend({ now, before }: { now: number; before: number }) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  if (pct === 0) return null;
  const up = pct > 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${up ? "bg-[#DDF5E5] text-[#1E6B3A]" : "bg-lavender text-radar-purple/80"}`}
    >
      {up ? <ArrowUpIcon size={13} /> : <ArrowDownIcon size={13} />}
      {Math.abs(pct)}%<span className="sr-only">{up ? " more" : " fewer"} than the 30 days before</span>
    </span>
  );
}

/** Number card with a large coloured icon tile on the left (Dina picked layout A, 18 Dec 2026). */
function NumberCard({ label, value, note, icon, tile, trend }: { label: string; value: string; note: string; icon: React.ReactNode; tile: string; trend?: React.ReactNode }) {
  return (
    <div className={`${card} flex items-center gap-4`}>
      <span className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-radar-purple ${tile}`}>{icon}</span>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-bold text-radar-purple/80">{label}</span>
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display text-[32px] leading-none">{value}</span>
          {trend}
        </span>
        <span className="text-xs text-radar-purple/70">{note}</span>
      </div>
    </div>
  );
}

const bigBtn = "inline-flex min-h-16 items-center justify-center gap-3 rounded-2xl border-2 px-4 text-base font-extrabold text-radar-purple";
const onPurple =
  "inline-flex min-h-11 items-center gap-2 rounded-button border-2 border-white/35 bg-white/10 px-3 text-sm font-extrabold whitespace-nowrap text-white hover:bg-white/20";

function countdown(starts: Date) {
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
  const diff = Math.round((Date.parse(day(starts)) - Date.parse(day(new Date()))) / 86_400_000);
  if (diff <= 0) return "TODAY";
  if (diff === 1) return "TOMORROW";
  return `IN ${diff} DAYS`;
}

function NextShow({ s, origin }: { s: OvShow | undefined; origin: string }) {
  if (!s) {
    return (
      <section aria-labelledby="next-show" className="flex flex-col items-start gap-3 rounded-card bg-radar-purple p-4 text-white md:p-6">
        <h2 id="next-show" className="text-sm font-extrabold tracking-wider text-spotlight-yellow uppercase">
          Next show
        </h2>
        <p className="text-base text-white/90">No upcoming shows yet. Add your next date and it shows up here with its numbers.</p>
        <Link href="/dashboard/shows/new" className={yellowBtn}>
          <PlusIcon /> Add a show
        </Link>
      </section>
    );
  }
  const d = new Date(s.starts_at);
  const live = s.status === "published" || s.status === "sold_out";
  const url = `${origin}/shows/${s.slug}`;
  return (
    <section aria-labelledby="next-show" className="flex flex-col gap-5 rounded-card bg-radar-purple p-4 text-white sm:flex-row md:p-6">
      <span className="aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-xl bg-radar-plum sm:w-32">
        <CoverImage src={s.poster} alt="" iconSize={28} className="h-full w-full" tone="deep" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5">
        <h2 id="next-show" className="text-xs font-extrabold tracking-wider text-spotlight-yellow uppercase">
          Next show · {countdown(d)}
        </h2>
        <p className="text-2xl leading-tight font-black">{s.title}</p>
        <p className="text-sm text-white/85">
          {fmt(d, { weekday: "short", day: "numeric", month: "short" })}, {fmt(d, { hour: "numeric", minute: "2-digit", hour12: true })}
          {[s.venue_name, s.city_name].filter(Boolean).length > 0 && <> · {[s.venue_name, s.city_name].filter(Boolean).join(", ")}</>}
          {s.performers.length > 0 && <> · {s.performers.join(", ")}</>}
        </p>
        <p className="flex flex-wrap items-center gap-2 text-sm text-white/85">
          <ShowStatusPill status={s.status} label={SHOW_STATUS_LABELS[s.status as keyof typeof SHOW_STATUS_LABELS]} />
          {live && !s.hasBooking && <span className="rounded-md bg-laugh-pink px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-stage-black uppercase">No ticket link</span>}
          <span>
            {n(s.views)} page views · {n(s.clicks)} ticket clicks
          </span>
        </p>
        <div className="mt-1 flex flex-wrap gap-2">
          <Link href={`/dashboard/shows/${s.id}/edit`} className={`${yellowBtn} min-h-11 text-sm`}>
            <EditIcon size={18} /> Edit show
          </Link>
          {live && <CopyButton url={url} label="Copy link" icon={<LinkIcon />} className={onPurple} />}
          {live && (
            <a href={`https://wa.me/?text=${encodeURIComponent(`${s.title} ${url}`)}`} target="_blank" rel="noopener noreferrer" className={onPurple}>
              <WhatsAppIcon size={18} /> WhatsApp
            </a>
          )}
          {s.status === "published" && (
            <form action={updateShowStatus}>
              <input type="hidden" name="action" value="sold_out" />
              <input type="hidden" name="show_ids" value={s.id} />
              <button type="submit" className={onPurple}>
                <SoldOutIcon size={18} /> Mark sold out
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

function Chart({ daily }: { daily: OverviewPlus["daily"] }) {
  const max = Math.max(1, ...(daily ?? []).map((d) => d.views));
  const label = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <section aria-labelledby="last30" className={`${card} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="last30" className="text-heading font-extrabold">
          Last 30 days
        </h2>
        <span className="flex gap-4 text-xs text-radar-purple/75">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-radar-purple" />
            Page views
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-spotlight-yellow" />
            Ticket clicks
          </span>
        </span>
      </div>
      {!daily ? (
        <p className="text-sm text-radar-purple/75">The daily chart isn&apos;t available yet.</p>
      ) : (
        <>
          <ul className="flex items-stretch pb-7" aria-label="Page views and ticket clicks for each of the last 30 days">
            {daily.map((d, i) => {
              const tick = (daily.length - 1 - i) % 5 === 0;
              return (
                <li key={d.day} className="relative flex flex-1 flex-col" title={`${label(d.day)}: ${d.views} views, ${d.clicks} clicks`}>
                  <span className="flex h-36 items-end gap-px border-b-2 border-radar-purple/40 px-[1.5px]">
                    <span className="block w-1/2 rounded-t bg-radar-purple" style={{ height: `${(d.views / max) * 100}%`, minHeight: d.views ? 2 : 0 }} />
                    <span className="block w-1/2 rounded-t bg-spotlight-yellow" style={{ height: `${(d.clicks / max) * 100}%`, minHeight: d.clicks ? 2 : 0 }} />
                  </span>
                  {tick && (
                    <span aria-hidden="true" className="absolute top-full left-1/2 flex -translate-x-1/2 flex-col items-center text-[11px] whitespace-nowrap text-radar-purple/70">
                      <span className="mb-0.5 block h-2 w-0.5 bg-radar-purple/50" />
                      {label(d.day)}
                    </span>
                  )}
                  <span className="sr-only">
                    {label(d.day)}: {d.views} page views, {d.clicks} ticket clicks
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

type Todo = { key: string; title: string; note: string; href?: string; action?: string };

function Attention({ items }: { items: Todo[] }) {
  return (
    <section aria-labelledby="attention" className={`${card} flex flex-col gap-2`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="attention" className="text-heading font-extrabold">
          Needs your attention
        </h2>
        {items.length > 0 && (
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-spotlight-yellow px-2 text-xs font-extrabold">{items.length}</span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="text-base text-radar-purple/80">Nothing needs you right now.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-radar-purple/10">
          {items.map((t) => (
            <li key={t.key} className="flex items-center gap-3 py-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-laugh-pink" aria-hidden="true" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-extrabold">{t.title}</span>
                <span className="text-sm text-radar-purple/75">{t.note}</span>
              </span>
              {t.href && t.action && (
                <Link href={t.href} className="inline-flex min-h-11 shrink-0 items-center rounded-button border-2 border-radar-purple/20 px-3 text-sm font-extrabold hover:bg-lavender">
                  {t.action}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const PAST_LABEL: Record<string, string> = { sold_out: "Sold out", cancelled: "Cancelled", published: "Ended" };
const iconLink = "inline-flex h-11 w-11 items-center justify-center rounded-button border-2 border-radar-purple/15 hover:bg-lavender";

function ShowsTable({ shows, past }: { shows: OvShow[]; past?: boolean }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="text-radar-purple/75">
          <tr className="border-b border-radar-purple/10">
            <th scope="col" className="py-2 pr-3 font-bold">Date</th>
            <th scope="col" className="py-2 pr-3 font-bold">Show</th>
            <th scope="col" className="py-2 pr-3 font-bold">Venue</th>
            <th scope="col" className="py-2 pr-3 font-bold">City</th>
            <th scope="col" className="py-2 pr-3 font-bold">{past ? "Result" : "Status"}</th>
            <th scope="col" className="py-2 pr-3 text-right font-bold">Views</th>
            <th scope="col" className="py-2 pr-3 text-right font-bold">Ticket clicks</th>
            <th scope="col" className="py-2 font-bold">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shows.map((s) => (
            <tr key={s.id} className="border-b border-radar-purple/10 last:border-0">
              <td className="py-3 pr-3 font-bold whitespace-nowrap">{formatShowDate(new Date(s.starts_at))}</td>
              <td className="w-[38%] max-w-[360px] py-3 pr-3 align-top">
                <span dir="auto" className="block font-extrabold">{s.title}</span>
                {s.performers.length > 0 && <span className="block text-radar-purple/70 [overflow-wrap:anywhere]">{s.performers.join(", ")}</span>}
              </td>
              <td className="py-3 pr-3">{s.venue_name ?? "—"}</td>
              <td className="py-3 pr-3">{s.city_name ?? "—"}</td>
              <td className="py-3 pr-3">
                {past ? (
                  <StatusPill status={s.status === "sold_out" ? "published" : s.status === "cancelled" ? "cancelled" : "archived"} label={PAST_LABEL[s.status] ?? "Ended"} />
                ) : (
                  <ShowStatusPill status={s.status} label={SHOW_STATUS_LABELS[s.status as keyof typeof SHOW_STATUS_LABELS]} />
                )}
              </td>
              <td className="py-3 pr-3 text-right font-bold">{n(s.views)}</td>
              <td className="py-3 pr-3 text-right font-bold">{n(s.clicks)}</td>
              <td className="py-3 text-right whitespace-nowrap">
                {past ? (
                  <Link href={`/dashboard/shows/new?from=${s.id}`} aria-label={`Duplicate ${s.title}`} title="Duplicate show" className={iconLink}>
                    <CopyIcon />
                  </Link>
                ) : (
                  <Link href={`/dashboard/shows/${s.id}/edit`} aria-label={`Edit ${s.title}`} title="Edit show" className={iconLink}>
                    <EditIcon />
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Meter({ done, total }: { done: number; total: number }) {
  const pct = Math.round((done / total) * 100);
  return (
    <span className="flex items-center gap-2.5">
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-lavender" aria-hidden="true">
        <span className="block h-full bg-spotlight-yellow" style={{ width: `${pct}%` }} />
      </span>
      <span className="text-xs font-extrabold">{pct}% complete</span>
    </span>
  );
}

function venueHealth(v: ManagedVenue): ProfileHealth {
  const checks: [boolean, string][] = [
    [!!v.logo_url, "logo"],
    [!!v.address?.trim(), "address"],
    [!!v.map_url?.trim(), "map link"],
    [!!(v.website || v.instagram_url || v.facebook_url), "website or social link"],
  ];
  return { id: v.id, done: checks.filter((c) => c[0]).length, total: checks.length, missing: checks.filter((c) => !c[0]).map((c) => c[1]) };
}

function Missing({ h }: { h: ProfileHealth | undefined }) {
  if (!h) return null;
  return (
    <>
      <Meter done={h.done} total={h.total} />
      <span className="text-xs text-radar-purple/75">{h.missing.length ? `Missing: ${h.missing.join(", ")}` : "Complete"}</span>
    </>
  );
}

function ProfileHealthCard({ p, h }: { p: ManagedProfile; h: ProfileHealth | undefined }) {
  const status = profileStatus(p);
  const href = p.status === "published" ? `/${p.kind === "group" ? "groups" : "comedians"}/${p.slug}` : null;
  return (
    <li className="flex items-start gap-3 rounded-card border border-radar-purple/10 bg-white p-3">
      <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
        <CoverImage src={p.photo_url} alt="" iconSize={24} className="h-full w-full" tone="deep" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="truncate font-extrabold">{p.name}</span>
        <span className="text-sm text-radar-purple/75">
          {p.kind === "group" ? "Group" : "Comedian"} · {ROLE_LABELS[p.role]}
        </span>
        <span>
          <StatusPill status={status.kind} label={status.label} />
        </span>
        {p.role === "manager" && <Missing h={h} />}
        <span className="flex flex-wrap gap-3">
          <Link href={`/dashboard/p/${p.slug}/edit${p.kind === "group" ? "?type=group" : ""}`} className="text-sm font-extrabold underline">
            {p.role === "manager" ? "Edit" : "Open"}
            <span className="sr-only"> {p.name}</span>
          </Link>
          {href && (
            <Link href={href} className="text-sm font-extrabold underline">
              View page<span className="sr-only"> of {p.name}</span>
            </Link>
          )}
        </span>
      </span>
    </li>
  );
}

function VenueHealthCard({ v }: { v: ManagedVenue }) {
  const manager = v.role !== "moderator";
  return (
    <li className="flex items-start gap-3 rounded-card border border-radar-purple/10 bg-white p-3">
      <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
        <CoverImage src={v.logo_url} alt="" iconSize={24} className="h-full w-full" tone="deep" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="truncate font-extrabold">{v.name}</span>
        <span className="text-sm text-radar-purple/75">
          Venue · {v.city} · {manager ? "Manager" : "Moderator"}
        </span>
        {v.status !== "published" && (
          <span>
            <StatusPill status="pending" label="Not live" />
          </span>
        )}
        {manager && <Missing h={venueHealth(v)} />}
        <span className="flex flex-wrap gap-3">
          <Link href={`/dashboard/venues/${v.id}`} className="text-sm font-extrabold underline">
            {manager ? "Edit" : "Open"}
            <span className="sr-only"> {v.name}</span>
          </Link>
          {v.status === "published" && (
            <Link href={`/venues/${v.slug}`} className="text-sm font-extrabold underline">
              View page<span className="sr-only"> of {v.name}</span>
            </Link>
          )}
        </span>
      </span>
    </li>
  );
}

async function OverviewContent({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const sp = await searchParams;
  const [account, profiles, waiting, invites, venues] = await Promise.all([
    requireAccount(),
    getMyProfiles(),
    countIncomingRequests(),
    getMyInvites(),
    getMyVenues(),
  ]);
  // Team invitations have their own banners below; this counts the other requests.
  const requests = Math.max(0, waiting - invites.length);
  // Members with no pages (and nothing waiting) have no dashboard yet: their home is My account.
  if (dashboardHome({ profiles: profiles.length + venues.length, invites: invites.length, isSuperAdmin: account.is_super_admin }) === "/account") {
    const q = sp.welcome === "1" ? "?welcome=1" : sp.password === "updated" ? "?password=updated" : "";
    redirect(`/account${q}`);
  }
  const picked = pickProfile(profiles, sp.p);
  const [o, origin] = await Promise.all([getOverviewPlus(profiles, picked), siteOrigin()]);
  const welcome = sp.welcome === "1";
  const passwordUpdated = sp.password === "updated";
  const team = sp.team === "joined" ? "You joined the team. Their profiles are now in your dashboard." : sp.team === "declined" ? "You declined the invitation." : null;

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      {(welcome || passwordUpdated) && (
        <SuccessNote>{welcome ? "Your email is confirmed. Welcome to Comedy Radar!" : "Your new password is saved."}</SuccessNote>
      )}
      {team && (
        <SuccessNote>{team}</SuccessNote>
      )}
      {invites.map((i) => (
        <p key={i.token} className="rounded-card border-2 border-laugh-pink bg-white px-4 py-3 font-bold">
          {i.owner_name} invited you to their team.{" "}
          <Link href={`/team/invite/${i.token}`} className="font-extrabold underline">
            See the invitation
          </Link>
        </p>
      ))}
      {account.is_suspended && (
        <ErrorNote stay>This account is suspended. Please contact comedyradarnetwork@gmail.com.</ErrorNote>
      )}

      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[36px] leading-none md:text-[48px]">HI, {firstName(account.display_name).toUpperCase()}</h1>
        <p className="text-base text-radar-purple/80">
          {picked
            ? `Showing ${picked.name} only.`
            : profiles.length === 0
              ? "Welcome! Your profiles will show up here."
              : profiles.length === 1
                ? "You manage 1 profile."
              : `You manage ${profiles.length} profiles.`}
        </p>
        {venues.length > 0 && (
          <p className="text-base text-radar-purple/80">
            {venues.length === 1 ? "Venue" : "Venues"} you manage:{" "}
            {venues.map((v, i) => (
              <span key={v.id}>
                {i > 0 && ", "}
                <Link href={`/dashboard/venues/${v.id}`} className="font-extrabold underline">
                  {v.name}
                </Link>
              </span>
            ))}
          </p>
        )}
      </div>


      {(() => {
        const rate = o.views ? Math.round((o.clicks / o.views) * 100) : 0;
        const todos: Todo[] = [];
        if (requests > 0)
          todos.push({ key: "req", title: requests === 1 ? "1 request is waiting for your answer" : `${requests} requests are waiting for your answer`, note: "Link requests from other pages", href: "/dashboard/requests", action: "Open" });
        for (const s of o.noBooking.slice(0, 3))
          todos.push({ key: `nb-${s.id}`, title: `${s.title} on ${fmt(new Date(s.starts_at), { weekday: "short", day: "numeric", month: "short" })} has no ticket link`, note: "People can't book from Comedy Radar yet", href: `/dashboard/shows/${s.id}/edit`, action: "Add link" });
        if (o.drafts.length)
          todos.push({
            key: "drafts",
            title: o.drafts.length === 1 ? `${o.drafts[0].title} is still a draft` : `${o.drafts.length} upcoming shows are still drafts`,
            note: "Drafts stay private until you send them",
            href: o.drafts.length === 1 ? `/dashboard/shows/${o.drafts[0].id}/edit` : "/dashboard/shows",
            action: o.drafts.length === 1 ? "Open" : "See shows",
          });
        for (const p of (picked ? [picked] : profiles).filter((x) => x.role === "manager")) {
          const h = o.health.get(p.id);
          if (h && h.missing.length)
            todos.push({ key: `h-${p.id}`, title: `${p.name}: add ${h.missing.slice(0, 2).join(" and ")}`, note: "Complete pages show up better in search", href: `/dashboard/p/${p.slug}/edit${p.kind === "group" ? "?type=group" : ""}`, action: "Edit" });
        }
        if (o.pendingReview > 0)
          todos.push({ key: "review", title: o.pendingReview === 1 ? "1 item is waiting for Comedy Radar review" : `${o.pendingReview} items are waiting for Comedy Radar review`, note: "Profiles and shows; nothing to do for now" });

        const showsCount = profiles.length + venues.length;
        return (
          <>
            <section aria-label="Numbers" className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-4">
              <NumberCard label="Upcoming shows" value={n(o.upcomingCount)} note="From today on" icon={<CalendarIcon />} tile="bg-spotlight-yellow" />
              <NumberCard label="Page views" value={n(o.views)} note="Last 30 days" icon={<EyeIcon />} tile="bg-[#E6DAF7]" trend={<Trend now={o.views} before={o.prevViews} />} />
              <NumberCard label="Ticket clicks" value={n(o.clicks)} note="Last 30 days" icon={<TicketIcon size={26} />} tile="bg-[#FFD3E2]" trend={<Trend now={o.clicks} before={o.prevClicks} />} />
              <NumberCard label="Click rate" value={`${rate}%`} note="Ticket clicks per page view" icon={<PercentIcon />} tile="bg-[#DDF5E5]" />
            </section>

            <section aria-label="Quick actions" className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-4">
              <Link href="/dashboard/shows/new" className={`${bigBtn} border-spotlight-yellow bg-spotlight-yellow hover:bg-spotlight-yellow/80`}>
                <PlusIcon size={24} /> Add a show
              </Link>
              <Link href="/dashboard/tours/new" className={`${bigBtn} border-radar-purple/15 bg-white hover:bg-lavender`}>
                <MapIcon size={24} /> Add a tour
              </Link>
              <Link href="/dashboard/team?tab=invite" className={`${bigBtn} border-radar-purple/15 bg-white hover:bg-lavender`}>
                <UserPlusIcon /> Invite member
              </Link>
              <Link href="/dashboard/profiles/new" className={`${bigBtn} border-radar-purple/15 bg-white hover:bg-lavender`}>
                <IdCardIcon size={24} /> Create or claim a profile
              </Link>
            </section>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start">
              <div className="flex min-w-0 flex-col gap-6">
                <NextShow s={o.upcoming[0]} origin={origin} />
                <Chart daily={o.daily} />
              </div>
              <Attention items={todos} />
            </div>

            <section aria-labelledby="shows" className={`${card} flex flex-col gap-3`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="shows" className="text-heading font-extrabold">
                  Shows
                </h2>
                <Link href="/dashboard/shows/new" className={`${yellowBtn} text-sm`}>
                  <PlusIcon /> Add a show
                </Link>
              </div>
              <AccessTabs
                label="Shows"
                idPrefix="ovshows"
                tabs={[
                  {
                    id: "upcoming",
                    label: "Upcoming",
                    count: o.upcomingCount,
                    content:
                      o.upcoming.length === 0 ? (
                        <p className="text-base text-radar-purple/80">No upcoming shows yet.</p>
                      ) : (
                        <ShowsTable shows={o.upcoming} />
                      ),
                  },
                  {
                    id: "past",
                    label: "Past",
                    count: o.pastCount,
                    content:
                      o.past.length === 0 ? (
                        <p className="text-base text-radar-purple/80">No past shows yet.</p>
                      ) : (
                        <>
                          <ShowsTable shows={o.past} past />
                          <p className="text-sm text-radar-purple/75">The copy icon makes a new draft from a past show, with the same details, so you only pick the new date.</p>
                        </>
                      ),
                  },
                ]}
              />
              {(o.upcomingCount > o.upcoming.length || o.pastCount > o.past.length) && (
                <p className="text-sm text-radar-purple/75">
                  Showing up to {o.upcoming.length > o.past.length ? o.upcoming.length : o.past.length} in each list.{" "}
                  <Link href="/dashboard/shows" className="font-extrabold underline">
                    See all shows
                  </Link>
                </p>
              )}
            </section>

            <section aria-labelledby="my-profiles" className={`${card} flex flex-col gap-4`}>
              <div className="flex items-center gap-3">
                <h2 id="my-profiles" className="text-heading font-extrabold">
                  My profiles
                </h2>
                {showsCount > 0 && (
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-spotlight-yellow px-2 text-xs font-extrabold">{showsCount}</span>
                )}
              </div>
              {showsCount === 0 ? (
                <p className="text-base text-radar-purple/80">
                  You don&apos;t manage any profile yet.{" "}
                  <Link href="/dashboard/profiles/new" className="font-extrabold underline">
                    Create your comedian or group page, or claim the one already on Comedy Radar
                  </Link>
                  .
                </p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {profiles.map((p) => (
                    <ProfileHealthCard key={`${p.kind}-${p.id}`} p={p} h={o.health.get(p.id)} />
                  ))}
                  {venues.map((v) => (
                    <VenueHealthCard key={`venue-${v.id}`} v={v} />
                  ))}
                </ul>
              )}
            </section>
          </>
        );
      })()}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your dashboard">
      <div className="h-12 w-64 rounded-lg bg-white" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 animate-pulse rounded-card bg-white" />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-card bg-white" />
    </div>
  );
}

/** Dashboard overview (spec 11.4 item 3). */
export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <OverviewContent searchParams={searchParams} />
    </Suspense>
  );
}
