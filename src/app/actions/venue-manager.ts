"use server";

import { refresh, updateTag } from "next/cache";
import { getMyVenues, requireAccount } from "@/lib/data/dashboard";
import { text, UUID } from "@/lib/profile-server";
import { createClient } from "@/lib/supabase/server";
import { logoChange } from "@/lib/venue-forms";
import { applyVenueLogo } from "@/lib/venue-logo-server";

/** A venue Manager saves their venue (everything except its name and city, Dina 8 Dec 2026). */

export type MyVenueState = { ok?: boolean; message?: string; attempt?: number };

const MESSAGES: Record<string, string> = {
  bad_value: "Please check the links: the Google Maps link is needed, and website, Instagram and Facebook must be full links.",
  forbidden: "You can't edit this venue.",
  not_found: "We couldn't find this venue.",
  bad_logo: "That logo could not be used. Please pick another JPG, PNG or WebP picture.",
  logo_failed: "The details are saved, but the logo could not be uploaded. Please try again.",
};

export async function saveMyVenue(_prev: MyVenueState, form: FormData): Promise<MyVenueState> {
  const account = await requireAccount();
  const fail = (r: string): MyVenueState => ({ message: MESSAGES[r] ?? "We couldn't save the venue. Please try again.", attempt: Date.now() });
  if (account.is_suspended) return { message: "This account is suspended." };
  const id = text(form.get("id"));
  if (!UUID.test(id)) return fail("not_found");
  const venue = (await getMyVenues()).find((v) => v.id === id);
  // Only a venue's Managers change its details; Moderators work on its shows (Dina, 18 Dec 2026).
  if (!venue || venue.role !== "manager") return fail("forbidden");
  const logo = logoChange(form);
  if (logo.kind === "bad") return fail("bad_logo");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("manager_update_venue", {
    p_id: id,
    p_address: text(form.get("address")).slice(0, 220),
    p_website: text(form.get("website")).trim().slice(0, 500) || null,
    p_map_url: text(form.get("map_url")).trim().slice(0, 500),
    p_instagram: text(form.get("instagram")).trim().slice(0, 300) || null,
    p_facebook: text(form.get("facebook")).trim().slice(0, 300) || null,
    p_area: text(form.get("area")).trim().replace(/\s+/g, " ").slice(0, 60) || null,
  });
  if (error) console.error("manager_update_venue", error.message);
  const r = error ? "error" : String(data);
  if (r !== "ok") return fail(r);
  if ((await applyVenueLogo(supabase, id, logo, "manager_set_venue_logo")) !== "ok") return fail("logo_failed");

  updateTag("cities");
  updateTag(`venue:${venue.slug}`);
  refresh();
  return { ok: true, attempt: Date.now() };
}
