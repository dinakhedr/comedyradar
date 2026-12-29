import "server-only";
import { suggestShowSlug } from "@/lib/show-slug";
import { showZone } from "@/lib/show-forms";
import { createClient } from "@/lib/supabase/server";
import { UUID } from "./profile-server";

/** Server helpers shared by the show and tour actions: placing, saving and publishing a show. Not actions themselves. */

export type Db = Awaited<ReturnType<typeof createClient>>;
export type Performer = { kind: "comedian" | "group"; id: string };
/** Whose folder a poster goes in: the performer's, or the venue's for a venue Manager's show. */
export type PosterOwner = { kind: "comedian" | "group" | "venue"; id: string };

const POSTER_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Reads the home market of a performer once, for several shows. */
export async function performerHome(db: Db, performer: Performer): Promise<{ inMarket: boolean | null; countryId: string | null }> {
  const { data } = await db
    .from(performer.kind === "group" ? "comedy_groups" : "comedians")
    .select("home_country_id, countries(is_market)")
    .eq("id", performer.id)
    .maybeSingle();
  const home = data as unknown as { home_country_id: string | null; countries: { is_market: boolean } | null } | null;
  return { inMarket: home?.home_country_id ? !!home.countries?.is_market : null, countryId: home?.home_country_id ?? null };
}

/**
 * The city of a show, its coverage zone and the market it belongs to: the
 * city's country when it is a market, else the performer's home market, else
 * the first market. Null when the city does not exist.
 */
export async function placeShow(
  db: Db,
  cityId: string,
  home: { inMarket: boolean | null; countryId: string | null },
): Promise<{ cityId: string; cityName: string; zone: "local" | "inbound" | "outbound"; market: string } | null> {
  const { data } = await db.from("cities").select("id, name, country_id, countries(is_market)").eq("id", cityId).maybeSingle();
  const city = data as unknown as { id: string; name: string; country_id: string; countries: { is_market: boolean } | null } | null;
  if (!city) return null;
  const cityInMarket = !!city.countries?.is_market;
  let market = cityInMarket ? city.country_id : home.inMarket ? home.countryId : null;
  if (!market) {
    const { data: m } = await db.from("countries").select("id").eq("is_market", true).order("code").limit(1).maybeSingle();
    market = (m as { id: string } | null)?.id ?? city.country_id;
  }
  return { cityId: city.id, cityName: city.name, zone: showZone(cityInMarket, home.inMarket), market };
}

/**
 * Inserts a show as a draft with a free slug: the suggested link ("performer-city-2026-12-04",
 * see suggestShowSlug), then "-2", "-3" … when it is taken.
 */
export async function insertShow(
  db: Db,
  accountId: string,
  row: Record<string, unknown> & { title: string; starts_at: string },
  performerName?: string | null,
  cityName?: string | null,
): Promise<{ id: string; slug: string } | null> {
  const base = suggestShowSlug(performerName, cityName, row.starts_at.slice(0, 10), row.title);
  for (let attempt = 1; attempt <= 6; attempt++) {
    const slug = attempt === 1 ? base : attempt < 6 ? `${base}-${attempt}` : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const made = await insertShowAt(db, accountId, row, slug);
    if (made !== "taken") return made;
  }
  return null;
}

/** Inserts a show as a draft with exactly this slug (the link typed in the form); "taken" when another show has it. */
export async function insertShowAt(db: Db, accountId: string, row: Record<string, unknown>, slug: string): Promise<{ id: string; slug: string } | "taken" | null> {
  const { data, error } = await db
    .from("shows")
    .insert({ ...row, slug, status: "draft", created_by: accountId })
    .select("id")
    .single();
  if (data) return { id: (data as { id: string }).id, slug };
  if (error?.code === "23505") return "taken";
  console.error("insert show", error?.message);
  return null;
}

/**
 * Main performer (billing 1) and lineup tags. Lineup tags not in `keep` are
 * removed; tagged comedians who are managed by others get a request.
 * `special` (super admin only) lists the kept lineup comedians billed as special guests and
 * `opening` those billed as the opening act (Dina, 2026-12-17; special guest wins if both);
 * `hosts` those hosting the show (Dina, 2026-12-30; the other two win if marked twice);
 * left out, the flags stay as they are.
 */
export async function savePerformers(db: Db, accountId: string, showId: string, main: Performer, lineupIds: string[], keep: Set<string>, special?: Set<string>, opening?: Set<string>, hosts?: Set<string>) {
  const opener = (cid: string) => !!opening?.has(cid) && !special?.has(cid);
  const isHost = (cid: string) => !!hosts?.has(cid) && !special?.has(cid) && !opener(cid);
  const lineup = [...new Set(lineupIds)].filter((v) => UUID.test(v) && !(main.kind === "comedian" && v === main.id)).slice(0, 15);
  const { data: existing } = await db.from("show_performers").select("id, comedian_id, group_id, billing_order").eq("show_id", showId);
  const rows = (existing ?? []) as { id: string; comedian_id: string | null; group_id: string | null; billing_order: number }[];

  const isMain = (r: (typeof rows)[number]) => (main.kind === "group" ? r.group_id === main.id : r.comedian_id === main.id);
  // Remove the old main performer when it changed, and lineup tags that were taken off.
  const remove = rows.filter((r) => (r.billing_order === 1 && !isMain(r)) || (r.billing_order > 1 && r.comedian_id && !keep.has(r.comedian_id) && !isMain(r)));
  if (remove.length) await db.from("show_performers").delete().in("id", remove.map((r) => r.id));

  const mainRow = rows.find(isMain);
  if (!mainRow) {
    const { data: made, error } = await db
      .from("show_performers")
      .insert({ show_id: showId, billing_order: 1, ...(main.kind === "group" ? { group_id: main.id } : { comedian_id: main.id }) })
      .select("link_status")
      .single();
    if (error) console.error("main performer", error.message);
    // A venue Manager's show with a comedian who has a Manager: the comedian's side confirms first.
    if (main.kind === "comedian" && (made as { link_status: string } | null)?.link_status === "pending") {
      const { error: reqErr } = await db
        .from("link_requests")
        .insert({ type: "lineup_tag", from_account_id: accountId, target_comedian_id: main.id, show_id: showId });
      if (reqErr) console.error("main performer request", reqErr.message);
    }
  } else if (mainRow.billing_order !== 1) {
    await db.from("show_performers").update({ billing_order: 1 }).eq("id", mainRow.id);
  }

  if (special) {
    const lineupRows = rows.filter((r) => !remove.includes(r) && r !== mainRow && r.comedian_id);
    const on = lineupRows.filter((r) => special.has(r.comedian_id!)).map((r) => r.id);
    const off = lineupRows.filter((r) => !special.has(r.comedian_id!)).map((r) => r.id);
    // Clear first, then set, so the "not both" rule never trips in between.
    if (off.length) await db.from("show_performers").update({ is_special_guest: false }).in("id", off);
    if (opening) {
      const openOff = lineupRows.filter((r) => !opener(r.comedian_id!)).map((r) => r.id);
      if (openOff.length) await db.from("show_performers").update({ is_opening_act: false }).in("id", openOff);
    }
    if (hosts) {
      const hostOff = lineupRows.filter((r) => !isHost(r.comedian_id!)).map((r) => r.id);
      if (hostOff.length) await db.from("show_performers").update({ is_host: false }).in("id", hostOff);
    }
    if (on.length) await db.from("show_performers").update({ is_special_guest: true }).in("id", on);
    if (opening) {
      const openOn = lineupRows.filter((r) => opener(r.comedian_id!)).map((r) => r.id);
      if (openOn.length) await db.from("show_performers").update({ is_opening_act: true }).in("id", openOn);
    }
    if (hosts) {
      const hostOn = lineupRows.filter((r) => isHost(r.comedian_id!)).map((r) => r.id);
      if (hostOn.length) await db.from("show_performers").update({ is_host: true }).in("id", hostOn);
    }
  }

  const already = new Set(rows.filter((r) => !remove.includes(r)).map((r) => r.comedian_id));
  const add = lineup.filter((id) => !already.has(id));
  if (!add.length) return;
  const start = Math.max(1, ...rows.filter((r) => !remove.includes(r)).map((r) => r.billing_order)) + 1;
  const { data: inserted, error } = await db
    .from("show_performers")
    .insert(add.map((comedian_id, i) => ({ show_id: showId, comedian_id, billing_order: start + i, ...(special ? { is_special_guest: special.has(comedian_id) } : {}), ...(opening ? { is_opening_act: opener(comedian_id) } : {}), ...(hosts ? { is_host: isHost(comedian_id) } : {}) })))
    .select("comedian_id, link_status");
  if (error) {
    console.error("lineup", error.message);
    return;
  }
  // Tagged comedians managed by someone else confirm first (spec 11.3, consent).
  const pending = ((inserted ?? []) as { comedian_id: string; link_status: string }[]).filter((r) => r.link_status === "pending");
  if (pending.length) {
    const { error: reqErr } = await db
      .from("link_requests")
      .insert(pending.map((r) => ({ type: "lineup_tag", from_account_id: accountId, target_comedian_id: r.comedian_id, show_id: showId })));
    if (reqErr) console.error("lineup requests", reqErr.message);
  }
}

/** Uploads a poster for a show or tour and returns its public address. */
export async function uploadPoster(db: Db, performer: PosterOwner, name: string, file: File): Promise<string | null> {
  const path = `${performer.kind}/${performer.id}/${name}-${Date.now()}.${POSTER_TYPES[file.type]}`;
  const { error } = await db.storage.from("posters").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) {
    console.error("poster", error.message);
    return null;
  }
  return db.storage.from("posters").getPublicUrl(path).data.publicUrl;
}

/**
 * Saves a show's or tour's two posters (Dina, 2026-11-27): uploads the new
 * wide (`poster`) and tall (`poster_tall`) files, and clears the ones taken
 * off with Remove. A poster that is not touched stays as it is.
 */
export async function savePosters(
  db: Db,
  form: FormData,
  table: "shows" | "tours",
  id: string,
  performer: PosterOwner,
  name: string,
  wide: File | null,
  tall: File | null,
  /** A duplicated show: its posters carry over unless removed or replaced. */
  copied?: { poster_url: string | null; poster_tall_url: string | null } | null,
): Promise<void> {
  const patch: { poster_url?: string | null; poster_tall_url?: string | null } = {};
  if (copied?.poster_url && form.get("poster_remove") !== "1") patch.poster_url = copied.poster_url;
  if (copied?.poster_tall_url && form.get("poster_tall_remove") !== "1") patch.poster_tall_url = copied.poster_tall_url;
  if (form.get("poster_remove") === "1") patch.poster_url = null;
  if (form.get("poster_tall_remove") === "1") patch.poster_tall_url = null;
  if (wide) {
    const url = await uploadPoster(db, performer, name, wide);
    if (url) patch.poster_url = url;
  }
  if (tall) {
    const url = await uploadPoster(db, performer, `${name}-tall`, tall);
    if (url) patch.poster_tall_url = url;
  }
  if (!Object.keys(patch).length) return;
  const { error } = await db.from(table).update(patch).eq("id", id);
  if (error) console.error("posters", error.message);
}

/**
 * Publishes a draft or pending show: live at once for verified profiles; the
 * database sends the others to review. Returns the status it ends with.
 */
export async function publishShow(db: Db, id: string): Promise<string> {
  const { data } = await db.from("shows").select("status").eq("id", id).single();
  const current = (data as { status: string } | null)?.status;
  if (current !== "draft" && current !== "pending") return current ?? "draft";
  const { data: after } = await db.from("shows").update({ status: "published" }).eq("id", id).select("status").single();
  return (after as { status: string } | null)?.status ?? "pending";
}
