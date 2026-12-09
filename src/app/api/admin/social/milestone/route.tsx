import { ImageResponse } from "next/og";
import { socialAssets, superAdminClient } from "@/lib/social/server";
import { MilestoneImage } from "@/lib/social/milestone-image";
import { cleanMilestoneNumber, isMilestoneType, MILESTONE_SIZE, milestoneFileName } from "@/lib/social/milestone";

const plain = (body: string, status: number) => new Response(body, { status, headers: { "cache-control": "no-store" } });

/**
 * Milestone post (docs/social-templates.md, template 4), 1080 × 1350 PNG.
 * Made from what is typed in the tab (the number starts from the website's
 * count there), nothing is read from the database here. Super admin only
 * (with 2-step): everyone else gets 403.
 * ?type=comedians|groups|shows|venues, ?n= the number (e.g. 100+),
 * ?cities= venues only, ?download=1 saves it as a file.
 */
export async function GET(request: Request) {
  const supabase = await superAdminClient();
  if (!supabase) return plain("Forbidden", 403);

  const sp = new URL(request.url).searchParams;
  const type = sp.get("type");
  if (!isMilestoneType(type)) return plain("Pick a type", 400);
  const n = cleanMilestoneNumber(sp.get("n"));
  if (!n) return plain("Type the number", 400);
  const cities = type === "venues" ? cleanMilestoneNumber(sp.get("cities")) : "";
  const download = sp.get("download") === "1";

  const { fonts, logo } = await socialAssets();
  const headers: Record<string, string> = { "cache-control": "private, no-store" };
  if (download) headers["content-disposition"] = `attachment; filename="${milestoneFileName(type, n)}"`;

  return new ImageResponse(<MilestoneImage type={type} number={n} cities={cities} logo={logo} />, { ...MILESTONE_SIZE, fonts, headers });
}
