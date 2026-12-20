"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { AccountAvatar } from "@/components/account-avatar";
import { DashboardIcon, FlagIcon, HeartIcon, LockIcon, ShieldIcon, SignOutIcon, UserIcon } from "@/components/icons";
import { SubmitButton } from "@/components/submit-button";

type Icon = (p: { className?: string; size?: number }) => React.ReactNode;

export type AccountNavProps = {
  name: string;
  email: string;
  photo: string | null;
  hasDashboard: boolean;
  isSuperAdmin: boolean;
  /** Claims waiting for review (pink count on My claims). */
  waiting: number;
};

const TABS: { href: string; label: string; short: string; icon: Icon; soon?: boolean; also?: string[] }[] = [
  { href: "/account", label: "My profile", short: "Profile", icon: UserIcon },
  { href: "/account/claims", label: "My claims", short: "Claims", icon: FlagIcon },
  { href: "/account/favourites", label: "Favourites", short: "Favourites", icon: HeartIcon, also: ["/account/following"] },
  { href: "/account/security", label: "Password and security", short: "Security", icon: LockIcon, also: ["/account/delete"] },
];

export function isTabActive(path: string, href: string, also: string[] = []): boolean {
  if (href === "/account") return path === "/account";
  return [href, ...also].some((h) => path === h || path.startsWith(`${h}/`));
}

/**
 * My account menu (Dina, 8 Dec 2026, mockup account-tabs-mockup.png): a white side card on
 * computers (photo, name, email, tabs, Sign out); a row of chips under the title on phones.
 */
export function AccountNav({ name, email, photo, hasDashboard, isSuperAdmin, waiting }: AccountNavProps) {
  const path = usePathname();
  const count = (n: number) =>
    n > 0 ? (
      <span className="ml-auto rounded-full bg-laugh-pink px-2 py-px text-xs font-extrabold text-white md:ml-auto">
        {n}
        <span className="sr-only"> waiting</span>
      </span>
    ) : null;
  const extra = [
    ...(hasDashboard ? [{ href: "/dashboard", label: "Dashboard", icon: DashboardIcon }] : []),
    ...(isSuperAdmin ? [{ href: "/admin", label: "Admin panel", icon: ShieldIcon }] : []),
  ];

  return (
    <>
      {/* Phones: chips */}
      <nav aria-label="My account" className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px] md:hidden">
        {TABS.map((t) => {
          const on = isTabActive(path, t.href, t.also);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 px-4 text-sm font-extrabold ${
                on ? "border-spotlight-yellow bg-spotlight-yellow text-radar-purple" : "border-plum-line text-white"
              }`}
            >
              {t.short}
              {t.href === "/account/claims" && count(waiting)}
            </Link>
          );
        })}
        {extra.map((t) => (
          <Link key={t.href} href={t.href} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 border-plum-line px-4 text-sm font-extrabold text-white">
            {t.label}
          </Link>
        ))}
      </nav>

      {/* Computers: side card */}
      <aside className="hidden flex-col gap-1 rounded-[24px] bg-white p-3 text-radar-purple md:sticky md:top-6 md:flex">
        <div className="mb-1.5 flex items-center gap-2.5 border-b border-radar-purple/10 px-2 pt-2 pb-3.5">
          <AccountAvatar name={name} photo={photo} size={44} />
          <span className="flex min-w-0 flex-col">
            <strong className="truncate text-[15px]">{name}</strong>
            {email && email !== name && <span className="truncate text-[12.5px] text-radar-purple/70">{email}</span>}
          </span>
        </div>
        <nav aria-label="My account" className="flex flex-col gap-1">
          {TABS.map((t) => {
            const on = isTabActive(path, t.href, t.also);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-extrabold ${on ? "bg-spotlight-yellow" : "hover:bg-lavender"}`}
              >
                <t.icon className="shrink-0" />
                {t.label}
                {t.href === "/account/claims" && count(waiting)}
                {t.soon && <span className="ml-auto rounded-full bg-lavender px-2 py-0.5 text-[10.5px] tracking-wider text-radar-plum">SOON</span>}
              </Link>
            );
          })}
          {extra.length > 0 && <span aria-hidden="true" className="my-1 border-t border-radar-purple/10" />}
          {extra.map((t) => (
            <Link key={t.href} href={t.href} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-extrabold hover:bg-lavender">
              <t.icon className="shrink-0" />
              {t.label}
            </Link>
          ))}
        </nav>
        <span aria-hidden="true" className="my-1 border-t border-radar-purple/10" />
        <form action={signOut}>
          <SubmitButton className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-extrabold hover:bg-lavender">
            <SignOutIcon className="shrink-0" />
            Sign out
          </SubmitButton>
        </form>
      </aside>
    </>
  );
}
