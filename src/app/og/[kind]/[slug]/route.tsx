import { ImageResponse } from "next/og";
import { getComedian } from "@/lib/data/comedian";
import { getGroup } from "@/lib/data/group";
import { getShow } from "@/lib/data/show";
import { getTour } from "@/lib/data/tour";
import { getVenue } from "@/lib/data/venue";
import { formatShowDate } from "@/lib/dates";
import { SHARE_PAGES, SHARE_SIZE, isSharePage, type ShareKind } from "@/lib/seo";
import { ShareCard } from "@/lib/social/share-card";
import { socialAssets } from "@/lib/social/server";

/**
 * Backup share image (1200 × 630 PNG) for pages with no poster or photo:
 * /og/page/home, /og/venue/[slug], /og/comedian/[slug] and so on.
 * Public, but it only draws names that are already published on the site.
 */
export async function GET(_request: Request, ctx: RouteContext<"/og/[kind]/[slug]">) {
  const { kind, slug } = await ctx.params;
  const text = await shareText(kind as ShareKind, decodeURIComponent(slug).slice(0, 200));
  if (!text) return new Response("Not found", { status: 404, headers: { "cache-control": "public, max-age=300" } });

  const { fonts, shareLogo, arabicFont } = await socialAssets();
  return new ImageResponse(<ShareCard title={text.title} sub={text.sub} logo={shareLogo} />, {
    ...SHARE_SIZE,
    fonts: [...fonts, arabicFont],
    headers: { "cache-control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400" },
  });
}

async function shareText(kind: ShareKind, slug: string): Promise<{ title: string; sub: string } | null> {
  switch (kind) {
    case "page":
      return isSharePage(slug) ? SHARE_PAGES[slug] : null;
    case "show": {
      const s = await getShow(slug);
      if (!s) return null;
      const date = formatShowDate(new Date(s.starts_at)).split(" · ")[0];
      return { title: s.title, sub: `${s.city.name}, ${s.city.country_name} · ${date}` };
    }
    case "tour": {
      const t = await getTour(slug);
      return t ? { title: t.name, sub: `${t.owner.name} on tour · All dates` } : null;
    }
    case "venue": {
      const v = await getVenue(slug);
      if (!v) return null;
      const place = v.area || v.city.name;
      return { title: v.name, sub: `${place}, ${v.city.country_name} · Upcoming comedy shows` };
    }
    case "comedian": {
      const c = await getComedian(slug);
      return c ? { title: c.name, sub: "Shows, tours and podcasts" } : null;
    }
    case "group": {
      const g = await getGroup(slug);
      return g ? { title: g.name, sub: "Comedy group · Shows and tours" } : null;
    }
    default:
      return null;
  }
}
