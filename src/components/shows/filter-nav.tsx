"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useOptimistic, useTransition } from "react";

/**
 * Faster-feeling filters on All shows (Dina, 2026-12-12: "selecting filters are slow").
 * A picked chip turns on at once, the results dim while the new ones load, and the
 * next page is fetched as soon as a pointer rests on a chip.
 */
type Picked = Record<string, string>;
type Nav = {
  pending: boolean;
  /** Group → the address just picked in it, until the new page is in. */
  picked: Picked;
  go: (href: string, before?: () => void, group?: string) => void;
  prefetch: (href: string) => void;
};

const FilterNavContext = createContext<Nav | null>(null);

export function useFilterNav(): Nav | null {
  return useContext(FilterNavContext);
}

export function FilterNav({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [picked, pick] = useOptimistic<Picked, Picked>({}, (now, change) => ({ ...now, ...change }));
  const go = useCallback(
    (href: string, before?: () => void, group?: string) =>
      start(() => {
        if (group) pick({ [group]: href });
        before?.();
        router.push(href, { scroll: false });
      }),
    [router, pick],
  );
  const prefetch = useCallback((href: string) => router.prefetch(href), [router]);
  return <FilterNavContext.Provider value={{ pending, picked, go, prefetch }}>{children}</FilterNavContext.Provider>;
}

/** The results: dimmed while new ones load. */
export function FilterResults({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const pending = useFilterNav()?.pending ?? false;
  return (
    <div aria-busy={pending || undefined} className={`transition-opacity duration-150 ${pending ? "opacity-50" : ""} ${className}`}>
      {children}
    </div>
  );
}

const plainClick = (e: React.MouseEvent) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);

/** A filter chip: on at once when picked; still a real link (new tab, no script). */
export function FilterChip({
  href,
  on,
  group,
  className,
  onClass,
  offClass,
  children,
}: {
  href: string;
  on: boolean;
  /** Chips in one group are exclusive (one "when", one zone…). */
  group: string;
  className: string;
  onClass: string;
  offClass: string;
  children: React.ReactNode;
}) {
  const nav = useFilterNav();
  const picked = nav?.picked[group];
  const shownOn = picked !== undefined ? picked === href : on;
  return (
    <Link
      href={href}
      scroll={false}
      prefetch={false}
      // Filter combinations are endless: keep crawlers on the bare page (2026-12-16).
      rel="nofollow"
      aria-current={shownOn ? "true" : undefined}
      onPointerEnter={() => nav?.prefetch(href)}
      onFocus={() => nav?.prefetch(href)}
      onClick={(e) => {
        if (!nav || !plainClick(e)) return;
        e.preventDefault();
        if (!shownOn) nav.go(href, undefined, group);
      }}
      className={`${className} ${shownOn ? onClass : offClass}`}
    >
      {children}
    </Link>
  );
}

/** A plain filter link (Clear all, the × on an active-filter tag) that also dims the results. */
export function FilterLink({ href, className, children, ...rest }: { href: string; className: string; children: React.ReactNode } & Omit<
  React.ComponentProps<typeof Link>,
  "href" | "className" | "children"
>) {
  const nav = useFilterNav();
  return (
    <Link
      {...rest}
      href={href}
      scroll={false}
      prefetch={false}
      // Filter combinations are endless: keep crawlers on the bare page (2026-12-16).
      rel="nofollow"
      onPointerEnter={() => nav?.prefetch(href)}
      onClick={(e) => {
        if (!nav || !plainClick(e)) return;
        e.preventDefault();
        nav.go(href);
      }}
      className={className}
    >
      {children}
    </Link>
  );
}
