import { ImageResponse } from "next/og";
import { flagDataUrl, imageDataUrl, socialAssets, superAdminClient } from "@/lib/social/server";
import { posterFrameOf } from "@/lib/social/show-post";
import { TourPostImage } from "@/lib/social/tour-post-image";
import { DEFAULT_TOUR_FRAME, isTourDesign, TOUR_MAX_DATES, TOUR_POST_SELECT, TOUR_POST_SIZE, tourPostFileName, toTourPost, type RawTourPost } from "@/lib/social/tour-post";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const plain = (body: string, status: number) => new Response(body, { status, headers: { "cache-control": "no-store" } });

/**
 * Tour announcement image (docs/social-templates.md, template 5), 1080 × 1350 PNG.
 * Super admin only (with 2-step): everyone else gets 403.
 * ?design=a|b|c; ?dates= the ids of the picked dates, comma separated (only this tour's
 * upcoming dates count); ?frame=0 leaves out design B's photo frame; ?zoom=, ?posX=, ?posY=
 * move the photo; ?download=1 saves it as a file and logs it.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/admin/social/tour/[tourId]">) {
  const supabase = await superAdminClient();
  if (!supabase) return plain("Forbidden", 403);

  const { tourId } = await ctx.params;
  if (!UUID.test(tourId)) return plain("Tour not found", 404);
  const sp = new URL(request.url).searchParams;
  const download = sp.get("download") === "1";
  const designParam = sp.get("design");
  const design = isTourDesign(designParam) ? designParam : "a";

  const { data, error } = await supabase.from("tours").select(TOUR_POST_SELECT).eq("id", tourId).eq("status", "published").maybeSingle();
  if (error) console.error("social image tour", error.message);
  const tour = data ? toTourPost(data as unknown as RawTourPost, Date.now()) : null;
  if (!tour) return plain("Tour not found", 404);
  const picked = new Set((sp.get("dates") ?? "").split(","));
  const dates = tour.dates.filter((d) => picked.has(d.id));
  if (dates.length === 0) return plain("Pick at least one date", 400);
  if (dates.length > TOUR_MAX_DATES) return plain(`Pick at most ${TOUR_MAX_DATES} dates`, 400);

  const codes = [...new Set(dates.map((d) => d.countryCode).filter(Boolean))];
  const [{ fonts, shareLogo }, photo, ...flagUrls] = await Promise.all([socialAssets(), imageDataUrl(tour.performer.photo_url), ...codes.map(flagDataUrl)]);
  const flags = Object.fromEntries(codes.map((c, i) => [c, flagUrls[i]]));

  if (download) {
    // Activity log on the comedian or group (best effort: a missing log never blocks the download).
    const { data: logged, error: logError } = await supabase.rpc("admin_log_social_image", {
      p_comedian_id: tour.performer.id,
      p_template: `tour_post_${design}`,
      p_first_name: null,
    });
    if (logError || logged !== "ok") console.error("admin_log_social_image", logError?.message ?? logged);
  }

  const headers: Record<string, string> = { "cache-control": "private, no-store" };
  if (download) headers["content-disposition"] = `attachment; filename="${tourPostFileName(tour.slug, design)}"`;

  return new ImageResponse(
    (
      <TourPostImage
        design={design}
        name={tour.performer.name}
        tour={tour.name}
        dates={dates}
        photo={photo}
        flags={flags}
        logo={shareLogo}
        frame={posterFrameOf(sp, DEFAULT_TOUR_FRAME)}
        photoFrame={sp.get("frame") !== "0"}
      />
    ),
    { ...TOUR_POST_SIZE, fonts, headers },
  );
}
