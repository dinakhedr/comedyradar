import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { deleteAccount } from "@/app/actions/admin-accounts";
import { inputCls } from "@/components/auth/field-classes";
import { card } from "@/components/dashboard/ui";
import { ErrorNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import { DELETE_ERRORS, DELETED_ITEMS, KEPT_ITEMS } from "@/lib/account-forms";
import { getAdminAccount, requireSuperAdmin } from "@/lib/data/admin";
import { UUID } from "@/lib/profile-server";

export const metadata: Metadata = { title: "Delete account" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Content({ params, searchParams }: { params: PageProps<"/admin/accounts/[id]/delete">["params"]; searchParams: PageProps<"/admin/accounts/[id]/delete">["searchParams"] }) {
  await connection();
  const [me, { id }, sp] = await Promise.all([requireSuperAdmin(), params, searchParams]);
  if (!UUID.test(id)) notFound();
  const a = await getAdminAccount(id);
  if (!a) notFound();
  const name = a.name ?? a.email ?? "this person";
  const back = `/admin/accounts/${a.id}`;
  if (a.super_admin || a.id === me.id) {
    return (
      <section className={`${card} flex flex-col gap-3`}>
        <ErrorNote stay>Super admin accounts can&apos;t be deleted from here.</ErrorNote>
        <Link href={back} className="self-start text-sm font-extrabold underline">
          Back to the account
        </Link>
      </section>
    );
  }
  const err = DELETE_ERRORS[one(sp.msg)];
  const pages = a.profiles.map((p) => p.name);
  return (
    <section aria-labelledby="del-h" className={`${card} flex flex-col gap-4 border-2 border-[#d12a1f]`}>
      <h2 id="del-h" className="text-heading font-extrabold text-[#d12a1f]">
        Delete {name}&apos;s account for good?
      </h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="font-extrabold">Deleted forever</h3>
          <ul className="list-disc pl-5 text-sm leading-relaxed">
            {DELETED_ITEMS.map((t) => (
              <li key={t}>{t}</li>
            ))}
            {pages.length > 0 && <li>Their access to {pages.join(", ")}</li>}
          </ul>
        </div>
        <div>
          <h3 className="font-extrabold">Kept, without their name</h3>
          <ul className="list-disc pl-5 text-sm leading-relaxed">
            {KEPT_ITEMS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </div>
      <form action={deleteAccount} className="flex flex-col gap-3">
        <input type="hidden" name="id" value={a.id} />
        <label className="flex min-h-11 items-start gap-3 text-sm font-bold">
          <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#d12a1f]" />
          I understand this can&apos;t be undone.
        </label>
        <div className="flex max-w-md flex-col gap-1">
          <label htmlFor="del-email" className="text-sm font-extrabold">
            Type their email to confirm
          </label>
          <input id="del-email" name="email" type="email" autoComplete="off" required placeholder={a.email ?? ""} className={`${inputCls} min-h-11`} />
        </div>
        {err && <ErrorNote>{err}</ErrorNote>}
        <div className="flex flex-wrap items-center gap-4">
          <SubmitButton className="inline-flex min-h-11 items-center justify-center rounded-button bg-[#d12a1f] px-5 text-[15px] font-extrabold text-white hover:bg-[#b0231a]">
            Delete account forever
          </SubmitButton>
          <Link href={back} className="text-sm font-extrabold underline">
            Cancel
          </Link>
        </div>
      </form>
    </section>
  );
}

/** Admin > Accounts > account > Delete account: confirm, then erase the person for good. */
export default function AdminDeleteAccountPage({ params, searchParams }: PageProps<"/admin/accounts/[id]/delete">) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <Link href="/admin/accounts" className="text-sm font-extrabold underline">
          Back to all accounts
        </Link>
        <h1 className="font-display text-[32px] leading-none md:text-[44px]">DELETE ACCOUNT</h1>
      </div>
      <Suspense fallback={<div className={`${card} h-64 animate-pulse`} />}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
