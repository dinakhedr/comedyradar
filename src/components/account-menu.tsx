"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/app/actions/auth";
import type { Viewer } from "@/lib/data/viewer";
import { AccountAvatar } from "./account-avatar";
import { SubmitButton } from "./submit-button";
import { ChevronDown, DashboardIcon, ShieldIcon, SignOutIcon, UserIcon } from "./icons";

/**
 * Public header, signed in (spec 7: "avatar menu → Dashboard, Sign out"):
 * the account photo (or first letter) opens a card with the photo, name and email,
 * then My account, Dashboard, Admin panel (super admin only) and Sign out, each with an icon.
 */
export function AccountMenu({ viewer }: { viewer: Viewer }) {
  const { name, email, photo, isSuperAdmin, hasDashboard } = viewer;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const close = () => setOpen(false);
  const item =
    "group flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] font-bold hover:bg-lavender focus-visible:bg-lavender";
  const icon = "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender text-radar-purple group-hover:bg-white";
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 items-center gap-1.5 rounded-button pr-1 text-white hover:text-spotlight-yellow"
      >
        <span className={`rounded-full ring-2 ${open ? "ring-spotlight-yellow" : "ring-transparent"}`}>
          <AccountAvatar name={name} photo={photo} />
        </span>
        <span className="sr-only">Your account: {name}</span>
        <ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id="account-menu" role="menu" className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-card bg-white text-radar-purple shadow-lg">
          <Link href="/account" onClick={close} className="flex items-center gap-3 bg-radar-purple px-4 py-4 text-white hover:bg-radar-plum">
            <AccountAvatar name={name} photo={photo} size={48} />
            <span className="flex min-w-0 flex-col">
              <strong className="truncate text-base">{name}</strong>
              {email && email !== name && <span className="truncate text-sm text-lavender-text">{email}</span>}
            </span>
          </Link>
          <div className="flex flex-col gap-0.5 p-2">
            <Link role="menuitem" href="/account" onClick={close} className={item}>
              <span className={icon}>
                <UserIcon size={18} />
              </span>
              My account
            </Link>
            {hasDashboard && (
              <Link role="menuitem" href="/dashboard" onClick={close} className={item}>
                <span className={icon}>
                  <DashboardIcon size={18} />
                </span>
                Dashboard
              </Link>
            )}
            {isSuperAdmin && (
              <Link role="menuitem" href="/admin" onClick={close} className={item}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stage-black text-white">
                  <ShieldIcon size={18} />
                </span>
                Admin panel
              </Link>
            )}
          </div>
          <form action={signOut} className="border-t border-radar-purple/10 p-2">
            <SubmitButton role="menuitem" className={item}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-laugh-pink/10 text-laugh-pink">
                <SignOutIcon size={18} />
              </span>
              Sign out
            </SubmitButton>
          </form>
        </div>
      )}
    </div>
  );
}
