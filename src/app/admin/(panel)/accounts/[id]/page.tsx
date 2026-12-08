import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  accountAction,
  changeAccountAccess,
  grantAccountAccess,
  saveAccountField,
  sendPasswordReset,
  setAccountType,
} from "@/app/actions/admin-accounts";
import { inputCls } from "@/components/auth/field-classes";
import { card, outlineBtn, Tag } from "@/components/dashboard/ui";
import { CloseIcon, SaveIcon } from "@/components/icons";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import { ACCOUNT_KINDS, accountKindLabel, signUpMethod } from "@/lib/admin-accounts";
import { actionLabel, typeLabel } from "@/lib/admin-activity";
import { ROLE_LABELS } from "@/lib/dashboard";
import { getAdminAccount, requireSuperAdmin, type AdminAccountDetail } from "@/lib/data/admin";
import { UUID } from "@/lib/profile-server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Account" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const MSG: Record<string, [string, boolean]> = {
  signout: ["Signed out of all devices. Open pages stop working within an hour.", true],
  suspend: ["Account suspended and signed out. It can no longer change anything.", true],
  unsuspend: ["Suspension lifted.", true],
  type_saved: ["Account type saved.", true],
  name_saved: ["Name saved.", true],
  phone_saved: ["Phone saved.", true],
  access_saved: ["Role saved.", true],
  access_removed: ["Access removed.", true],
  access_added: ["Access given.", true],
  reset_sent: ["Password reset link sent to their email.", true],
  bad_name: ["Please enter a name of 2 to 80 characters.", false],
  bad_phone: ["Please use digits, spaces and + only for the phone.", false],
  pick_page: ["Please pick a page from the list and a role.", false],
  rate_limit: ["Too many emails were sent just now. Please try again in a few minutes.", false],
  protected: ["Super admin accounts cannot be signed out, suspended or deleted from here.", false],
  error: ["Something went wrong. Please try again.", false],
};
const when = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Africa/Cairo",
      })
    : "Never";
const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" }) : "";
const saveBtn = `${outlineBtn} h-11 w-11 shrink-0 bg-white px-0!`;
const row = "flex flex-wrap items-center gap-2 border-t border-radar-purple/10 py-2.5 text-sm first:border-t-0";
const PROOF: Record<string, string> = {
  official_dm: "Instagram message",
  comedian_confirms: "They confirm",
  business_email: "Business email",
  document: "Document",
  call: "Short call",
};

function statusTag(a: AdminAccountDetail) {
  if (a.status === "suspended") return <Tag tone="pink">Suspended</Tag>;
  if (a.status === "unconfirmed") return <Tag tone="outline">Email not confirmed</Tag>;
  return <Tag tone="yellow">Active</Tag>;
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className={`${card} flex flex-col gap-0.5 p-4!`}>
      <span className="text-base font-extrabold break-words">{value}</span>
      <span className="text-xs font-bold text-radar-purple/70">{label}</span>
    </div>
  );
}

function FieldForm({ a, ret, field, label, value, type = "text" }: { a: AdminAccountDetail; ret: string; field: "name" | "phone"; label: string; value: string; type?: string }) {
  const id = `acc-${field}`;
  return (
    <form action={saveAccountField} className="flex flex-col gap-1">
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="ret" value={ret} />
      <input type="hidden" name="field" value={field} />
      <label htmlFor={id} className="text-sm font-extrabold">
        {label}
      </label>
      <div className="flex gap-2">
        <input id={id} name="value" type={type} defaultValue={value} maxLength={field === "name" ? 80 : 30} className={`${inputCls} min-h-11 min-w-0 flex-1`} />
        <SubmitButton className={saveBtn} aria-label={`Save ${label.toLowerCase()}`} title={`Save ${label.toLowerCase()}`}>
          <SaveIcon />
        </SubmitButton>
      </div>
    </form>
  );
}

async function Content({ params, searchParams }: { params: PageProps<"/admin/accounts/[id]">["params"]; searchParams: PageProps<"/admin/accounts/[id]">["searchParams"] }) {
  await connection();
  const [me, { id }, sp] = await Promise.all([requireSuperAdmin(), params, searchParams]);
  if (!UUID.test(id)) notFound();
  const a = await getAdminAccount(id);
  if (!a) notFound();
  const supabase = await createClient();
  const [{ data: comedians }, { data: groups }] = await Promise.all([
    supabase.from("comedians").select("id, name").order("name").limit(2000),
    supabase.from("comedy_groups").select("id, name").order("name").limit(2000),
  ]);
  const ret = `/admin/accounts/${a.id}`;
  const msg = MSG[one(sp.msg)];
  const canAct = !a.super_admin && a.id !== me.id;
  const hidden = (
    <>
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="ret" value={ret} />
    </>
  );
  const claims = a.claims ?? [];
  const activity = a.activity ?? [];

  return (
    <div className="flex flex-col gap-5">
      {msg && (msg[1] ? <SuccessNote>{msg[0]}</SuccessNote> : <ErrorNote>{msg[0]}</ErrorNote>)}

      <section aria-labelledby="acc-name" className={`${card} flex flex-wrap items-center gap-4`}>
        <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-spotlight-yellow text-3xl font-extrabold text-radar-purple">
          {(a.name ?? a.email ?? "?").trim().charAt(0).toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id="acc-name" className="text-[26px] leading-tight font-extrabold break-words">
            {a.name ?? "No name"}
          </h2>
          <p className="text-sm break-all text-radar-purple/75">{a.email}</p>
          <p className="flex flex-wrap items-center gap-1.5">
            {statusTag(a)}
            {a.confirmed && <Tag tone="outline">Email confirmed</Tag>}
            <Tag tone="outline">{accountKindLabel(a.type)}</Tag>
            {a.super_admin && <Tag tone="purple">Super admin</Tag>}
          </p>
        </div>
      </section>

      <section aria-label="At a glance" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Tile label="Joined" value={day(a.created_at)} />
        <Tile label="Last sign-in" value={when(a.last_sign_in_at)} />
        <Tile label="Signed up with" value={signUpMethod(a.provider)} />
        <Tile label="2-step" value={a.two_step ? "On" : "Off"} />
        <Tile label="Access" value={a.profiles.length === 1 ? "1 page" : `${a.profiles.length} pages`} />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <section aria-labelledby="acc-details" className={`${card} flex flex-col gap-4`}>
          <h2 id="acc-details" className="text-heading font-extrabold">
            Details
          </h2>
          <FieldForm a={a} ret={ret} field="name" label="Name" value={a.name ?? ""} />
          <FieldForm a={a} ret={ret} field="phone" label="Phone" value={a.phone ?? ""} type="tel" />
          <form action={setAccountType} className="flex flex-col gap-1">
            {hidden}
            <label htmlFor="acc-type" className="text-sm font-extrabold">
              Account type
            </label>
            <div className="flex gap-2">
              <select id="acc-type" name="type" defaultValue={a.type} className={`${inputCls} min-h-11 min-w-0 flex-1 bg-white`}>
                {ACCOUNT_KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
              <SubmitButton className={saveBtn} aria-label="Save account type" title="Save account type">
                <SaveIcon />
              </SubmitButton>
            </div>
            <span className="text-xs text-radar-purple/70">A label only. What they can do comes from the pages below.</span>
          </form>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-extrabold">Email</span>
            <span className="rounded-button bg-lavender px-4 py-2.5 text-sm break-all">{a.email}</span>
            <span className="text-xs text-radar-purple/70">Only the person can change their email, for safety.</span>
          </div>
        </section>

        <section aria-labelledby="acc-pages" className={`${card} flex flex-col gap-3`}>
          <h2 id="acc-pages" className="text-heading font-extrabold">
            Pages and access
          </h2>
          {a.profiles.length === 0 ? (
            <p className="text-sm text-radar-purple/75">No pages yet.</p>
          ) : (
            <ul className="flex flex-col">
              {a.profiles.map((p) => (
                <li key={`${p.kind}-${p.slug}`} className={row}>
                  <Link href={`/${p.kind === "group" ? "groups" : "comedians"}/${p.slug}`} className="min-w-0 flex-1 font-extrabold break-words hover:underline">
                    {p.name}
                    <span className="ml-1.5 text-xs font-bold text-radar-purple/70">{p.kind === "group" ? "Group" : "Comedian"}</span>
                    {p.via_team && <span className="ml-1.5 text-xs font-bold text-radar-purple/70">through a team</span>}
                  </Link>
                  {p.access_id ? (
                    <>
                      <form action={changeAccountAccess} className="flex gap-1.5">
                        {hidden}
                        <input type="hidden" name="access" value={p.access_id} />
                        <select name="role" defaultValue={p.role} aria-label={`Role on ${p.name}`} className={`${inputCls} min-h-11 w-36 bg-white`}>
                          <option value="admin">{ROLE_LABELS.admin}</option>
                          <option value="moderator">{ROLE_LABELS.moderator}</option>
                        </select>
                        <SubmitButton className={saveBtn} aria-label={`Save role on ${p.name}`} title="Save role">
                          <SaveIcon />
                        </SubmitButton>
                      </form>
                      <form action={changeAccountAccess}>
                        {hidden}
                        <input type="hidden" name="access" value={p.access_id} />
                        <input type="hidden" name="role" value="remove" />
                        <SubmitButton className={saveBtn} aria-label={`Remove access to ${p.name}`} title="Remove access">
                          <CloseIcon size={18} />
                        </SubmitButton>
                      </form>
                    </>
                  ) : (
                    <Tag tone={p.role === "admin" ? "purple" : "outline"}>{ROLE_LABELS[p.role]}</Tag>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form action={grantAccountAccess} className="flex flex-col gap-1.5 rounded-button bg-lavender p-3">
            {hidden}
            <label htmlFor="acc-grant" className="text-sm font-extrabold">
              Give access to a page
            </label>
            <div className="flex flex-wrap gap-2">
              <select id="acc-grant" name="page" defaultValue="" className={`${inputCls} min-h-11 min-w-0 flex-1 bg-white`}>
                <option value="">Pick a page…</option>
                <optgroup label="Comedians">
                  {(comedians ?? []).map((c) => (
                    <option key={c.id} value={`comedian:${c.id}`}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Groups, clubs and organisers">
                  {(groups ?? []).map((g) => (
                    <option key={g.id} value={`group:${g.id}`}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
              </select>
              <select name="role" defaultValue="admin" aria-label="Role" className={`${inputCls} min-h-11 w-36 bg-white`}>
                <option value="admin">{ROLE_LABELS.admin}</option>
                <option value="moderator">{ROLE_LABELS.moderator}</option>
              </select>
              <SubmitButton className={`${outlineBtn} bg-white`}>Give access</SubmitButton>
            </div>
          </form>

          <h3 className="mt-2 font-extrabold">Claims</h3>
          {claims.length === 0 ? (
            <p className="text-sm text-radar-purple/75">No claims.</p>
          ) : (
            <ul className="flex flex-col">
              {claims.map((c, i) => (
                <li key={i} className={row}>
                  <span className="min-w-0 flex-1">
                    <strong>{c.name ?? "A page"}</strong> · {day(c.created_at)}
                    {c.method && ` · ${PROOF[c.method] ?? c.method}`}
                  </span>
                  <Tag tone={c.status === "approved" ? "yellow" : c.status === "pending" ? "outline" : "pink"}>
                    {c.status.charAt(0).toUpperCase() + c.status.slice(1)}
                  </Tag>
                </li>
              ))}
            </ul>
          )}
          {(a.team.length > 0 || a.member_of.length > 0) && (
            <p className="text-sm">
              {a.team.length > 0 && `Their team: ${a.team.map((m) => `${m.name ?? "Someone"}${m.status === "invited" ? " (invited)" : ""}`).join(", ")}. `}
              {a.member_of.length > 0 && `On the team of: ${a.member_of.map((m) => m.name ?? "Someone").join(", ")}.`}
            </p>
          )}
        </section>

        <section aria-labelledby="acc-security" className={`${card} flex flex-col gap-1`}>
          <h2 id="acc-security" className="mb-2 text-heading font-extrabold">
            Security
          </h2>
          <div className={row}>
            <span className="min-w-0 flex-1">Send a password reset link to their email</span>
            <form action={sendPasswordReset}>
              {hidden}
              <SubmitButton className={outlineBtn}>Send link</SubmitButton>
            </form>
          </div>
          {canAct && (
            <>
              <div className={row}>
                <span className="min-w-0 flex-1">Sign them out on every device</span>
                <form action={accountAction}>
                  {hidden}
                  <input type="hidden" name="action" value="signout" />
                  <SubmitButton className={outlineBtn}>Sign out all</SubmitButton>
                </form>
              </div>
              <div className={row}>
                <span className="min-w-0 flex-1">
                  {a.suspended ? "They can't change anything now" : "Stop every change, keep their pages public"}
                </span>
                <form action={accountAction}>
                  {hidden}
                  <input type="hidden" name="action" value={a.suspended ? "unsuspend" : "suspend"} />
                  <SubmitButton
                    className={
                      a.suspended
                        ? outlineBtn
                        : "inline-flex min-h-11 items-center justify-center rounded-button bg-stage-black px-4 text-[15px] font-extrabold text-white hover:bg-black"
                    }
                  >
                    {a.suspended ? "Lift the suspension" : "Suspend account"}
                  </SubmitButton>
                </form>
              </div>
            </>
          )}
          <p className="pt-2 text-xs text-radar-purple/70">Passwords are never visible to anyone.</p>
        </section>

        <section aria-labelledby="acc-activity" className={`${card} flex flex-col gap-1`}>
          <h2 id="acc-activity" className="mb-2 text-heading font-extrabold">
            Recent activity
          </h2>
          {activity.length === 0 ? (
            <p className="text-sm text-radar-purple/75">Nothing yet.</p>
          ) : (
            <ul className="flex flex-col">
              {activity.map((x, i) => (
                <li key={i} className={`${row} flex-nowrap items-start`}>
                  <span className="w-36 shrink-0 text-xs text-radar-purple/70">{when(x.at)}</span>
                  <span className="min-w-0 flex-1 break-words">
                    {actionLabel(x.action)} · {typeLabel(x.type).toLowerCase()}
                    {x.name && <strong> “{x.name}”</strong>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href={`/admin/activity?who=${a.id}`} className="pt-2 text-sm font-extrabold underline">
            See all in Activity log
          </Link>
        </section>
      </div>

      {canAct && (
        <section aria-labelledby="acc-delete" className={`${card} flex flex-col gap-3 border-2 border-[#d12a1f]`}>
          <h2 id="acc-delete" className="text-heading font-extrabold text-[#d12a1f]">
            Delete account
          </h2>
          <p className="text-sm">Deletes this person and their personal data from Comedy Radar for good. Their public pages stay. This can&apos;t be undone.</p>
          <Link
            href={`/admin/accounts/${a.id}/delete`}
            className="inline-flex min-h-11 items-center justify-center self-start rounded-button bg-[#d12a1f] px-5 text-[15px] font-extrabold text-white hover:bg-[#b0231a]"
          >
            Delete account…
          </Link>
        </section>
      )}
    </div>
  );
}

/** Admin > Accounts > one account, full screen (Dina, 8 Dec 2026): everything about the account in one place. */
export default function AdminAccountPage({ params, searchParams }: PageProps<"/admin/accounts/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Link href="/admin/accounts" className="text-sm font-extrabold underline">
          Back to all accounts
        </Link>
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">ACCOUNT</h1>
      </div>
      <Suspense fallback={<div className={`${card} h-96 animate-pulse`} aria-busy="true" />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
