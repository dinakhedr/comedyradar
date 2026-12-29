"use client";

import { useActionState, useId, useMemo, useState } from "react";
import { adminSaveShow, saveShow, type ShowState } from "@/app/actions/shows";
import { AdminSaveRow } from "@/components/admin/admin-save-row";
import { errorCls, FormMessage, inputCls, labelCls } from "@/components/auth/fields";
import { card, outlineBtn, yellowBtn } from "@/components/dashboard/ui";
import { MemberPicker } from "@/components/profiles/create-form";
import { PerformerPicker } from "@/components/shows/performer-picker";
import { CityPicker } from "@/components/shows/city-picker";
import { ShowCard } from "@/components/show-card";
import { MegaphoneIcon, MicLineIcon, StarIcon } from "@/components/icons";
import { PosterFields, usePosterCheck } from "./poster-fields";
import type { ShowRow } from "@/lib/data/types";
import type { ManagedProfile } from "@/lib/dashboard";
import type { CityOption, EditableShow, MyVenueOption, TourOption, VenueOption } from "@/lib/data/my-shows";
import { bookingMessage, phoneForInput } from "@/lib/booking-phone";
import { AGE_RATINGS, cairoToIso, CURRENCIES, isoToCairo, MAX_GOOD_TO_KNOW, SHOW_LANGUAGES, SIGNAL_REQUESTS } from "@/lib/show-forms";
import { SubmitButton } from "@/components/submit-button";
import { SITE_URL } from "@/lib/site";
import { cleanShowSlug, suggestShowSlug } from "@/lib/show-slug";

const Optional = () => <span className="font-bold text-radar-purple/70"> (optional)</span>;

export function Field({ label, error, hint, optional, children }: { label: string; error?: string; hint?: string; optional?: boolean; children: (id: string, describedBy?: string) => React.ReactNode }) {
  const id = useId();
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className={labelCls}>
        {label}
        {optional && <Optional />}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-radar-purple/75">
          {hint}
        </p>
      )}
      {children(id, describedBy)}
      {error && (
        <p id={`${id}-err`} className={errorCls}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Add or edit a show, with a live preview of its card (spec 11.4 item 4). */
export function ShowForm({
  profiles,
  cities,
  venues,
  tours,
  show,
  copy,
  defaultPerformer,
  admin = false,
  myVenues = [],
  anyPerformers = [],
}: {
  profiles: ManagedProfile[];
  cities: CityOption[];
  venues: VenueOption[];
  tours: TourOption[];
  /** Venues this account manages (venue Managers add shows there with any performer). */
  myVenues?: MyVenueOption[];
  /** Every published comedian and group, for a venue show. */
  anyPerformers?: ManagedProfile[];
  /** Admin > Add new show: any profile, and a status to pick. */
  admin?: boolean;
  /** Editing this show. */
  show?: EditableShow | null;
  /** A show to copy (Duplicate): everything but the date. */
  copy?: EditableShow | null;
  defaultPerformer?: string;
}) {
  const [state, action, pending] = useActionState<ShowState, FormData>(admin ? adminSaveShow : saveShow, {});
  const e = state.errors ?? {};
  const src = show ?? copy ?? null;
  // What was typed, sent back when the form had errors (React clears the other fields after a submit).
  const back = state.input;
  const when = show ? isoToCairo(show.starts_at) : { date: "", time: copy ? isoToCairo(copy.starts_at).time : "" };
  const doors = show?.doors_at ? isoToCairo(show.doors_at).time : copy?.doors_at ? isoToCairo(copy.doors_at).time : "";

  // Venue show (Dina, 8 Dec 2026): added by a venue Manager at their venue, any performer, always reviewed first.
  const srcVenue = myVenues.find((v) => v.id === src?.added_by_venue_id);
  const [venueShowId, setVenueShowId] = useState<string>(
    admin ? "" : (srcVenue?.id ?? (show ? "" : profiles.length === 0 && myVenues.length ? myVenues[0].id : "")),
  );
  const venueShow = myVenues.find((v) => v.id === venueShowId) ?? null;
  // Editing a show keeps how it was added; a new show can switch when the account has both.
  const canSwitch = !admin && !show && myVenues.length > 0 && profiles.length > 0;
  const choices = venueShow ? anyPerformers : profiles;
  const [performer, setPerformer] = useState(src?.performer ?? defaultPerformer ?? (profiles.length === 1 && !venueShowId ? `${profiles[0].kind === "group" ? "g" : "c"}:${profiles[0].id}` : ""));
  const [title, setTitle] = useState(src?.title ?? "");
  const [linkEdited, setLinkEdited] = useState(back?.slug_edited === "1");
  const [linkTyped, setLinkTyped] = useState(back?.slug_edited === "1" ? (back.slug ?? "") : (show?.slug ?? ""));
  const [date, setDate] = useState(when.date);
  const [time, setTime] = useState(when.time);
  const [cityId, setCityId] = useState(src?.city_id ?? "");
  const [venueId, setVenueId] = useState(src?.venue_id ?? "");
  const [ticket, setTicket] = useState(src?.ticket_url ?? "");
  // Booking by phone (Dina, 2026-12-09): a ticket link OR a number for WhatsApp and/or calls.
  const [booking, setBooking] = useState<"link" | "phone">(back ? (back.booking === "phone" ? "phone" : "link") : src?.booking_phone ? "phone" : "link");
  const [phone, setPhone] = useState(back?.booking_phone ?? (src?.booking_phone ? phoneForInput(src.booking_phone) : ""));
  const [whatsapp, setWhatsapp] = useState(back ? back.booking_whatsapp === "on" : (src?.booking_whatsapp ?? true));
  const [calls, setCalls] = useState(back ? back.booking_calls === "on" : (src?.booking_calls ?? true));
  // Free Entry (Dina, 2026-12-02): no tickets to buy, so the price boxes hide and the link is an optional booking link.
  const [free, setFree] = useState(back ? back.free_entry === "on" : (src?.free_entry ?? false));
  // The card preview shows the wide poster, or the tall one if that is all there is.
  const [poster, setPoster] = useState<string | null>(src?.poster_url ?? src?.poster_tall_url ?? null);
  // The tour picked below: a tour date may use the tour's posters, so its own are optional.
  const [tourPick, setTourPick] = useState(back?.tour_id ?? src?.tour_id ?? "");
  const [lineup, setLineup] = useState(show?.lineup ?? []);
  const lineupStart = admin && !show && copy ? copy.lineup.map((m) => ({ id: m.id, name: m.name })) : [];
  // Comedians tagged with "Add comedians to the lineup", for the live preview.
  const [tagged, setTagged] = useState(lineupStart);
  // Newly tagged comedians starred as special guests before the first save (Dina, 2026-12-17).
  // Duplicate keeps the copied show's special guests and opening acts (Dina, 2026-12-18).
  const [newGuests, setNewGuests] = useState<Set<string>>(() => new Set(admin && !show && copy ? copy.lineup.filter((m) => m.special_guest).map((m) => m.id) : []));
  // Newly tagged comedians marked as opening act before the first save (Dina, 2026-12-17).
  const [newOpeners, setNewOpeners] = useState<Set<string>>(() => new Set(admin && !show && copy ? copy.lineup.filter((m) => m.opening_act && !m.special_guest).map((m) => m.id) : []));
  // Newly tagged comedians marked as host before the first save (Dina, 2026-12-30).
  const [newHosts, setNewHosts] = useState<Set<string>>(() => new Set(admin && !show && copy ? copy.lineup.filter((m) => m.host).map((m) => m.id) : []));
  // One role only: marking one clears the other two.
  const flip = (set: typeof setNewGuests, ...others: (typeof setNewGuests)[]) => (cid: string) => {
    set((s) => {
      const n = new Set(s);
      if (n.has(cid)) n.delete(cid);
      else n.add(cid);
      return n;
    });
    for (const other of others)
      other((s) => {
        if (!s.has(cid)) return s;
        const n = new Set(s);
        n.delete(cid);
        return n;
      });
  };
  // "Show all comedians equally" (Dina, 2026-12-01): the show page lists the lineup like the main act.
  const [equal, setEqual] = useState(src?.equal_lineup ?? false);
  // A week from now, for the preview until a date is picked.
  const [placeholderIso] = useState(() => new Date(Date.now() + 7 * 86_400_000).toISOString());

  const cityVenues = venues.filter((v) => v.city_id === cityId);
  const byCountry = useMemo(() => {
    const m = new Map<string, CityOption[]>();
    for (const c of cities) m.set(c.country_name, [...(m.get(c.country_name) ?? []), c]);
    return [...m.entries()];
  }, [cities]);
  const picked = choices.find((p) => `${p.kind === "group" ? "g" : "c"}:${p.id}` === performer);
  const pickedTours = venueShow ? [] : tours.filter((t) => (picked?.kind === "group" ? t.group_id === picked.id : t.comedian_id === picked?.id));
  const onTour = !!tourPick && pickedTours.some((t) => t.id === tourPick);
  const posterCheck = usePosterCheck({ wide: src?.poster_url ?? null, tall: src?.poster_tall_url ?? null }, { admin: !!admin, onTour });
  const city = cities.find((c) => c.id === (venueShow ? venueShow.city_id : cityId));

  // Page link (Dina, 2026-12-15; format 2026-12-25): follows the performer, city and date (the title when
  // the performer's name is Arabic only) until it is typed in. Editing a show keeps its link unless it is changed here.
  const suggestedSlug = suggestShowSlug(picked?.name, city?.name, date, title);
  const linkShown = linkEdited ? linkTyped : (show?.slug ?? suggestedSlug);
  const linkClean = cleanShowSlug(linkShown);
  const linkChanged = linkEdited && (!show || linkClean !== show.slug);
  const linkBase = `${SITE_URL.replace(/^https?:\/\//, "")}/shows/`;

  // The preview uses the public card, so it looks exactly like the listings.
  const startsIso = cairoToIso(date, time) ?? placeholderIso;
  const preview: ShowRow = {
    id: "preview",
    slug: "preview",
    title: title.trim() || "Your show title",
    starts_at: startsIso,
    status: show?.status === "sold_out" ? "sold_out" : "published",
    zone: city && !city.is_market ? "outbound" : "local",
    display_signal: "new",
    ticket_url: booking === "link" ? ticket.trim() || null : null,
    booking_phone: booking === "phone" && phone.trim() ? "0" : null,
    poster_url: poster,
    tour_id: null,
    city_name: city?.name ?? "City",
    city_slug: "preview",
    country_code: "",
    venue_name: venueShow ? venueShow.name : (venues.find((v) => v.id === venueId)?.name ?? null),
    headliner_type: picked?.kind ?? null,
    headliner_name: picked?.name ?? null,
    headliner_slug: null,
    headliner_photo_url: null,
    headliner_is_club: false,
    headliner_is_organiser: false,
    comedian_ids: [],
    group_ids: [],
    performer_count: 1 + lineup.length + tagged.length,
    lineup_names: picked ? [picked.name, ...lineup.map((m) => m.name), ...tagged.map((m) => m.name)] : [],
    free_entry: free,
    equal_lineup: equal,
  };

  // A venue show is always checked by Comedy Radar first.
  const verifiedPick = !!picked?.verified && !venueShow;
  const publishLabel = show && show.status !== "draft" ? "Save changes" : verifiedPick ? "Publish" : "Send for review";

  return (
    <form key={state.attempt ?? 0} action={action} onSubmit={posterCheck.onSubmit} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start" noValidate>
      {show && <input type="hidden" name="show_id" value={show.id} />}
      {!show && copy && <input type="hidden" name="copy_from" value={copy.id} />}
      <div className="flex min-w-0 flex-col gap-6">
        <FormMessage message={state.message} />
        {venueShow && <input type="hidden" name="added_by_venue_id" value={venueShow.id} />}

        {canSwitch && (
          <fieldset className={`${card} flex flex-col gap-3`}>
            <legend className="sr-only">Who is adding this show?</legend>
            <p aria-hidden="true" className="text-heading font-extrabold">
              Who is adding this show?
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ...myVenues.map((v) => ({ value: v.id, label: `My venue: ${v.name}`, hint: "Any comedian or group, at your venue" })),
                { value: "", label: "My comedian or group page", hint: "Only the pages you manage" },
              ].map((o) => (
                <label
                  key={o.value || "profile"}
                  className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-[14px] border-2 px-4 py-3 ${venueShowId === o.value ? "border-radar-purple bg-[#FFF8E1]" : "border-radar-purple/20"}`}
                >
                  <input
                    type="radio"
                    name="adding_as"
                    value={o.value}
                    checked={venueShowId === o.value}
                    onChange={() => {
                      setVenueShowId(o.value);
                      setPerformer("");
                    }}
                    className="h-5 w-5 shrink-0 accent-radar-purple"
                  />
                  <span className="flex flex-col">
                    <span className="font-extrabold">{o.label}</span>
                    <span className="text-sm text-radar-purple/75">{o.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <section aria-labelledby="who" className={`${card} flex flex-col gap-4`}>
          <h2 id="who" className="text-heading font-extrabold">
            Who is performing
          </h2>
          <Field
            label="Performer"
            error={e.performer}
            hint={
              admin
                ? "Every comedian and group on Comedy Radar. Type part of the name, then pick it from the list."
                : venueShow
                  ? "Every comedian and group on Comedy Radar. Not listed? Write their name in the description and Comedy Radar adds them."
                  : "Only the profiles you manage are listed. Type part of the name, then pick it."
            }
          >
            {(id, d) => <PerformerPicker key={venueShowId || "profiles"} id={id} name="performer" profiles={choices} value={performer} onChange={setPerformer} describedBy={d} invalid={!!e.performer} />}
          </Field>
          {lineup.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <p className={labelCls}>Also in the lineup</p>
              <ul className="flex flex-wrap gap-2">
                {lineup.map((m) => (
                  <li
                    key={m.id}
                    className={`flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-sm font-bold ${m.special_guest ? "bg-spotlight-yellow" : m.opening_act ? "bg-club-teal" : m.host ? "bg-laugh-pink" : "bg-lavender"}`}
                  >
                    {m.name}
                    {m.link_status === "pending" && " · waiting"}
                    {(m.special_guest || m.opening_act || m.host) && (
                      <span className="ml-1 rounded-md bg-radar-purple px-1.5 py-[2px] text-[10px] font-extrabold tracking-wider text-white uppercase">
                        {m.special_guest ? "Special guest" : m.opening_act ? "Opening act" : "Host"}
                      </span>
                    )}
                    <input type="hidden" name="keep_lineup" value={m.id} />
                    {/* Special guest star (Dina, 2026-12-01) opening act mic (2026-12-17) and host megaphone (2026-12-30): super admin only, one role each. */}
                    {admin && (
                      <>
                        {m.special_guest && <input type="hidden" name="special_guest" value={m.id} />}
                        {m.opening_act && <input type="hidden" name="opening_act" value={m.id} />}
                        {m.host && <input type="hidden" name="host" value={m.id} />}
                        <button
                          type="button"
                          aria-pressed={!!m.special_guest}
                          title={m.special_guest ? "Remove special guest" : "Mark as special guest"}
                          onClick={() => setLineup((l) => l.map((x) => (x.id === m.id ? { ...x, special_guest: !x.special_guest, opening_act: false, host: false } : x)))}
                          className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-white ${m.special_guest || m.opening_act || m.host ? "text-radar-purple" : "text-radar-purple/50"}`}
                        >
                          <StarIcon size={18} className={m.special_guest ? "fill-current" : ""} />
                          <span className="sr-only">{m.special_guest ? `Remove ${m.name} as special guest` : `Mark ${m.name} as special guest`}</span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={!!m.opening_act}
                          title={m.opening_act ? "Remove opening act" : "Mark as opening act"}
                          onClick={() => setLineup((l) => l.map((x) => (x.id === m.id ? { ...x, opening_act: !x.opening_act, special_guest: false, host: false } : x)))}
                          className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-white ${m.special_guest || m.opening_act || m.host ? "text-radar-purple" : "text-radar-purple/50"}`}
                        >
                          <MicLineIcon size={18} filled={!!m.opening_act} />
                          <span className="sr-only">{m.opening_act ? `Remove ${m.name} as opening act` : `Mark ${m.name} as opening act`}</span>
                        </button>
                        <button
                          type="button"
                          aria-pressed={!!m.host}
                          title={m.host ? "Remove host" : "Mark as host"}
                          onClick={() => setLineup((l) => l.map((x) => (x.id === m.id ? { ...x, host: !x.host, special_guest: false, opening_act: false } : x)))}
                          className={`flex h-8 w-8 items-center justify-center rounded-full hover:bg-white ${m.special_guest || m.opening_act || m.host ? "text-radar-purple" : "text-radar-purple/50"}`}
                        >
                          <MegaphoneIcon size={18} filled={!!m.host} />
                          <span className="sr-only">{m.host ? `Remove ${m.name} as host` : `Mark ${m.name} as host`}</span>
                        </button>
                      </>
                    )}
                    <button type="button" onClick={() => setLineup((l) => l.filter((x) => x.id !== m.id))} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white">
                      <span aria-hidden="true">×</span>
                      <span className="sr-only">Remove {m.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <MemberPicker
            initial={lineupStart}
            onChange={setTagged}
            label="Add comedians to the lineup"
            hint="Tag other comedians on the bill. Those who manage their own page are asked first, and show once they accept."
            listLabel="Comedians to tag"
            special={admin ? { ids: newGuests, toggle: flip(setNewGuests, setNewOpeners, setNewHosts) } : undefined}
            opening={admin ? { ids: newOpeners, toggle: flip(setNewOpeners, setNewGuests, setNewHosts) } : undefined}
            hosting={admin ? { ids: newHosts, toggle: flip(setNewHosts, setNewGuests, setNewOpeners) } : undefined}
          />
          {admin && lineup.length + tagged.length > 0 && (
            <p className="text-sm text-radar-plum">Click the star to mark a special guest, the mic to mark an opening act, or the megaphone to mark the host. It shows on the public show page after you save.</p>
          )}
          {admin && lineup.length + tagged.length > 0 && (
            <label className="flex items-start gap-3">
              <input type="checkbox" name="equal_lineup" checked={equal} onChange={(ev) => setEqual(ev.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-radar-purple" />
              <span className="flex flex-col">
                <span className="font-extrabold">Show all comedians equally</span>
                <span className="text-sm text-radar-plum">List the whole lineup like the main act at the top of the show page.</span>
              </span>
            </label>
          )}
        </section>

        <section aria-labelledby="about" className={`${card} flex flex-col gap-4`}>
          <h2 id="about" className="text-heading font-extrabold">
            The show
          </h2>
          <Field label="Show title" error={e.title}>
            {(id, d) => <input id={id} name="title" maxLength={120} value={title} onChange={(ev) => setTitle(ev.target.value)} aria-describedby={d} aria-invalid={e.title ? true : undefined} className={inputCls} />}
          </Field>
          <Field
            label="Page link"
            error={e.slug}
            hint={
              show
                ? "The web address of this show. If you change it, the old link keeps working and opens the new one."
                : "The web address of this show. We suggest one from the title, or from the comedian when the title is in Arabic. You can change it before saving."
            }
          >
            {(id, d) => (
              <div className="flex flex-col gap-2">
                <input type="hidden" name="slug_edited" value={linkChanged ? "1" : ""} />
                <div
                  className={`flex min-h-12 w-full min-w-0 items-stretch overflow-hidden rounded-button border-2 bg-white focus-within:border-radar-purple has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-spotlight-yellow has-[:focus-visible]:outline-solid ${e.slug ? "border-laugh-pink-deep" : "border-radar-purple/25"}`}
                >
                  <span aria-hidden="true" className="hidden shrink-0 items-center border-r-2 border-radar-purple/15 bg-lavender px-4 text-base text-radar-plum sm:flex">
                    {linkBase}
                  </span>
                  <input
                    id={id}
                    name="slug"
                    dir="ltr"
                    maxLength={100}
                    value={linkShown}
                    onChange={(ev) => {
                      setLinkEdited(true);
                      setLinkTyped(ev.target.value);
                    }}
                    onBlur={() => linkEdited && setLinkTyped(cleanShowSlug(linkTyped))}
                    spellCheck={false}
                    autoCapitalize="none"
                    aria-describedby={[d, `${id}-full`].filter(Boolean).join(" ")}
                    aria-invalid={e.slug ? true : undefined}
                    className="w-full min-w-0 flex-1 bg-transparent px-3 text-base font-bold text-radar-purple outline-none focus-visible:outline-none!"
                  />
                </div>
                <p id={`${id}-full`} className="text-sm break-all text-radar-plum">
                  <span className="font-extrabold">Preview: </span>
                  {linkClean ? `${SITE_URL}/shows/${linkClean}` : "Type a link with English letters or numbers."}
                </p>
                {linkClean !== suggestedSlug && (
                  <button
                    type="button"
                    onClick={() => {
                      if (show) {
                        setLinkEdited(true);
                        setLinkTyped(suggestedSlug);
                      } else {
                        setLinkEdited(false);
                      }
                    }}
                    className="self-start text-sm font-extrabold text-radar-purple underline"
                  >
                    Use the suggested link: {suggestedSlug}
                  </button>
                )}
              </div>
            )}
          </Field>
          <Field label="Description" error={e.description} optional>
            {(id, d) => <textarea id={id} name="description" rows={4} maxLength={2000} defaultValue={back?.description ?? src?.description ?? ""} aria-describedby={d} className={`${inputCls} py-3`} />}
          </Field>
          <div>
            <PosterFields
              page="show"
              required={!onTour}
              wide={src?.poster_url ?? null}
              tall={src?.poster_tall_url ?? null}
              errors={posterCheck.errors({ poster: e.poster, poster_tall: e.poster_tall })}
              onChange={(p) => {
                setPoster(p.wide ?? p.tall);
                posterCheck.onPosters(p);
              }}
            />
          </div>
        </section>

        <section aria-labelledby="whenwhere" className={`${card} flex flex-col gap-4`}>
          <h2 id="whenwhere" className="text-heading font-extrabold">
            When and where
          </h2>
          <p className="-mt-2 text-sm text-radar-purple/75">Times are in Cairo time, like everywhere on Comedy Radar.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Date" error={e.date}>
              {(id, d) => <input id={id} name="date" type="date" value={date} onChange={(ev) => setDate(ev.target.value)} aria-describedby={d} aria-invalid={e.date ? true : undefined} className={inputCls} />}
            </Field>
            <Field label="Show time" error={e.time}>
              {(id, d) => <input id={id} name="time" type="time" value={time} onChange={(ev) => setTime(ev.target.value)} aria-describedby={d} aria-invalid={e.time ? true : undefined} className={inputCls} />}
            </Field>
            <Field label="Doors open" error={e.doors} optional>
              {(id, d) => <input id={id} name="doors" type="time" defaultValue={back?.doors ?? doors} aria-describedby={d} aria-invalid={e.doors ? true : undefined} className={inputCls} />}
            </Field>
          </div>
          {venueShow ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="city_id" value={venueShow.city_id} />
              <input type="hidden" name="venue_id" value={venueShow.id} />
              <div className="flex flex-col gap-1.5">
                <span className={labelCls}>City</span>
                <span className="flex min-h-12 items-center justify-between gap-2 rounded-button bg-lavender px-3 font-extrabold">
                  {venueShow.city_name}
                  <span className="text-xs font-bold text-radar-purple/75">Your venue&apos;s city</span>
                </span>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className={labelCls}>Venue</span>
                <span className="flex min-h-12 items-center justify-between gap-2 rounded-button bg-lavender px-3 font-extrabold">
                  {venueShow.name}
                  <span className="text-xs font-bold text-radar-purple/75">Your venue</span>
                </span>
              </div>
            </div>
          ) : (
          <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="City" error={e.city_id}>
              {(id, d) => (
                <CityPicker
                  id={id}
                  name="city_id"
                  byCountry={byCountry}
                  value={cityId}
                  onChange={(v) => {
                    setCityId(v);
                    setVenueId("");
                  }}
                  describedBy={d}
                  invalid={!!e.city_id}
                />
              )}
            </Field>
            <Field label="Venue" error={e.venue} optional>
              {(id, d) => (
                <select id={id} name="venue_id" value={venueId} disabled={!cityId} onChange={(ev) => setVenueId(ev.target.value)} aria-describedby={[d, "venue-hint"].filter(Boolean).join(" ")} className={inputCls}>
                  <option value="">No venue yet</option>
                  {cityVenues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                      {v.pending ? " (waiting for review)" : ""}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          {/* The venue tip sits under the row so City and Venue line up side by side. */}
          <p id="venue-hint" className="-mt-2 text-sm text-radar-purple/75">
            {cityId ? (admin ? "Venue: pick it from the list. Not on the list? Add it first under Shows and tours > Venues." : "Venue: pick it from the list. Not on the list? Contact Comedy Radar and we will add it.") : "Choose the city first, then the venue."}
          </p>
          </>
          )}
        </section>

        <section aria-labelledby="tickets" className={`${card} flex flex-col gap-4`}>
          <h2 id="tickets" className="text-heading font-extrabold">
            Tickets
          </h2>
          <label className={`flex items-start gap-3 rounded-[14px] border-2 px-4 py-3 ${free ? "border-radar-purple bg-lavender" : "border-radar-purple/20"}`}>
            <input type="checkbox" name="free_entry" checked={free} onChange={(ev) => setFree(ev.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-radar-purple" />
            <span className="flex flex-col">
              <span className="font-extrabold">Free Entry</span>
              <span className="text-sm text-radar-plum">No tickets to buy. Public pages say “Free Entry” instead of Get tickets.</span>
            </span>
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className={`${labelCls} mb-2`}>How do people book?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["link", free ? "Booking link" : "Ticket link"],
                  ["phone", "Phone number"],
                ] as const
              ).map(([v, label]) => (
                <label
                  key={v}
                  className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[12px] border-2 px-3 py-2 text-center text-sm ${
                    booking === v ? "border-radar-purple bg-lavender font-extrabold text-radar-purple" : "border-radar-purple/20 font-bold text-radar-plum"
                  }`}
                >
                  <input type="radio" name="booking" value={v} checked={booking === v} onChange={() => setBooking(v)} className="sr-only" />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          {booking === "link" ? (
            <Field
              key={free ? "booking" : "ticket"}
              label={free ? "Booking link" : "Ticket link"}
              error={e.ticket_url}
              optional
              hint={free ? "Only if people must register or book a spot first. Leave it empty for walk in." : "Where people buy tickets. Without a link the show says “Tickets soon”."}
            >
              {(id, d) => <input id={id} name="ticket_url" type="url" inputMode="url" maxLength={500} value={ticket} onChange={(ev) => setTicket(ev.target.value)} placeholder="https://" aria-describedby={d} aria-invalid={e.ticket_url ? true : undefined} className={inputCls} />}
            </Field>
          ) : (
            <>
              <Field label="Booking number" error={e.booking_phone} hint="Shown on the public show page. Egyptian numbers like 010 1234 5678; other countries with their code, like +971 50 123 4567.">
                {(id, d) => (
                  <input id={id} name="booking_phone" type="tel" inputMode="tel" autoComplete="off" maxLength={24} value={phone} onChange={(ev) => setPhone(ev.target.value)} placeholder="010 1234 5678" aria-describedby={d} aria-invalid={e.booking_phone ? true : undefined} className={inputCls} />
                )}
              </Field>
              <fieldset>
                <legend className={`${labelCls} mb-2`}>They take bookings by</legend>
                <div className="flex flex-wrap gap-x-6 gap-y-2">
                  <label className="flex min-h-11 items-center gap-2 font-bold">
                    <input type="checkbox" name="booking_whatsapp" checked={whatsapp} onChange={(ev) => setWhatsapp(ev.target.checked)} className="h-5 w-5 accent-radar-purple" />
                    WhatsApp
                  </label>
                  <label className="flex min-h-11 items-center gap-2 font-bold">
                    <input type="checkbox" name="booking_calls" checked={calls} onChange={(ev) => setCalls(ev.target.checked)} className="h-5 w-5 accent-radar-purple" />
                    Calls
                  </label>
                </div>
              </fieldset>
              {whatsapp && (
                <div className="flex flex-col gap-1">
                  <p className={labelCls}>WhatsApp opens with this message</p>
                  <p className="rounded-[12px] bg-lavender px-3 py-2.5 text-sm text-radar-purple">{bookingMessage(title.trim() || "Your show title", startsIso)}</p>
                </div>
              )}
            </>
          )}
          {/* Hidden (not removed) while Free Entry is ticked, so unticking brings the prices back. The server ignores them. */}
          <div className={free ? "hidden" : "grid gap-4 sm:grid-cols-3"}>
            <Field label="Price from" optional error={e.price}>
              {(id, d) => <input id={id} name="price_min" inputMode="decimal" maxLength={10} defaultValue={back?.price_min ?? src?.price_min ?? ""} aria-describedby={d} className={inputCls} />}
            </Field>
            <Field label="Price to" optional>
              {(id) => <input id={id} name="price_max" inputMode="decimal" maxLength={10} defaultValue={back?.price_max ?? src?.price_max ?? ""} className={inputCls} />}
            </Field>
            <Field label="Currency" error={e.currency}>
              {(id) => (
                <select id={id} name="currency" defaultValue={back?.currency ?? src?.currency ?? "EGP"} className={inputCls}>
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <p className="-mt-2 text-sm text-radar-purple/75">{free ? "Price and currency are hidden while Free Entry is ticked." : "Prices show only on the show page, never on cards."}</p>
        </section>

        <section aria-labelledby="extra" className={`${card} flex flex-col gap-4`}>
          <h2 id="extra" className="text-heading font-extrabold">
            More details
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Language" optional error={e.language}>
              {(id) => (
                <select id={id} name="language" defaultValue={back?.language ?? src?.language ?? ""} className={inputCls}>
                  <option value="">Choose a language</option>
                  {SHOW_LANGUAGES.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Age" optional error={e.age_rating}>
              {(id) => (
                <select id={id} name="age_rating" defaultValue={back?.age_rating ?? src?.age_rating ?? ""} className={inputCls}>
                  <option value="">Choose an age</option>
                  {AGE_RATINGS.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <Field label="Good to know" optional error={e.good_to_know} hint={`One per line, up to ${MAX_GOOD_TO_KNOW}: seating, parking, refunds, photo rules…`}>
            {(id, d) => <textarea id={id} name="good_to_know" rows={3} maxLength={900} defaultValue={back?.good_to_know ?? (src?.good_to_know ?? []).join("\n")} aria-describedby={d} className={`${inputCls} py-3`} />}
          </Field>
          {pickedTours.length > 0 && (
            <Field label="Part of a tour" optional error={e.tour_id}>
              {(id) => (
                <select id={id} name="tour_id" defaultValue={back?.tour_id ?? src?.tour_id ?? ""} onChange={(ev) => setTourPick(ev.target.value)} className={inputCls}>
                  <option value="">Not part of a tour</option>
                  {pickedTours.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
          {!admin && (
          <Field label="Signal" optional hint="New shows get the “New” signal. Ask for Strong or Fading and Comedy Radar decides.">
            {(id, d) => (
              <select id={id} name="signal_request" defaultValue={back?.signal_request ?? src?.signal_request ?? ""} aria-describedby={d} className={inputCls}>
                <option value="">No request</option>
                {SIGNAL_REQUESTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          )}
        </section>

        {admin ? (
          <AdminSaveRow
            noun="show"
            pending={pending}
            editing={!!show}
            defaultStatus={show?.status}
            extraStatuses={
              show
                ? [
                    { value: "sold_out", label: "Sold out" },
                    { value: "cancelled", label: "Cancelled" },
                    { value: "archived", label: "Archived" },
                  ]
                : []
            }
          />
        ) : (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <SubmitButton type="submit" name="intent" value="publish" disabled={pending} className={`${yellowBtn} min-h-12 px-6`}>
            {pending ? "Saving…" : publishLabel}
          </SubmitButton>
          {(!show || show.status === "draft") && (
            <SubmitButton type="submit" name="intent" value="draft" disabled={pending} className={`${outlineBtn} min-h-12 px-6`}>
              Save draft
            </SubmitButton>
          )}
          {venueShow && (!show || show.status === "draft" || show.status === "pending") ? (
            <p className="text-sm text-radar-purple/75">Comedy Radar checks every show a venue adds before it goes live.</p>
          ) : venueShow ? (
            <p className="text-sm text-radar-purple/75">Changes go live at once. Comedy Radar is told what changed.</p>
          ) : (
            picked &&
            !verifiedPick &&
            (!show || show.status === "draft") && (
              <p className="text-sm text-radar-purple/75">{picked.name} isn&apos;t verified yet, so Comedy Radar checks the show before it goes live.</p>
            )
          )}
        </div>
        )}
      </div>

      <aside aria-label="Preview" className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-6">
        <p className="text-sm font-extrabold tracking-wider text-radar-purple/75 uppercase">Live preview</p>
        <div className="rounded-card bg-radar-purple p-3 text-white" inert>
          <ShowCard show={preview} now={new Date()} />
        </div>
        <p className="text-sm text-radar-purple/75">This is how your show appears in the listings.</p>
      </aside>
    </form>
  );
}
