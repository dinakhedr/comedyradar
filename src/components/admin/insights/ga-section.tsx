import Link from "next/link";
import { Bars } from "@/components/admin/insights/bars";
import { card } from "@/components/dashboard/ui";
import { ErrorNote } from "@/components/status-note";
import { formatDuration, pageLabel } from "@/lib/ga";
import { getGaReport } from "@/lib/ga-server";

const heading = "text-heading font-extrabold";

function Small({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-lavender px-4 py-3">
      <span className="text-xs font-bold text-radar-purple/75">{label}</span>
      <span className="text-2xl font-extrabold leading-none">{value}</span>
    </div>
  );
}

/** Google Analytics numbers for the period (read with the service account in ga-server.ts). */
/** "Show admin visits" switch: a link that flips ?ga=all and keeps the period. */
function AdminSwitch({ on, period }: { on: boolean; period: string }) {
  const params = new URLSearchParams();
  if (period !== "30") params.set("period", period);
  if (!on) params.set("ga", "all");
  const qs = params.toString();
  return (
    <Link
      href={`/admin/insights${qs ? `?${qs}` : ""}`}
      scroll={false}
      role="switch"
      aria-checked={on}
      className="flex min-h-11 items-center gap-3 text-sm font-extrabold text-radar-purple"
    >
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-radar-purple" : "bg-radar-purple/20"}`} aria-hidden>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
      Show admin visits
    </Link>
  );
}

export async function GaSection({ from, to, period, includeAdmin }: { from: string; to: string; period: string; includeAdmin: boolean }) {
  const ga = await getGaReport(from, to, includeAdmin);
  return (
    <section aria-labelledby="ga" className={`${card} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="ga" className={heading}>
          Google Analytics
        </h2>
        {ga && <AdminSwitch on={includeAdmin} period={period} />}
      </div>
      {!ga && (
        <p className="text-sm text-radar-purple/80">
          Not connected yet. Add <strong>GA_PROPERTY_ID</strong> and <strong>GA_SERVICE_ACCOUNT_KEY</strong> in Vercel to show Google Analytics here.
        </p>
      )}
      {ga && !ga.ok && <ErrorNote>{ga.message}</ErrorNote>}
      {ga?.ok && (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Small label="Visitors" value={ga.report.users.toLocaleString("en")} />
            <Small label="Visits (sessions)" value={ga.report.sessions.toLocaleString("en")} />
            <Small label="Page views" value={ga.report.views.toLocaleString("en")} />
            <Small label="Average visit time" value={formatDuration(ga.report.avgSeconds)} />
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <h3 className="font-extrabold">Where visits came from</h3>
              <Bars total={ga.report.sessions} empty="No visits in this period." rows={ga.report.channels.map((c) => ({ label: c.key, value: c.value }))} />
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="font-extrabold">Top pages</h3>
              <Bars
                tone="pink"
                total={ga.report.views}
                empty="No page views in this period."
                rows={ga.report.pages.map((p) => ({ label: <span title={p.key}>{pageLabel(p.key)}</span>, value: p.value }))}
              />
            </div>
          </div>
        </>
      )}
      <p className="text-sm text-radar-purple/75">
        Google Analytics only counts visitors who pressed Accept on the cookie banner, so its numbers are lower than the counts above.
        {!includeAdmin && " Admin panel pages are left out."}
      </p>
    </section>
  );
}

export function GaSectionLoading() {
  return <div className={`${card} h-64 animate-pulse`} aria-busy="true" aria-label="Loading Google Analytics" />;
}
