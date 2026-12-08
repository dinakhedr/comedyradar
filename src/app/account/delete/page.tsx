import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteMyAccount } from "@/app/actions/account";
import { inputCls } from "@/components/auth/field-classes";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ErrorNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import { DELETE_ERRORS, DELETED_ITEMS, KEPT_ITEMS } from "@/lib/account-forms";
import { requireAccount } from "@/lib/data/dashboard";

export const metadata: Metadata = {
  title: "Delete my account",
  robots: { index: false, follow: false },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Content({ searchParams }: { searchParams: PageProps<"/account/delete">["searchParams"] }) {
  const [account, sp] = await Promise.all([requireAccount(), searchParams]);
  const err = DELETE_ERRORS[one(sp.msg)];
  if (account.is_super_admin) {
    return (
      <div className="flex flex-col gap-3">
        <ErrorNote stay>The super admin account can&apos;t be deleted here.</ErrorNote>
        <Link href="/account" className="self-start font-extrabold underline">
          Back to My account
        </Link>
      </div>
    );
  }
  return (
    <form action={deleteMyAccount} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h2 className="font-extrabold">Deleted forever</h2>
          <ul className="list-disc pl-5 text-sm leading-relaxed">
            {DELETED_ITEMS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-extrabold">Kept, without your name</h2>
          <ul className="list-disc pl-5 text-sm leading-relaxed">
            {KEPT_ITEMS.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </div>
      <label className="flex min-h-11 items-start gap-3 text-sm font-bold">
        <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#d12a1f]" />
        I understand this can&apos;t be undone.
      </label>
      <div className="flex max-w-md flex-col gap-1">
        <label htmlFor="del-email" className="text-sm font-extrabold">
          Type your email to confirm
        </label>
        <input id="del-email" name="email" type="email" autoComplete="off" required placeholder={account.email} className={`${inputCls} min-h-11`} />
      </div>
      {err && <ErrorNote>{err}</ErrorNote>}
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton className="inline-flex min-h-11 items-center justify-center rounded-button bg-[#d12a1f] px-5 text-[15px] font-extrabold text-white hover:bg-[#b0231a]">
          Delete my account forever
        </SubmitButton>
        <Link href="/account" className="text-sm font-extrabold underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}

/** My account > Delete my account (App Store guideline 5.1.1(v), privacy laws): the person erases their own account. */
export default function DeleteMyAccountPage({ searchParams }: PageProps<"/account/delete">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1000px] px-[18px] pt-2 pb-12 md:px-8 md:pt-6 md:pb-16">
        <section className="flex flex-col gap-4 rounded-[22px] border-4 border-[#d12a1f] bg-white p-5 text-radar-purple md:rounded-[28px] md:p-8">
          <h1 className="font-display text-[32px] leading-none text-[#d12a1f] md:text-[40px]">DELETE MY ACCOUNT</h1>
          <p>This deletes your account and your personal data from Comedy Radar for good.</p>
          <Suspense fallback={<div className="h-64" />}>
            <Content searchParams={searchParams} />
          </Suspense>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
