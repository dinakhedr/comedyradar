import { headers } from "next/headers";
import { CoverImage } from "@/components/placeholder-image";
import { CopyLink } from "@/components/profiles/claim-form";
import { StatusPill } from "@/components/status";
import { GROUP_TAG } from "@/lib/group-kind";
import type { MyClaim } from "@/lib/data/profiles";
import { PROOF_METHODS } from "@/lib/profile-forms";

const CLAIM_STATUS: Record<MyClaim["status"], { label: string }> = {
  pending: { label: "Waiting for review" },
  approved: { label: "Approved" },
  rejected: { label: "Not approved" },
  expired: { label: "Expired" },
};

export async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** One claim with its status, proof, any note from Comedy Radar and the confirm link. Used in the Dashboard and My account. */
export function ClaimItem({ c, origin }: { c: MyClaim; origin: string }) {
  const status = CLAIM_STATUS[c.status];
  const method = PROOF_METHODS.find((m) => m.value === c.proof_method)?.label ?? c.proof_method;
  const waitingLink = c.status === "pending" && c.proof_method === "comedian_confirms" && c.confirm_token;
  return (
    <li className="flex gap-3 rounded-card border border-radar-purple/10 p-3">
      <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
        <CoverImage src={c.photo_url} alt="" iconSize={22} className="h-full w-full" tone="deep" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-extrabold">{c.profile_name}</span>
        <span className="text-xs font-extrabold tracking-wider text-radar-purple/70 uppercase">
          {c.group_kind ? GROUP_TAG[c.group_kind] : c.kind === "venue" ? "Venue" : "Comedian"}
        </span>
        <StatusPill status={c.status} label={status.label} />
      </div>
      <p className="text-sm text-radar-purple/80">
        Proof: {method}
        {c.proof_method === "official_dm" && c.proof_value ? ` from @${c.proof_value}` : ""}
        {c.proof_method === "comedian_confirms" && c.status === "pending" ? (c.confirmed ? " · confirmed" : " · not confirmed yet") : ""}
        {" · "}
        sent {new Date(c.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" })}
      </p>
      {c.decision_reason &&
        (c.status === "pending" ? (
          <p className="rounded-button border-2 border-laugh-pink px-3 py-2 text-sm font-bold">Comedy Radar needs more proof: {c.decision_reason}</p>
        ) : (
          <p className="text-sm">{c.decision_reason}</p>
        ))}
      {waitingLink && !c.confirmed && <CopyLink url={`${origin}/claim/confirm/${c.confirm_token}`} label="Private confirmation link to send" />}
      </div>
    </li>
  );
}

