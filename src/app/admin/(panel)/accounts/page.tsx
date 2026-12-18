import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { inputCls, labelCls } from "@/components/auth/field-classes";
import { card, outlineBtn, Tag, TopNumberCard } from "@/components/dashboard/ui";
import { startActingAs } from "@/app/actions/act-as";
import { SubmitButton } from "@/components/submit-button";
import { EditIcon, LockIcon, MailIcon, PeopleIcon, ShieldIcon, SignInIcon, StarIcon, UserIcon } from "@/components/icons";
import {
  ACCOUNT_STATUSES,
  ACCOUNT_TYPES,
  accountStatusOf,
  accountRoleLabel,
  accountTypeOf,
} from "@/lib/admin-accounts";
import { ROLE_LABELS } from "@/lib/dashboard";
import {
  getAdminAccounts,
  requireSuperAdmin,
  type AdminAccountRow,
} from "@/lib/data/admin";
import { redirect } from "next/navigation";
import { UUID } from "@/lib/profile-server";
import { ErrorNote, SuccessNote } from "@/components/status-note";
import { LinkPending } from "@/components/link-pending";

export const metadata: Metadata = { title: "Accounts" };

const one = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v[0] : v) ?? "";
const MSG: Record<string, [string, boolean]> = {
  signout: [
    "Signed out of all devices. Open pages stop working within an hour.",
    true,
  ],
  suspend: [
    "Account suspended and signed out. It can no longer change anything.",
    true,
  ],
  unsuspend: ["Suspension lifted.", true],
  deleted: ["Account deleted for good.", true],
  reset_sent: ["Password reset link sent to their email.", true],
  rate_limit: [
    "Too many emails were sent just now. Please try again in a few minutes.",
    false,
  ],
  protected: [
    "Super admin accounts cannot be signed out or suspended from here.",
    false,
  ],
  error: ["Something went wrong. Please try again.", false],
  act_as_setup: ["Acting as an account needs the Supabase secret key in Vercel first.", false],
  act_as_error: ["We couldn't open that account's dashboard. Please try again.", false],
};
const iconBtn =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-button text-radar-purple hover:bg-lavender";
const th = "px-2 py-2 font-extrabold whitespace-nowrap";
const when = (iso: string | null) =>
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
function statusTag(a: AdminAccountRow) {
  if (a.status === "suspended") return <Tag tone="pink">Suspended</Tag>;
  if (a.status === "unconfirmed")
    return <Tag tone="outline">Email not confirmed</Tag>;
  return <Tag tone="yellow">Active</Tag>;
}
const typeLabel = (a: AdminAccountRow) => (a.super_admin ? "Super admin" : accountRoleLabel(a.type));
/** One colour per account type (Dina, 18 Dec 2026): Super admin dark purple, Manager yellow,
 *  Member purple, Moderator light pink. Used for the Type pill and the stripe at the start of each row. */
const TYPE_COLOURS: Record<string, { pill: string; stripe: string }> = {
  "Super admin": { pill: "bg-radar-purple text-white", stripe: "shadow-[inset_6px_0_0_#2B0B4F]" },
  Manager: { pill: "bg-spotlight-yellow text-radar-purple", stripe: "shadow-[inset_6px_0_0_#FFD60A]" },
  Member: { pill: "bg-[#C9B0F2] text-radar-purple", stripe: "shadow-[inset_6px_0_0_#C9B0F2]" },
  Moderator: { pill: "bg-[#FFD3E2] text-radar-purple", stripe: "shadow-[inset_6px_0_0_#FFD3E2]" },
};
const typeColours = (a: AdminAccountRow) => TYPE_COLOURS[typeLabel(a)] ?? TYPE_COLOURS.Member;
const n = (v: number | null | undefined) => (v ?? 0).toLocaleString("en");

function ProfilesCell({ a }: { a: AdminAccountRow }) {
  if (a.profiles.length === 0)
    return <span className="text-radar-purple/60">None</span>;
  const first = a.profiles.slice(0, 2);
  return (
    <span className="text-xs">
      {first.map((p) => (
        <span key={`${p.kind}-${p.slug}`} className="block break-words">
          <strong>{p.name}</strong> · {ROLE_LABELS[p.role]}
        </span>
      ))}
      {a.profiles.length > 2 && (
        <span className="block text-radar-purple/70">
          +{a.profiles.length - 2} more
        </span>
      )}
    </span>
  );
}

async function Content({
  searchParams,
}: {
  searchParams: PageProps<"/admin/accounts">["searchParams"];
}) {
  await connection();
  const [me, sp] = await Promise.all([requireSuperAdmin(), searchParams]);
  const q = one(sp.q).slice(0, 80);
  const type = accountTypeOf(one(sp.type));
  const status = accountStatusOf(one(sp.status));
  // Old links (?a=<id>) opened a side panel: the account now has its own page.
  if (UUID.test(one(sp.a))) redirect(`/admin/accounts/${one(sp.a)}`);
  const data = await getAdminAccounts({ q, type, status });
  const msg = MSG[one(sp.msg)];

  const filtered = q || type || status;

  return (
    <>
      {msg && (
        msg[1] ? (
          <SuccessNote>{msg[0]}</SuccessNote>
        ) : (
          <ErrorNote>{msg[0]}</ErrorNote>
        )
      )}
      <section
        aria-label="Numbers"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
      >
        {/* Same card parts as the dashboard, icon on top so six fit in one row (Dina picked B, 18 Dec 2026). */}
        <TopNumberCard label="Accounts" value={n(data.stats.total)} note={`${data.stats.new_7} new this week`} icon={<PeopleIcon size={22} />} tile="bg-[#E6DAF7]" />
        <TopNumberCard label="Members" value={n(data.stats.members)} note="No pages yet" icon={<UserIcon size={22} />} tile="bg-[#C9B0F2]" />
        <TopNumberCard label="Moderators" value={n(data.stats.moderators)} note="Work on a page's shows" icon={<ShieldIcon size={22} />} tile="bg-[#FFD3E2]" />
        <TopNumberCard label="Managers" value={n(data.stats.managers)} note="Run a page and its team" icon={<StarIcon size={22} />} tile="bg-spotlight-yellow" />
        <TopNumberCard label="Email not confirmed" value={n(data.stats.unconfirmed)} note="Can't sign in yet" icon={<MailIcon size={22} />} tile="bg-[#DDF5E5]" />
        <TopNumberCard label="Suspended" value={n(data.stats.suspended)} note="Can't change anything" icon={<LockIcon size={22} />} tile="bg-[#ECE7F2]" />
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <section
          aria-labelledby="list"
          className={`${card} flex min-w-0 flex-col gap-4`}
        >
          <h2 id="list" className="sr-only">
            Accounts
          </h2>
          <form
            method="get"
            action="/admin/accounts"
            className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end"
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="aa-q" className={labelCls}>
                Search
              </label>
              <input
                id="aa-q"
                name="q"
                defaultValue={q}
                placeholder="Name or email"
                className={`${inputCls} min-h-11`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="aa-type" className={labelCls}>
                Role
              </label>
              <select
                id="aa-type"
                name="type"
                defaultValue={type}
                className={`${inputCls} min-h-11`}
              >
                <option value="">Everyone</option>
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="aa-status" className={labelCls}>
                Status
              </label>
              <select
                id="aa-status"
                name="status"
                defaultValue={status}
                className={`${inputCls} min-h-11`}
              >
                <option value="">Any status</option>
                {ACCOUNT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button type="submit" className={outlineBtn}>
                Show
              </button>
              {filtered && (
                <Link
                  href="/admin/accounts"
                  className={`${outlineBtn} border-transparent`}
                >
                  Clear
                </Link>
              )}
            </div>
          </form>

          {data.rows.length === 0 ? (
            <p className="text-radar-purple/80">
              {filtered
                ? "No accounts match these filters."
                : "No accounts yet."}
            </p>
          ) : (
            <div className="relative -mx-4 overflow-x-auto md:mx-0">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-radar-purple/15 text-xs tracking-wider text-radar-purple/70 uppercase">
                    <th className="py-2 pr-2 pl-5 font-extrabold">
                      Account
                    </th>
                    <th className={th}>Type</th>
                    <th className={th}>Profiles and role</th>
                    <th className={th}>Last sign-in</th>
                    <th className={th}>2-step</th>
                    <th className={th}>Status</th>
                    <th className="px-2 py-2">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((a) => (
                    <tr
                      key={a.id}
                      className="border-b border-radar-purple/10 align-top"
                    >
                      <td className={`max-w-64 py-2 pr-2 pl-5 ${typeColours(a).stripe}`}>
                        <Link
                          href={`/admin/accounts/${a.id}`}
                          className="font-extrabold break-words hover:underline"
                        >
                          {a.name ?? a.email ?? "No name"}
                        </Link>
                        <span className="block text-xs break-all text-radar-purple/70">
                          {a.email}
                        </span>
                      </td>
                      <td className="px-2 py-2 text-xs">
                        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap ${typeColours(a).pill}`}>{typeLabel(a)}</span>
                        {a.team_member && (
                          <span className="block text-radar-purple/70">
                            Team member
                          </span>
                        )}
                      </td>
                      <td className="max-w-56 px-2 py-2">
                        <ProfilesCell a={a} />
                      </td>
                      <td className="px-2 py-2 text-xs whitespace-nowrap">
                        {when(a.last_sign_in_at)}
                      </td>
                      <td className="px-2 py-2">
                        {a.two_step ? (
                          <Tag tone="outline">On</Tag>
                        ) : (
                          <span className="text-xs text-radar-purple/60">
                            Off
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2">{statusTag(a)}</td>
                      <td className="px-2 py-1 text-right whitespace-nowrap">
                        <Link
                          href={`/admin/accounts/${a.id}`}
                          className={iconBtn}
                          aria-label={`Manage ${a.name ?? a.email}`}
                          title="Manage"
                        >
                          <LinkPending><EditIcon /></LinkPending>
                        </Link>
                        {/* Act as this account: super admin only, never another super admin or yourself (Dina, 18 Dec 2026). */}
                        {!a.super_admin && a.id !== me.id && (
                          <form action={startActingAs} className="inline-block">
                            <input type="hidden" name="id" value={a.id} />
                            <SubmitButton
                              className={`${iconBtn} bg-lavender`}
                              aria-label={`Open ${a.name ?? a.email}'s dashboard as them`}
                              title="Open their dashboard as them"
                            >
                              <SignInIcon />
                            </SubmitButton>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.rows.length >= 300 && (
            <p className="text-sm text-radar-purple/75">
              Showing the newest 300. Search to narrow the list.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

/** Admin Accounts (spec 11.5 item 5). */
export default function AdminAccountsPage({
  searchParams,
}: PageProps<"/admin/accounts">) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[32px] leading-none md:text-[44px]">
        ACCOUNTS
      </h1>
      <Suspense
        fallback={
          <div className={`${card} h-96 animate-pulse`} aria-busy="true" />
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
