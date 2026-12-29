"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/data/admin";
import { findAnyPerformer } from "@/lib/data/admin-create";
import { getMyProfiles, getMyVenues, requireAccount } from "@/lib/data/dashboard";
import { photoError, text, UUID } from "@/lib/profile-server";
import { missingPosters, posterAfterSave, postersNeeded } from "@/lib/posters";
import { checkShow, type ShowErrors, type ShowInput } from "@/lib/show-forms";
import { checkShowSlug } from "@/lib/show-slug";
import { insertShow, insertShowAt, performerHome, placeShow, publishShow, savePerformers, savePosters } from "@/lib/show-server";
import { createClient } from "@/lib/supabase/server";

/** Add, edit and update shows from the creator dashboard (spec 11.4 items 4 and 9). */

const ADMIN_SHOW_STATUSES = ["published", "pending", "draft", "sold_out", "cancelled", "archived"] as const;

export type ShowState = {
  message?: string;
  errors?: ShowErrors & { poster?: string; poster_tall?: string; slug?: string };
  attempt?: number;
  input?: Partial<ShowInput> & { slug?: string; slug_edited?: string };
};

const SLUG_TAKEN = "Another show already uses this link. Please change it.";

const FIELDS: (keyof ShowInput)[] = [
  "performer",
  "title",
  "description",
  "date",
  "time",
  "doors",
  "city_id",
  "venue_id",
  "venue_name",
  "venue_address",
  "ticket_url",
  "booking",
  "booking_phone",
  "booking_whatsapp",
  "booking_calls",
  "free_entry",
  "price_min",
  "price_max",
  "currency",
  "language",
  "age_rating",
  "good_to_know",
  "signal_request",
  "tour_id",
];

export async function saveShow(_prev: ShowState, form: FormData): Promise<ShowState> {
  const account = await requireAccount();
  if (account.is_suspended) return { message: "This account is suspended." };
  return storeShow(form, account.id, false);
}

/**
 * Admin > Shows and tours > Add new show: any comedian or group, any venue on
 * the list, and the status the super admin picks (Published goes live at once).
 */
export async function adminSaveShow(_prev: ShowState, form: FormData): Promise<ShowState> {
  const account = await requireSuperAdmin();
  // With a show_id the super admin edits any show (Admin > Shows and tours > pencil).
  return storeShow(form, account.id, true);
}

async function storeShow(form: FormData, accountId: string, admin: boolean): Promise<ShowState> {
  const showId = text(form.get("show_id"));
  if (showId && !UUID.test(showId)) return { message: "We couldn't find this show." };
  const intent = text(form.get("intent")) === "draft" ? "draft" : "publish";

  const fields = Object.fromEntries(FIELDS.map((k) => [k, text(form.get(k))])) as ShowInput;
  const { values, errors } = checkShow(fields, { now: new Date(), allowPast: !!showId });
  // The page link (Dina, 2026-12-15): suggested from the title (or the performer), and editable.
  const slugEdited = text(form.get("slug_edited")) === "1";
  const typedSlug = text(form.get("slug"));
  const link = slugEdited ? checkShowSlug(typedSlug) : { slug: null };
  const input = { ...fields, slug: typedSlug, slug_edited: slugEdited ? "1" : "" };
  // Two posters: wide (everywhere) and tall (the show page). Both required to publish
  // (Dina, 2026-12-20); a draft may be saved without them, and a tour date uses the tour's.
  const { file, error: posterErr } = photoError(form, "poster");
  const { file: tallFile, error: tallErr } = photoError(form, "poster_tall");
  const supabase = await createClient();
  // Duplicate: the copy keeps the posters of the show it came from (read with the same access rules).
  const copyFrom = showId ? "" : text(form.get("copy_from"));
  type Kept = { poster_url: string | null; poster_tall_url: string | null };
  let copied: Kept | null = null;
  if (copyFrom && UUID.test(copyFrom)) {
    const { data } = await supabase.from("shows").select("poster_url, poster_tall_url").eq("id", copyFrom).maybeSingle();
    copied = (data as Kept | null) ?? null;
  }
  let missing: { poster?: string; poster_tall?: string } = {};
  const onTour = !!text(form.get("tour_id")) && !text(form.get("added_by_venue_id"));
  if (postersNeeded({ admin, intent, status: text(form.get("status")), onTour })) {
    let current: Kept | null = null;
    if (showId) {
      const { data } = await supabase.from("shows").select("poster_url, poster_tall_url").eq("id", showId).maybeSingle();
      current = (data as Kept | null) ?? null;
    }
    missing = missingPosters({
      wide: posterAfterSave(file, form.get("poster_remove") === "1", current?.poster_url, copied?.poster_url),
      tall: posterAfterSave(tallFile, form.get("poster_tall_remove") === "1", current?.poster_tall_url, copied?.poster_tall_url),
    });
  }
  if (!values || posterErr || tallErr || link.error || missing.poster || missing.poster_tall) {
    return {
      errors: { ...errors, ...missing, ...(posterErr ? { poster: posterErr } : {}), ...(tallErr ? { poster_tall: tallErr } : {}), ...(link.error ? { slug: link.error } : {}) },
      message: "Please check the highlighted fields.",
      attempt: Date.now(),
      input,
    };
  }

  // A venue show (Dina, 8 Dec 2026): a venue Manager adds it at their own venue, with any published
  // comedian or group. The database checks the venue again and keeps the show in review first.
  const venueRaw = admin ? "" : text(form.get("added_by_venue_id"));
  const myVenue = venueRaw && UUID.test(venueRaw) ? ((await getMyVenues()).find((v) => v.id === venueRaw) ?? null) : null;
  if (venueRaw && !myVenue) return { message: "You can only add shows at a venue you manage.", attempt: Date.now(), input };

  // The performer must be one of the profiles this account manages (spec 11.4 item 4); the super admin
  // and venue Managers may pick any.
  const anyone = admin || !!myVenue;
  const found = anyone
    ? await findAnyPerformer(values.performer.kind, values.performer.id)
    : (await getMyProfiles()).find((p) => p.kind === values.performer.kind && p.id === values.performer.id);
  const performer = found && myVenue && found.status !== "published" ? null : found;
  if (!performer) {
    return { errors: { performer: anyone ? "Please choose a comedian or group." : "Please choose one of your profiles." }, message: "Please check the highlighted fields.", attempt: Date.now(), input };
  }

  const place = await placeShow(supabase, myVenue ? myVenue.city_id : values.city_id, await performerHome(supabase, performer));
  if (!place) return { errors: { city_id: "Please choose the city." }, message: "Please check the highlighted fields.", attempt: Date.now(), input };

  // Only Comedy Radar adds venues (Dina, 2026-11-26): creators pick one from the list.
  if (values.new_venue && !myVenue) return { errors: { venue: "Please choose a venue from the list." }, message: "Please check the highlighted fields.", attempt: Date.now(), input };
  const venueId = myVenue ? myVenue.id : values.venue_id;

  const row = {
    title: values.title,
    description: values.description,
    starts_at: values.starts_at,
    doors_at: values.doors_at,
    city_id: place.cityId,
    venue_id: venueId,
    zone: place.zone,
    market_country_id: place.market,
    ticket_url: values.ticket_url,
    booking_phone: values.booking_phone ?? null,
    booking_whatsapp: values.booking_whatsapp !== false,
    booking_calls: values.booking_calls !== false,
    free_entry: values.free_entry === true,
    price_min: values.price_min,
    price_max: values.price_max,
    currency: values.currency,
    language: values.language,
    age_rating: values.age_rating,
    good_to_know: values.good_to_know,
    // Tours belong to comedians and groups, so a venue show is never on one.
    tour_id: myVenue ? null : values.tour_id,
    // The admin form has no signal request: a creator's open request stays as it is.
    ...(admin ? {} : { signal_request: values.signal_request }),
    // "Show all comedians equally" is a super admin tick (a trigger also guards the column).
    ...(admin ? { equal_lineup: form.get("equal_lineup") === "on" } : {}),
  };

  let id = showId;
  let slug = "";
  if (showId) {
    // A new link: the database keeps the old one so it still opens the show.
    const { data, error } = await supabase
      .from("shows")
      .update(link.slug ? { ...row, slug: link.slug } : row)
      .eq("id", showId)
      .select("slug, status")
      .single();
    if (error?.code === "23505" && link.slug) return { errors: { slug: SLUG_TAKEN }, message: "Please check the highlighted fields.", attempt: Date.now(), input };
    if (error || !data) {
      console.error("update show", error?.message);
      return { message: "We couldn't save the show. Please try again.", attempt: Date.now(), input };
    }
    slug = (data as { slug: string }).slug;
  } else {
    const newRow = myVenue ? { ...row, added_by_venue_id: myVenue.id } : row;
    const made = link.slug ? await insertShowAt(supabase, accountId, newRow, link.slug) : await insertShow(supabase, accountId, newRow, performer.name, place.cityName);
    if (made === "taken") return { errors: { slug: SLUG_TAKEN }, message: "Please check the highlighted fields.", attempt: Date.now(), input };
    if (!made) return { message: "We couldn't save the show. Please try again.", attempt: Date.now(), input };
    ({ id, slug } = made);
  }

  // Only the super admin marks special guests, opening acts and hosts (a trigger also guards the columns).
  const special = admin ? new Set(form.getAll("special_guest").map(String)) : undefined;
  const opening = admin ? new Set(form.getAll("opening_act").map(String)) : undefined;
  const hosts = admin ? new Set(form.getAll("host").map(String)) : undefined;
  await savePerformers(supabase, accountId, id, performer, form.getAll("member_ids").map(String), new Set(form.getAll("keep_lineup").map(String)), special, opening, hosts);

  // A venue Manager's posters live in the venue's folder (they can't write in the performer's).
  await savePosters(supabase, form, "shows", id, myVenue ? { kind: "venue", id: myVenue.id } : performer, `show-${id}`, file, tallFile, copied);

  if (admin) {
    const picked = ADMIN_SHOW_STATUSES.find((x) => x === text(form.get("status")));
    // A new show is saved as a draft first; Sold out and Cancelled are only for shows that exist.
    const status = picked && (showId || ["published", "pending", "draft"].includes(picked)) ? picked : "published";
    if (showId || status !== "draft") {
      const { error } = await supabase.from("shows").update({ status }).eq("id", id);
      if (error) console.error("admin show status", error.message);
    }
    updateTag("shows");
    redirect(`/admin/shows?msg=${showId ? "saved" : "created"}`);
  }

  // Publish: live at once for verified profiles; the database sends the others to review.
  let status = "draft";
  if (intent === "publish") status = await publishShow(supabase, id);
  else if (showId) {
    const { data } = await supabase.from("shows").select("status").eq("id", id).single();
    status = (data as { status: string } | null)?.status ?? "draft";
  }

  updateTag("shows");
  redirect(`/dashboard/shows?saved=${encodeURIComponent(slug)}&as=${status}`);
}

/**
 * Row and bulk actions: mark sold out, back on sale, cancel (spec 11.4 item 9), move to draft
 * and archive (Dina, 8 Dec 2026). Draft and archived shows are hidden from the site; a draft
 * goes live again through Publish, which may send it to review.
 */
export async function updateShowStatus(form: FormData): Promise<void> {
  const account = await requireAccount();
  if (account.is_suspended) return;
  const action = text(form.get("action"));
  const ids = [...new Set(form.getAll("show_ids").map(String))].filter((v) => UUID.test(v)).slice(0, 200);
  if (!ids.length) return;
  const supabase = await createClient();
  const from: Record<string, string[]> = {
    sold_out: ["published"],
    on_sale: ["sold_out"],
    cancel: ["draft", "pending", "published", "sold_out"],
    draft: ["pending", "published", "sold_out", "cancelled", "archived"],
    archive: ["draft", "pending", "published", "sold_out", "cancelled"],
  };
  const to: Record<string, string> = { sold_out: "sold_out", on_sale: "published", cancel: "cancelled", draft: "draft", archive: "archived" };
  if (!to[action]) return;
  // Cancelling several shows at once needs the confirm tick in the bulk bar.
  if (action === "cancel" && ids.length > 1 && form.get("confirm_cancel") !== "yes") return;
  // Row-level security limits this to shows the account manages.
  const { error } = await supabase.from("shows").update({ status: to[action] }).in("id", ids).in("status", from[action]);
  if (error) console.error("updateShowStatus", error.message);
  updateTag("shows");
  refresh();
}
