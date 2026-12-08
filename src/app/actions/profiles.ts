"use server";

import { redirect } from "next/navigation";
import { claimArea } from "@/lib/claim-paths";
import { updateTag } from "next/cache";
import {
  checkClaim,
  claimKind,
  proofsFor,
  type ClaimErrors,
  type ProfileErrors,
  type ClaimKind,
  type ProfileKind,
} from "@/lib/profile-forms";
import { adminListPath } from "@/lib/admin-paths";
import { requireSuperAdmin } from "@/lib/data/admin";
import { requireAccount } from "@/lib/data/dashboard";
import { addMembers, freeSlug, origin, photoError, readProfileForm, text, uploadImage, UUID } from "@/lib/profile-server";
import { createClient } from "@/lib/supabase/server";
import { groupTypeFlags } from "@/lib/group-kind";

export type FoundProfile = {
  kind: ClaimKind;
  id: string;
  name: string;
  name_ar: string | null;
  slug: string | null;
  photo_url: string | null;
  status: "published" | "pending";
  has_admin: boolean;
  score: number;
  /** City of a venue. */
  place: string | null;
};


/** Profiles with a similar English or Arabic name (published or in review). */
export async function findProfiles(q: string): Promise<FoundProfile[]> {
  await requireAccount();
  const query = q.trim().slice(0, 80);
  if (query.replace(/\s+/g, "").length < 2) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("find_profiles", { q: query });
  if (error) console.error("find_profiles", error.message);
  return (data ?? []) as FoundProfile[];
}

/** Comedians for the group member picker. */
export async function findComedians(q: string): Promise<{ id: string; name: string; status: string }[]> {
  return (await findProfiles(q)).filter((p) => p.kind === "comedian").map((p) => ({ id: p.id, name: p.name, status: p.status }));
}

// ---------------------------------------------------------------------------
// Create a profile
// ---------------------------------------------------------------------------

const ADMIN_STATUSES = ["published", "pending", "draft"] as const;

export type CreateState = {
  message?: string;
  errors?: ProfileErrors & { photo?: string };
  duplicates?: FoundProfile[];
  /** What was typed, so the form keeps it after an error. */
  input?: { fields: Record<string, string>; styles: string[]; members: { id: string; name: string }[] };
  /** Changes on every answer, so the form shows the values again. */
  attempt?: number;
};

function echo(form: FormData): NonNullable<CreateState["input"]> {
  const fields: Record<string, string> = {};
  for (const k of ["name", "name_ar", "bio", "country", "instagram", "tiktok", "youtube", "facebook", "website", "language", "new_members", "status", "group_type"]) {
    fields[k] = text(form.get(k)).slice(0, 2000);
  }
  const ids = form.getAll("member_ids").map(String);
  const names = form.getAll("member_names").map(String);
  return {
    fields,
    styles: form.getAll("styles").map(String),
    members: ids.filter((id) => UUID.test(id)).slice(0, 20).map((id, i) => ({ id, name: (names[i] ?? "").slice(0, 80) })),
  };
}

export async function createProfile(_prev: CreateState, form: FormData): Promise<CreateState> {
  const account = await requireAccount();
  if (account.is_suspended) return { message: "This account is suspended." };
  return makeProfile(form, account.id, false);
}

/**
 * Admin > Comedians or Groups > Add new: the super admin adds a profile with
 * the status she picks (Published by default), marked "seeded by Comedy
 * Radar". She does not become its admin, so it waits for its owner to claim it.
 */
export async function adminCreateProfile(_prev: CreateState, form: FormData): Promise<CreateState> {
  const account = await requireSuperAdmin();
  return makeProfile(form, account.id, true);
}

async function makeProfile(form: FormData, accountId: string, admin: boolean): Promise<CreateState> {
  const kind: ProfileKind = text(form.get("kind")) === "group" ? "group" : "comedian";
  const { values, errors } = readProfileForm(form, kind);

  const { file, error: photoErr } = photoError(form, "photo");
  // Profiles have no cover photo any more (Dina, 2026-11-27).
  if (!values || photoErr) {
    return {
      errors: { ...errors, ...(photoErr ? { photo: photoErr } : {}) },
      message: "Please check the highlighted fields.",
      input: echo(form),
      attempt: Date.now(),
    };
  }

  // Duplicate check on the English and Arabic names (spec 11.3).
  if (form.get("not_duplicate") !== "on") {
    const found = [...(await findProfiles(values.name)), ...(values.name_ar ? await findProfiles(values.name_ar) : [])];
    const close = [...new Map(found.filter((p) => p.kind === kind && p.score >= 0.75).map((p) => [p.id, p])).values()];
    if (close.length) {
      return {
        duplicates: close,
        message: "This looks like a profile that is already on Comedy Radar. Claim it instead, or tick the box to confirm it's someone else.",
        input: echo(form),
        attempt: Date.now(),
      };
    }
  }

  const supabase = await createClient();
  const table = kind === "group" ? "comedy_groups" : "comedians";
  const free = await freeSlug(supabase, table, values.name, kind);
  const base = free.base;
  let slug = free.slug;
  const status = admin
    ? (ADMIN_STATUSES.find((x) => x === text(form.get("status"))) ?? "published")
    : text(form.get("intent")) === "draft"
      ? "draft"
      : "pending";

  let id: string | null = null;
  for (let attempt = 0; attempt < 3 && !id; attempt++) {
    const { data, error } = await supabase
      .from(table)
      .insert({ ...values, slug, status, ...(admin ? { seeded: true } : {}), ...(admin && kind === "group" ? groupTypeFlags(form.get("group_type")) : {}) })
      .select("id")
      .single();
    if (data) id = (data as { id: string }).id;
    else if (error?.code === "23505") slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    else {
      console.error("createProfile", error?.message);
      return { message: "We couldn't save the profile. Please try again.", input: echo(form), attempt: Date.now() };
    }
  }
  if (!id) return { message: "We couldn't save the profile. Please try again." };

  // Photo: saved after the profile exists, because the folder is named after it.
  if (file) {
    const url = await uploadImage(supabase, kind === "group" ? "groups" : "comedians", id, "photo", file);
    if (url) await supabase.from(table).update({ photo_url: url }).eq("id", id);
  }

  const members = kind === "group" ? await addMembers(supabase, accountId, id, form, 1, admin ? status : "draft") : null;

  if (admin) {
    // The database makes the creator an admin; the super admin should not be one.
    const col = kind === "group" ? "group_id" : "comedian_id";
    await supabase.from("profile_access").delete().eq("account_id", accountId).eq(col, id);
    if (members?.created.length) await supabase.from("profile_access").delete().eq("account_id", accountId).in("comedian_id", members.created);
    updateTag("profiles");
    redirect(`${adminListPath(kind)}?msg=created&p=${kind}:${id}`);
  }

  updateTag("profiles");
  const created = `${kind === "group" ? "g" : "c"}:${slug}`;
  redirect(claimArea(form.get("area")) === "account" ? `/account/claims?created=${created}` : `/dashboard/profiles?created=${created}`);
}

// ---------------------------------------------------------------------------
// Claim a profile
// ---------------------------------------------------------------------------

export type ClaimState = { message?: string; errors?: ClaimErrors; done?: { method: string; confirmUrl?: string; handle?: string } };

export async function claimProfile(_prev: ClaimState, form: FormData): Promise<ClaimState> {
  const account = await requireAccount();
  if (account.is_suspended) return { message: "This account is suspended." };
  const kind = claimKind(text(form.get("kind"))) ?? "comedian";
  const profileId = text(form.get("profile_id"));
  if (!UUID.test(profileId)) return { message: "We couldn't find this page." };

  const doc = form.get("document");
  const file = doc instanceof File && doc.size > 0 ? doc : null;
  const method = text(form.get("method"));
  const { errors, proofValue } = checkClaim(
    kind,
    { relation: text(form.get("relation")), method, proof: text(form.get(`proof_${method}`)), file: file ? { size: file.size, type: file.type } : null },
    proofsFor(kind),
  );
  if (Object.keys(errors).length) return { errors, message: "Please check the highlighted fields." };

  const supabase = await createClient();
  const table = { comedian: "comedians", group: "comedy_groups", venue: "venues" }[kind];
  const { data: profile } = await supabase.from(table).select("id, status").eq("id", profileId).eq("status", "published").maybeSingle();
  if (!profile) return { message: "We couldn't find this page." };

  const column = { comedian: "comedian_id", group: "group_id", venue: "venue_id" }[kind];
  const { data: open } = await supabase
    .from("access_requests")
    .select("id")
    .eq("account_id", account.id)
    .eq("type", "claim")
    .eq("status", "pending")
    .eq(column, profileId)
    .limit(1);
  if (open?.length) return { message: "You already sent a claim for this page. We will let you know when it is reviewed." };

  let proofPath: string | null = null;
  if (method === "document" && file) {
    const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    proofPath = `${account.id}/${profileId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("claim-documents").upload(proofPath, file, { contentType: file.type });
    if (error) {
      console.error("claim document", error.message);
      return { errors: { file: "We couldn't upload the document. Please try again." } };
    }
  }

  const { data: row, error } = await supabase
    .from("access_requests")
    .insert({
      type: "claim",
      account_id: account.id,
      [column]: profileId,
      role: "manager",
      relation: text(form.get("relation")),
      proof_method: method,
      proof_value: proofValue,
      proof_file_path: proofPath,
    })
    .select("confirm_token")
    .single();
  if (error || !row) {
    console.error("claimProfile", error?.message);
    return { message: "We couldn't send your claim. Please try again." };
  }

  const token = (row as { confirm_token: string | null }).confirm_token;
  return {
    done: {
      method,
      confirmUrl: method === "comedian_confirms" && token ? `${await origin()}/claim/confirm/${token}` : undefined,
      handle: method === "official_dm" ? (proofValue ?? undefined) : undefined,
    },
  };
}

// ---------------------------------------------------------------------------
// "The comedian confirms" link (public, no account needed)
// ---------------------------------------------------------------------------

export type ConfirmState = { ok?: boolean; message?: string };

export async function confirmClaim(_prev: ConfirmState, form: FormData): Promise<ConfirmState> {
  const token = text(form.get("token"));
  const name = text(form.get("name")).trim();
  if (!UUID.test(token)) return { message: "This link is not valid." };
  if (name.length < 2) return { message: "Please type your name." };
  const { createPublicClient } = await import("@/lib/supabase/public");
  const db = createPublicClient();
  if (!db) return { message: "Please try again later." };
  const { data, error } = await db.rpc("confirm_claim", { p_token: token, p_name: name.slice(0, 80) });
  if (error) console.error("confirm_claim", error.message);
  return data ? { ok: true } : { message: "This link has expired or was already used." };
}
