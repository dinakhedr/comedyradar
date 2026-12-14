import { FollowersChart } from "@/components/admin/insights/followers-chart";
import { card } from "@/components/dashboard/ui";
import { ErrorNote } from "@/components/status-note";
import { addDays, chartStart, dayLabel } from "@/lib/insights";
import { daysUntil, followerNumbers, tokenDeadline, type InstagramInsights } from "@/lib/instagram";

const heading = "text-heading font-extrabold";

/** The @comedy_radar followers card on Insights: today's count, the change over the period and a daily chart. */
export function InstagramSection({
  ig,
  connected,
  from,
  to,
  today,
}: {
  ig: InstagramInsights | null;
  connected: boolean;
  from: string;
  to: string;
  today: string;
}) {
  if (!connected && !ig?.days.length) {
    return (
      <section aria-labelledby="instagram" className={`${card} flex flex-col gap-2`}>
        <h2 id="instagram" className={heading}>
          Instagram followers
        </h2>
        <p className="text-sm text-radar-purple/80">
          Not connected yet. Once the Instagram token is added in Vercel as <strong>IG_ACCESS_TOKEN</strong>, the follower count of @comedy_radar is saved twice a day and drawn here.
        </p>
      </section>
    );
  }
  if (!ig) return <p className={card}>Instagram followers could not be loaded. Please reload the page.</p>;

  const all: string[] = [];
  for (let d = chartStart(from); d <= to; d = addDays(d, 1)) all.push(d);
  const { now, gained } = followerNumbers(ig);
  const status = ig.status;
  const deadline = tokenDeadline(status);
  const left = deadline ? daysUntil(deadline, today) : null;
  const firstReal = ig.days.find((d) => !d.estimated)?.day ?? null;
  const name = status?.username ? `@${status.username}` : "@comedy_radar";

  return (
    <section aria-labelledby="instagram" className={`${card} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="instagram" className={heading}>
          Instagram followers
        </h2>
        <div className="flex items-baseline gap-3">
          <span className="font-display text-[34px] leading-none md:text-[40px]">{now === null ? "–" : now.toLocaleString("en")}</span>
          {gained !== null && (
            <strong className={`text-sm ${gained > 0 ? "text-[#157A3F]" : gained < 0 ? "text-[#D12A1F]" : ""}`}>
              {gained > 0 ? `▲ ${gained.toLocaleString("en")}` : gained < 0 ? `▼ ${Math.abs(gained).toLocaleString("en")}` : "No change"} in this period
            </strong>
          )}
        </div>
      </div>
      {status && !status.ok && (
        <ErrorNote stay className="text-sm">
          <span>
            The last check ({dayLabel(status.checked_at.slice(0, 10))}) did not work: {status.message}. If the token ran out, make a new one in Meta and replace IG_ACCESS_TOKEN in Vercel.
          </span>
        </ErrorNote>
      )}
      {ig.days.length ? (
        <FollowersChart all={all} days={ig.days} />
      ) : (
        <p className="text-sm text-radar-purple/80">No counts in this period yet. The first one is saved within a day of connecting.</p>
      )}
      <p className="text-sm text-radar-purple/75">
        {name} followers, saved twice a day, just after midnight and noon Cairo time. Hover a day to see its number.
        {firstReal && ig.days.some((d) => d.estimated) && ` Days before ${dayLabel(firstReal)} are rebuilt from Instagram's daily new followers (it doesn't report unfollows), so they are close but not exact.`}
        {status?.backfill_note && <span className="block">{status.backfill_note}</span>}
        {left !== null && left <= 14 && (
          <strong className={left <= 7 ? " text-[#D12A1F]" : ""}>
            {" "}
            {left < 0 ? "The Instagram token has run out" : `The Instagram token runs out on ${dayLabel(deadline!)}`}: make a new one in Meta and replace IG_ACCESS_TOKEN in Vercel.
          </strong>
        )}
      </p>
    </section>
  );
}
