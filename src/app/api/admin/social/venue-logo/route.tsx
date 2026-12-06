import { ImageResponse } from "next/og";
import { socialAssets, superAdminClient } from "@/lib/social/server";
import { VenueLogoImage } from "@/lib/social/venue-logo-image";
import { autoNameSize, cleanLogoText, parseNameSize, VENUE_CITY_MAX, VENUE_LOGO_SIZE, VENUE_NAME_MAX, venueLogoFileName } from "@/lib/social/venue-logo";

const plain = (body: string, status: number) => new Response(body, { status, headers: { "cache-control": "no-store" } });

/**
 * Venue logo (docs/social-templates.md, template 3), 1080 × 1080 PNG: the
 * straight yellow ticket on pink. Made from what is typed, nothing is read
 * from the database. Super admin only (with 2-step): everyone else gets 403.
 * ?name= venue name, ?city= city, ?size= name size in px (auto when missing),
 * ?download=1 saves it as a file.
 */
export async function GET(request: Request) {
  const supabase = await superAdminClient();
  if (!supabase) return plain("Forbidden", 403);

  const sp = new URL(request.url).searchParams;
  const name = cleanLogoText(sp.get("name"), VENUE_NAME_MAX);
  if (!name) return plain("Type the venue name", 400);
  const city = cleanLogoText(sp.get("city"), VENUE_CITY_MAX);
  const size = parseNameSize(sp.get("size")) ?? autoNameSize(name);
  const download = sp.get("download") === "1";

  const { fonts } = await socialAssets();
  const headers: Record<string, string> = { "cache-control": "private, no-store" };
  if (download) headers["content-disposition"] = `attachment; filename="${venueLogoFileName(name)}"`;

  return new ImageResponse(<VenueLogoImage name={name} city={city} size={size} />, { ...VENUE_LOGO_SIZE, fonts, headers });
}
