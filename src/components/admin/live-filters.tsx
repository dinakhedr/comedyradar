"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * A filter form that applies itself: typing in a text box updates the list
 * after a short pause, and a menu applies as soon as it changes. No Show
 * button needed. The Cities "Done" button still works, since it submits the form.
 */
export function LiveFilters({
  className,
  children,
  label = "Filters",
}: {
  className?: string;
  children: React.ReactNode;
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const apply = () => {
    if (timer.current) clearTimeout(timer.current);
    const f = form.current;
    if (!f) return;
    const u = new URLSearchParams();
    for (const [k, v] of new FormData(f)) {
      const s = typeof v === "string" ? v.trim() : "";
      if (s) u.set(k, s);
    }
    const qs = u.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  return (
    <form
      ref={form}
      role="search"
      aria-label={label}
      aria-busy={pending}
      method="get"
      action={pathname}
      className={`${className ?? ""} transition-opacity ${pending ? "opacity-70" : ""}`}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        // Text boxes wait for a pause in typing (onInput below); menus apply at once.
        if (t instanceof HTMLInputElement && (t.type === "text" || t.type === "search")) return;
        if (t instanceof HTMLInputElement && t.type === "checkbox") return; // Cities ticks wait for Done.
        apply();
      }}
      onInput={(e) => {
        const t = e.target as HTMLElement;
        if (!(t instanceof HTMLInputElement) || (t.type !== "text" && t.type !== "search")) return;
        if (!t.name) return; // e.g. the search box inside the Cities menu
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(apply, 400);
      }}
    >
      {children}
    </form>
  );
}
