import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/actions/auth";
import { NameForm } from "@/components/account/name-form";
import { PhotoForm } from "@/components/account/photo-form";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SuccessNote } from "@/components/status-note";
import { SubmitButton } from "@/components/submit-button";
import { getMyProfiles, requireAccount } from "@/lib/data/dashboard";
import { firstName } from "@/lib/dashboard";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};

const card = "flex flex-col gap-4 rounded-[22px] bg-white p-5 text-radar-purple md:rounded-[28px] md:p-8";
const h2 = "text-heading font-extrabold";
const outlineBtn =
  "inline-flex min-h-11 items-center justify-center rounded-button border-2 border-radar-purple px-4 text-[15px] font-extrabold text-radar-purple hover:bg-lavender";
const yellowBtn =
  "inline-flex min-h-11 items-center justify-center rounded-button bg-spotlight-yellow px-4 text-[15px] font-extrabold text-radar-purple hover:bg-spotlight-yellow/80";

async function AccountContent({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const sp = await searchParams;
  const [account, profiles] = await Promise.all([requireAccount(), getMyProfiles()]);
  const name = account.display_name ?? "";
  const hasPages = profiles.length > 0 || account.is_super_admin;

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      {sp.welcome === "1" && <SuccessNote>Your email is confirmed. Welcome to Comedy Radar!</SuccessNote>}
      {sp.password === "updated" && <SuccessNote>Your new password is saved.</SuccessNote>}
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-[40px] leading-none tracking-[1.5px] md:text-[56px]">
          HI, <span className="text-spotlight-yellow">{firstName(name || account.email).toUpperCase()}</span>
        </h1>
        <p className="text-base text-lavender-text md:text-lg">This is your Comedy Radar account.</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 md:gap-6">
        <section aria-labelledby="details" className={card}>
          <h2 id="details" className={h2}>
            Your details
          </h2>
          <PhotoForm photo={account.avatar_url} />
          <div className="border-t border-radar-purple/10 pt-4">
            <NameForm name={name} />
          </div>
          <div className="flex flex-col gap-1 border-t border-radar-purple/10 pt-4">
            <span className="text-[15px] font-extrabold">Email</span>
            <span className="break-all">{account.email}</span>
          </div>
          <div className="flex flex-col gap-1 border-t border-radar-purple/10 pt-4">
            <span className="text-[15px] font-extrabold">Password</span>
            <Link href="/forgot-password" className="font-extrabold underline">
              Change my password
            </Link>
          </div>
        </section>

        <div className="flex flex-col gap-5 md:gap-6">
          <section aria-labelledby="following" className={card}>
            <h2 id="following" className={`${h2} flex items-center gap-2`}>
              Following
              <span className="rounded-full bg-laugh-pink px-2 py-px text-[11px] font-extrabold text-white">SOON</span>
            </h2>
            <p>
              Soon you can follow comedians, groups and venues, and hear first when they announce a show. Until then,
              see what&apos;s on.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/shows" className={yellowBtn}>
                See all shows
              </Link>
              <Link href="/comedians" className={outlineBtn}>
                Browse comedians
              </Link>
            </div>
          </section>

          <section aria-labelledby="pages" className={card}>
            <h2 id="pages" className={h2}>
              {hasPages ? "Your pages" : "Comedian, group or organiser?"}
            </h2>
            {hasPages ? (
              <p>Your pages, shows and tours are in your dashboard.</p>
            ) : (
              <p>Add your page, or claim the one we already made for you, and list your shows for free.</p>
            )}
            <div className="flex flex-wrap gap-2.5">
              {hasPages ? (
                <Link href="/dashboard" className={yellowBtn}>
                  Open my dashboard
                </Link>
              ) : (
                <Link href="/dashboard/profiles/new" className={yellowBtn}>
                  Create or claim my page
                </Link>
              )}
              {account.is_super_admin && (
                <Link href="/admin" className={outlineBtn}>
                  Admin panel
                </Link>
              )}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <form action={signOut}>
            <SubmitButton className="inline-flex min-h-11 items-center justify-center rounded-button border-2 border-plum-line px-4 text-[15px] font-extrabold text-white hover:border-white">
              Sign out
            </SubmitButton>
          </form>
          {!account.is_super_admin && (
            <Link href="/account/delete" className="text-sm font-extrabold text-lavender-text underline hover:text-white">
              Delete my account
            </Link>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A member's own account (roles plan part 1): name, email, password, and following (soon). */
export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1280px] px-[18px] pt-2 pb-12 md:px-8 md:pt-6 md:pb-16">
        <Suspense fallback={<div className="h-96" />}>
          <AccountContent searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
