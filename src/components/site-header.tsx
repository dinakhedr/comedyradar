import Link from "next/link";
import { Suspense } from "react";
import { getCities } from "@/lib/data/home";
import { getViewer } from "@/lib/data/viewer";
import { StaffMark } from "@/components/analytics/staff-mark";
import { HeaderHeart } from "@/components/favourites/header-heart";
import { AccountMenu } from "./account-menu";
import { countriesOf } from "@/lib/countries";
import { CountrySelect } from "./country-select";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { NAV_LINKS } from "./nav-links";

export async function SiteHeader({ transparentLogo = false }: { transparentLogo?: boolean } = {}) {
  const cities = await getCities();
  return (
    <header className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-[18px] py-3.5 md:px-8 md:py-5">
      <Logo transparent={transparentLogo} />
      <nav aria-label="Main" className="hidden flex-wrap gap-5 md:flex lg:gap-7">
        {NAV_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="text-base font-bold hover:text-spotlight-yellow">
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="hidden items-center gap-3 md:flex">
        <Suspense fallback={<div className="h-11 w-32 rounded-button border-2 border-plum-line" />}>
          <CountrySelect countries={countriesOf(cities)} id="header-country" />
        </Suspense>
        {/* Signed out (and while the session is read): Sign in. Signed in: the account menu. */}
        <Suspense fallback={<SignInLink />}>
          <HeaderAccount />
        </Suspense>
      </div>
      <Suspense fallback={<MobileMenu viewer={null} />}>
        <HeaderMobileMenu />
      </Suspense>
    </header>
  );
}

function SignInLink() {
  return (
    <Link
      href="/signin"
      className="inline-flex min-h-11 items-center rounded-button bg-spotlight-yellow px-[18px] text-[15px] font-extrabold text-radar-purple hover:bg-white"
    >
      Sign in
    </Link>
  );
}

/** Reads the session cookie, so the rest of the header can stay prerendered. */
async function HeaderAccount() {
  const viewer = await getViewer();
  if (!viewer) return <SignInLink />;
  return (
    <>
      {viewer.isSuperAdmin && <StaffMark />}
      <HeaderHeart />
      <AccountMenu viewer={viewer} />
    </>
  );
}

/** Phones: the favourites heart (signed in) sits next to the menu button, one tap away. */
async function HeaderMobileMenu() {
  const viewer = await getViewer();
  return (
    <div className="flex items-center gap-2 md:hidden">
      {viewer && <HeaderHeart />}
      <MobileMenu viewer={viewer} />
    </div>
  );
}
