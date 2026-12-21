import { ImageResponse } from "next/og";
import { HIGHLIGHT_SIZE, highlightFileName, highlightOf } from "@/lib/social/highlight";
import { HighlightImage } from "@/lib/social/highlight-image";
import { socialAssets, superAdminClient } from "@/lib/social/server";

const plain = (body: string, status: number) => new Response(body, { status, headers: { "cache-control": "no-store" } });

/**
 * Month highlight cover (docs/social-templates.md, template 6), 1080 × 1080 PNG.
 * Super admin only (with 2-step): everyone else gets 403.
 * ?month=1..12, ?year=2027, ?download=1 saves it as a file.
 */
export async function GET(request: Request) {
  const supabase = await superAdminClient();
  if (!supabase) return plain("Forbidden", 403);

  const sp = new URL(request.url).searchParams;
  const pick = highlightOf(sp);
  if (!pick) return plain("Pick a month and a year", 400);

  const { fonts } = await socialAssets();
  const headers: Record<string, string> = { "cache-control": "private, no-store" };
  if (sp.get("download") === "1") headers["content-disposition"] = `attachment; filename="${highlightFileName(pick)}"`;

  return new ImageResponse(<HighlightImage {...pick} />, { ...HIGHLIGHT_SIZE, fonts, headers });
}
