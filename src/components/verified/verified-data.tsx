import { getVerifiedPages } from "@/lib/data/verified";
import { VerifiedProvider } from "./verified-context";

/** Loads the verified pages once (cached) and shares them with every seal on the page. */
export async function VerifiedData({ children }: { children: React.ReactNode }) {
  const pages = await getVerifiedPages();
  return <VerifiedProvider pages={pages}>{children}</VerifiedProvider>;
}
