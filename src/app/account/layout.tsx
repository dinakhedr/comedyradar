import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountNav } from "@/components/account/account-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { requireAccount } from "@/lib/data/dashboard";
import { getMyClaims } from "@/lib/data/profiles";
import { getViewer } from "@/lib/data/viewer";
import { firstName } from "@/lib/dashboard";

export const metadata: Metadata = {
  title: { default: "My account", template: "%s | My account | Comedy Radar" },
  robots: { index: false, follow: false },
};

async function Greeting() {
  const account = await requireAccount();
  return (
    <h1 className="font-display text-[40px] leading-none tracking-[1.5px] md:text-[56px]">
      HI, <span className="text-spotlight-yellow">{firstName(account.display_name || account.email).toUpperCase()}</span>
    </h1>
  );
}

async function Nav() {
  const [viewer, claims] = await Promise.all([getViewer(), getMyClaims()]);
  if (!viewer) return null;
  return (
    <AccountNav
      name={viewer.name}
      email={viewer.email}
      photo={viewer.photo}
      hasDashboard={viewer.hasDashboard}
      isSuperAdmin={viewer.isSuperAdmin}
      waiting={claims.filter((c) => c.status === "pending").length}
    />
  );
}

/**
 * My account (Dina, 8 Dec 2026): side menu with tabs on computers, chips on phones.
 * Everything a member needs (profile, claims, following, security) stays here, never in the Dashboard.
 */
export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1280px] px-[18px] pt-2 pb-12 md:px-8 md:pt-6 md:pb-16">
        <div className="mb-5 flex flex-col gap-1.5 md:mb-6">
          <Suspense fallback={<div className="h-10 md:h-14" />}>
            <Greeting />
          </Suspense>
          <p className="text-base text-lavender-text md:text-lg">This is your Comedy Radar account.</p>
        </div>
        <div className="flex flex-col gap-5 md:grid md:grid-cols-[250px_minmax(0,1fr)] md:items-start md:gap-6">
          <Suspense fallback={<div className="h-11 md:h-80 md:rounded-[24px] md:bg-white/10" />}>
            <Nav />
          </Suspense>
          <div className="min-w-0">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
