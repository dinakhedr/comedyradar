"use client";

import { createContext, useContext, useMemo } from "react";
import type { VerifiedPages } from "@/lib/data/verified";

export type VerifiedKind = "comedian" | "group" | "venue";
type Lookup = { keys: Set<string>; names: Set<string> };
const Ctx = createContext<Lookup>({ keys: new Set(), names: new Set() });

export function VerifiedProvider({ pages, children }: { pages: VerifiedPages; children: React.ReactNode }) {
  const value = useMemo(() => ({ keys: new Set(pages.keys), names: new Set(pages.names) }), [pages]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Is this page verified? By kind and slug when known, else by its name (show lineups). */
export function useIsVerified(page: { kind?: VerifiedKind | null; slug?: string | null; name?: string | null }): boolean {
  const { keys, names } = useContext(Ctx);
  if (page.kind && page.slug) return keys.has(`${page.kind}:${page.slug}`);
  return !!page.name && names.has(page.name);
}
