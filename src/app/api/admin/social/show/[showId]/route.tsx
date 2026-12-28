import { ImageResponse } from "next/og";
import { SHOW_POST_SIZE, ShowPostImage } from "@/lib/social/show-post-image";
import { flagDataUrl, imageDataUrl, socialAssets, superAdminClient } from "@/lib/social/server";
import { defaultLead, posterFrameOf, SHOW_POST_SELECT, showPostFileName, showPostHeadings, toShowPost, type RawShowPost } from "@/lib/social/show-post";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const plain = (body: string, status: number) => new Response(body, { status, headers: { "cache-control": "no-store" } });

/**
 * Show Instagram image (docs/social-templates.md, template 2), 1080 × 1350 PNG.
 * Super admin only (with 2-step): everyone else gets 403.
 * ?zoom=, ?posX=, ?posY= move the poster in its frame; ?lead=show|act picks the big name;
 * ?download=1 saves it as a file and logs it.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/admin/social/show/[showId]">) {
  const supabase = await superAdminClient();
  if (!supabase) return plain("Forbidden", 403);

  const { showId } = await ctx.params;
  if (!UUID.test(showId)) return plain("Show not found", 404);
  const sp = new URL(request.url).searchParams;
  const download = sp.get("download") === "1";
  const frame = posterFrameOf(sp);

  const { data, error } = await supabase.from("shows").select(SHOW_POST_SELECT).eq("id", showId).maybeSingle();
  if (error) console.error("social image show", error.message);
  if (!data) return plain("Show not found", 404);
  const show = toShowPost(data as unknown as RawShowPost);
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
      p_template: "show_post",
      p_first_name: null,
    });
    if (logError || logged !== "ok") console.error("admin_log_social_image", logError?.message ?? logged);
  }

  const headers: Record<string, string> = { "cache-control": "private, no-store" };
  if (download) headers["content-disposition"] = `attachment; filename="${showPostFileName(show.slug, show.startsAt, show.timeZone)}"`;

  const leadParam = sp.get("lead");
  const headings = showPostHeadings(show, leadParam === "show" || leadParam === "act" ? leadParam : defaultLead(show));
  return new ImageResponse(
    (
      <ShowPostImage
        name={headings.name}
        title={headings.title}
        people={headings.people}
        clubLine={!!headings.people && !!headings.title && headings.name === show.title}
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
        freeEntry={show.freeEntry}
      />
    ),
    { ...SHOW_POST_SIZE, fonts, headers },
  );
}
