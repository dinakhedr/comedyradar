import type { Metadata } from "next";
import { publicPagePath } from "@/lib/claim-paths";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  accountAction,
  changeAccountAccess,
  saveAccountField,
  sendPasswordReset,
} from "@/app/actions/admin-accounts";
import { inputCls } from "@/components/auth/field-classes";
import { card, outlineBtn, Tag } from "@/components/dashboard/ui";
import { SaveIcon, TrashIcon } from "@/components/icons";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import { AccessTabs } from "@/components/admin/access-tabs";
import { GrantAccessForm } from "@/components/admin/grant-access-form";
import { accountRoleLabel, signUpMethod } from "@/lib/admin-accounts";
import { actionLabel, typeLabel } from "@/lib/admin-activity";
import { ROLE_LABELS } from "@/lib/dashboard";
import { AccountAvatar } from "@/components/account-avatar";
import { getAdminAccount, requireSuperAdmin, type AdminAccountDetail } from "@/lib/data/admin";
import { UUID } from "@/lib/profile-server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Account" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const MSG: Record<string, [string, boolean]> = {
  signout: ["Signed out of all devices. Open pages stop working within an hour.", true],
  suspend: ["Account suspended and signed out. It can no longer change anything.", true],
  unsuspend: ["Suspension lifted.", true],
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
/** A tighter row for the Security card, so it sits level with Details (Dina, 18 Dec 2026). */
const secRow = "flex flex-wrap items-center gap-2 border-t border-radar-purple/10 py-1.5 text-sm first:border-t-0";
/** Remove access: a red bin icon (Dina, 18 Dec 2026). The ! beats outlineBtn's purple border and text. */
const trashBtn = `${outlineBtn} h-11 w-11 shrink-0 border-[#d12a1f]! bg-white px-0! text-[#d12a1f]! hover:bg-[#d12a1f]/10!`;
const kindLabel = (k: string) => (k === "group" ? "Group" : k === "venue" ? "Venue" : "Comedian");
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
  const [{ data: comedians }, { data: groups }, { data: venueRows }] = await Promise.all([
    supabase.from("comedians").select("id, name").order("name").limit(2000),
    supabase.from("comedy_groups").select("id, name").order("name").limit(2000),
    supabase.from("venues").select("id, name, cities(name)").order("name").limit(3000),
  ]);
  // A venue's city tells two venues with the same name apart.
  const venues = ((venueRows ?? []) as { id: string; name: string; cities: { name: string } | { name: string }[] | null }[]).map((v) => {
    const city = Array.isArray(v.cities) ? v.cities[0]?.name : v.cities?.name;
    return { id: v.id, name: city ? `${v.name} (${city})` : v.name };
  });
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
        <AccountAvatar name={a.name ?? a.email ?? "?"} photo={a.avatar_url ?? null} size={64} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id="acc-name" className="text-[26px] leading-tight font-extrabold break-words">
            {a.name ?? "No name"}
          </h2>
          <p className="text-sm break-all text-radar-purple/75">{a.email}</p>
          <p className="flex flex-wrap items-center gap-1.5">
            {statusTag(a)}
            {a.confirmed && <Tag tone="outline">Email confirmed</Tag>}
            {a.super_admin ? <Tag tone="purple">Super admin</Tag> : <Tag tone="outline">{accountRoleLabel(a.type)}</Tag>}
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

      {/* Details and Security side by side; Pages and access across the full width; Recent activity
          on its own, last before Delete (Dina, 18 Dec 2026). */}
      <div className="grid items-stretch gap-5 xl:grid-cols-2">
        <section aria-labelledby="acc-details" className={`${card} flex h-full flex-col gap-3`}>
          <h2 id="acc-details" className="text-heading font-extrabold">
            Details
          </h2>
          <FieldForm a={a} ret={ret} field="name" label="Name" value={a.name ?? ""} />
          <FieldForm a={a} ret={ret} field="phone" label="Phone" value={a.phone ?? ""} type="tel" />
          <div className="flex flex-col gap-1">
            <span className="text-sm font-extrabold">Email</span>
            <span className="rounded-button bg-lavender px-4 py-2.5 text-sm break-all">{a.email}</span>
            <span className="text-xs text-radar-purple/70">Only the person can change their email, for safety.</span>
          </div>
        </section>

        <section aria-labelledby="acc-security" className={`${card} flex h-full flex-col gap-0.5`}>
          <h2 id="acc-security" className="mb-1.5 text-heading font-extrabold">
            Security
          </h2>
          <div className={secRow}>
            <span className="min-w-0 flex-1">Send a password reset link to their email</span>
            <form action={sendPasswordReset}>
              {hidden}
              <SubmitButton className={outlineBtn}>Send link</SubmitButton>
            </form>
          </div>
          {canAct && (
            <>
              <div className={secRow}>
                <span className="min-w-0 flex-1">Sign them out on every device</span>
                <form action={accountAction}>
                  {hidden}
                  <input type="hidden" name="action" value="signout" />
                  <SubmitButton className={outlineBtn}>Sign out all</SubmitButton>
                </form>
              </div>
              <div className={secRow}>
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
          <p className="mt-auto pt-1.5 text-xs text-radar-purple/70">Passwords are never visible to anyone.</p>
        </section>
      </div>

      {/* Pages and access as two cards side by side (Dina, 18 Dec 2026): Current access on the left;
          Give access and Claims as tabs in one card on the right. */}
      <div className="grid items-stretch gap-5 xl:grid-cols-2">
        <section aria-labelledby="acc-pages" className={`${card} flex h-full flex-col gap-3`}>
          <div className="flex flex-col gap-1">
            <h2 id="acc-pages" className="text-heading font-extrabold">
              Current access <span className="text-base font-bold text-radar-purple/70">({a.profiles.length})</span>
            </h2>
            <p className="text-sm text-radar-purple/75">Pages this person can edit now, and their role on each.</p>
          </div>
          {a.profiles.length === 0 ? (
            <p className="text-sm text-radar-purple/75">No pages yet.</p>
          ) : (
            // A table with Page, Type and Role columns, like the mockup Dina approved (18 Dec 2026).
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-[15px]">
                <thead>
                  <tr className="text-left text-xs font-extrabold tracking-wider text-radar-purple/70 uppercase">
                    <th scope="col" className="pr-3 pb-2">Page</th>
                    <th scope="col" className="pr-3 pb-2">Type</th>
                    <th scope="col" className="pr-3 pb-2">Role</th>
                    <th scope="col" className="pb-2">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {a.profiles.map((p) => (
                    <tr key={`${p.kind}-${p.slug}`} className="border-t border-radar-purple/10 align-middle">
                      <td className="py-3 pr-3">
                        <Link href={publicPagePath(p.kind, p.slug)} className="font-extrabold break-words hover:underline">
                          {p.name}
                        </Link>
                        {p.via_team && <span className="block text-xs font-bold text-radar-purple/70">through a team</span>}
                      </td>
                      <td className="py-3 pr-3">
                        <Tag tone="outline">{kindLabel(p.kind)}</Tag>
                      </td>
                      <td className="py-3 pr-3">
                        {p.access_id ? (
                          <form id={`acc-role-${p.access_id}`} action={changeAccountAccess}>
                            {hidden}
                            <input type="hidden" name="access" value={p.access_id} />
                            <select name="role" defaultValue={p.role} aria-label={`Role on ${p.name}`} className={`${inputCls} min-h-11 w-36! bg-white`}>
                              <option value="manager">{ROLE_LABELS.manager}</option>
                              <option value="moderator">{ROLE_LABELS.moderator}</option>
                            </select>
                          </form>
                        ) : (
                          <Tag tone={p.role === "manager" ? "purple" : "outline"}>{ROLE_LABELS[p.role]}</Tag>
                        )}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        {p.access_id && (
                          <div className="inline-flex items-center gap-1.5">
                            <SubmitButton form={`acc-role-${p.access_id}`} className={`${outlineBtn} whitespace-nowrap`} aria-label={`Save role on ${p.name}`}>
                              Save role
                            </SubmitButton>
                            <form action={changeAccountAccess}>
                              {hidden}
                              <input type="hidden" name="access" value={p.access_id} />
                              <input type="hidden" name="role" value="remove" />
                              <SubmitButton className={trashBtn} aria-label={`Remove access to ${p.name}`} title="Remove access">
                                <TrashIcon size={20} />
                              </SubmitButton>
                            </form>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(a.team.length > 0 || a.member_of.length > 0) && (
            <p className="text-sm">
              {a.team.length > 0 && `Their team: ${a.team.map((m) => `${m.name ?? "Someone"}${m.status === "invited" ? " (invited)" : ""}`).join(", ")}. `}
              {a.member_of.length > 0 && `On the team of: ${a.member_of.map((m) => m.name ?? "Someone").join(", ")}.`}
            </p>
          )}
        </section>

        <section aria-label="Give access and claims" className={`${card} flex h-full flex-col`}>
          <AccessTabs
            label="Give access and claims"
            initial={one(sp.msg) === "pick_page" ? "give" : undefined}
            tabs={[
              {
                id: "give",
                label: "Give access",
                content: (
                  <>
                    <p className="text-sm text-radar-purple/75">Add this person to a comedian, group or venue page.</p>
                    <GrantAccessForm
                      accountId={a.id}
                      ret={ret}
                      comedians={(comedians ?? []) as { id: string; name: string }[]}
                      groups={(groups ?? []) as { id: string; name: string }[]}
                      venues={venues}
                    />
                  </>
                ),
              },
              {
                id: "claims",
                label: "Claims",
                count: claims.length,
                content: (
                  <>
                    <p className="text-sm text-radar-purple/75">Requests this person sent to own a page. Approving one gives access.</p>
                    {claims.length === 0 ? (
                      <p className="text-sm text-radar-purple/75">No claims.</p>
                    ) : (
                      <ul className="flex flex-col">
                        {claims.map((c, i) => (
                          <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-radar-purple/10 py-3 first:border-t-0">
                            <div className="flex min-w-48 flex-1 flex-col gap-0.5">
                              <span>
                                <strong>{c.name ?? "A page"}</strong>
                                <span className="ml-1.5 text-xs font-bold text-radar-purple/70">{kindLabel(c.kind)}</span>
                              </span>
                              <span className="text-sm text-radar-purple/75">
                                {day(c.created_at)}
                                {c.method && ` · ${PROOF[c.method] ?? c.method}`}
                              </span>
                            </div>
                            <Tag tone={c.status === "approved" ? "yellow" : c.status === "pending" ? "outline" : "pink"}>
                              {c.status.charAt(0).toUpperCase() + c.status.slice(1)}
                            </Tag>
                            <Link href="/admin/review" className="text-sm font-extrabold underline">
                              Open in Review queue
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                ),
              },
            ]}
          />
        </section>
      </div>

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
