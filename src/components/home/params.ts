import { parseCountry } from "@/lib/countries";
import { parseHomeWhen, type HomeWhen } from "@/lib/home-filters";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Reads the homepage filters from the address (?when=…&country=…). */
export async function homeFilters(searchParams: SP): Promise<{
  /** "all" (default, no chip picked), a date chip or "past" (Past shows pill). */
  when: HomeWhen;
  /** Two-letter code, or null for Egypt (the default). Shared with the header country menu. */
  country: string | null;
}> {
  const sp = await searchParams;
  return { when: parseHomeWhen(sp.when), country: parseCountry(sp.country) };
}
