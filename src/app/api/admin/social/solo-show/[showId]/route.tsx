import { ImageResponse } from "next/og";
import { SOLO_SIZE, SoloShowImage } from "@/lib/social/solo-show";
import { flagDataUrl, imageDataUrl, socialAssets, superAdminClient } from "@/lib/social/server";
import { posterFrameOf, SOLO_SHOW_SELECT, soloFileName, toSoloShow, type RawSoloShow } from "@/lib/social/solo";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const plain = (body: string, status: number) => new Response(body, { status, headers: { "cache-control": "no-store" } });

/**
 * Solo show Instagram image (docs/social-templates.md, template 2), 1080 × 1350 PNG.
 * Super admin only (with 2-step): everyone else gets 403.
 * ?zoom=, ?posX=, ?posY= move the poster in its frame; ?download=1 saves it as a file and logs it.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/admin/social/solo-show/[showId]">) {
  const supabase = await superAdminClient();
  if (!supabase) return plain("Forbidden", 403);

  const { showId } = await ctx.params;
  if (!UUID.test(showId)) return plain("Show not found", 404);
  const sp = new URL(request.url).searchParams;
  const download = sp.get("download") === "1";
  const frame = posterFrameOf(sp);

  const { data, error } = await supabase.from("shows").select(SOLO_SHOW_SELECT).eq("id", showId).maybeSingle();
  if (error) console.error("social image show", error.message);
  if (!data) return plain("Show not found", 404);
  const show = toSoloShow(data as unknown as RawSoloShow);
  if (!show) return plain("This show does not have exactly one performer", 404);

  const [{ fonts, logo }, poster, flag] = await Promise.all([
    socialAssets(),
    // The show's poster (or its tour's), else the comedian or group photo, else the plum placeholder.
    imageDataUrl(show.poster).then((p) => p ?? imageDataUrl(show.performer.photo_url)),
    flagDataUrl(show.countryCode),
  ]);

  if (download) {
    // Activity log on the comedian or group (best effort: a missing log never blocks the download).
    const { data: logged, error: logError } = await supabase.rpc("admin_log_social_image", {
      p_comedian_id: show.performer.id,
      p_template: "solo_show",
      p_first_name: null,
    });
    if (logError || logged !== "ok") console.error("admin_log_social_image", logError?.message ?? logged);
  }

  const headers: Record<string, string> = { "cache-control": "private, no-store" };
  if (download) headers["content-disposition"] = `attachment; filename="${soloFileName(show.slug, show.startsAt, show.timeZone)}"`;

  return new ImageResponse(
    (
      <SoloShowImage
        name={show.performer.name}
        title={show.title}
        startsAt={show.startsAt}
        timeZone={show.timeZone}
        venue={show.venue}
        area={show.area}
        city={show.city}
        country={show.country}
        poster={poster}
        flag={flag}
        logo={logo}
        frame={frame}
      />
    ),
    { ...SOLO_SIZE, fonts, headers },
  );
}
