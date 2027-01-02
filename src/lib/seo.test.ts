import { describe, expect, it } from "vitest";
import {
  breadcrumbJsonLd,
  cityCanonicalLinkHeader,
  comediansCanonicalLinkHeader,
  itemListJsonLd,
  nameWithArabic,
  showPageTitle,
  PAST_SHOW_DAYS,
  BLOCKED_AI_BOTS,
  BLOCKED_SEO_TOOL_BOTS,
  ROBOTS_DISALLOW,
  SHARE_PAGES,
  STATIC_SITEMAP,
  backupImage,
  hasArabic,
  isSharePage,
  jsonLdHtml,
  langOf,
  pageOpenGraph,
  pastShowCutoff,
  posterOrBackup,
  sharePath,
  siteJsonLd,
  fitTitle,
  clipText,
  metaDescription,
  TITLE_MAX,
} from "./seo";

describe("share images", () => {
  it("builds the backup image address", () => {
    expect(sharePath("venue", "room-art-space")).toBe("/og/venue/room-art-space");
    expect(sharePath("show", "a b/c")).toBe("/og/show/a%20b%2Fc");
  });

  it("uses the wide poster when there is one, else the backup image", () => {
    expect(posterOrBackup("https://x/p.jpg", "show", "s", "Show")).toEqual({ url: "https://x/p.jpg", width: 1376, height: 768, alt: "Show" });
    expect(posterOrBackup(null, "tour", "t", "Tour")).toEqual({ url: "/og/tour/t", width: 1200, height: 630, alt: "Tour" });
  });

  it("only knows the fixed pages", () => {
    expect(isSharePage("home")).toBe(true);
    expect(isSharePage("venues")).toBe(true);
    expect(isSharePage("admin")).toBe(false);
    expect(isSharePage("toString")).toBe(false);
  });

  it("never says the site is about Egypt only", () => {
    expect(SHARE_PAGES.home.sub).toMatch(/on tour/);
    expect(SHARE_PAGES.shows.sub).toMatch(/on tour/);
  });

  it("repeats the shared Open Graph fields on each page", () => {
    const og = pageOpenGraph("faq", "FAQ", "Answers", "/faq") as Record<string, unknown>;
    expect(og).toMatchObject({ siteName: "Comedy Radar", type: "website", url: "/faq", title: "FAQ" });
    expect(og.images).toEqual([backupImage("page", "faq", SHARE_PAGES.faq.title)]);
  });
});

describe("Arabic titles", () => {
  it("detects Arabic letters", () => {
    expect(hasArabic("انا زي الفل!")).toBe(true);
    expect(hasArabic("Wit Supremacy")).toBe(false);
    expect(hasArabic("Taha: انا")).toBe(true);
    expect(hasArabic(null)).toBe(false);
  });
  it("marks Arabic titles as Arabic only", () => {
    expect(langOf("انا زي الفل")).toBe("ar");
    expect(langOf("HighFive")).toBeUndefined();
  });
});

describe("structured data", () => {
  it("describes Comedy Radar with its Instagram and a search box", () => {
    const [org, site] = siteJsonLd() as unknown as [Record<string, unknown>, Record<string, unknown>];
    expect(org["@type"]).toBe("Organization");
    expect(org.sameAs).toEqual(["https://instagram.com/comedy_radar"]);
    expect(site["@type"]).toBe("WebSite");
    expect(JSON.stringify(site.potentialAction)).toContain("/search?q={search_term_string}");
  });
  it("cannot close the script tag", () => {
    expect(jsonLdHtml({ name: "</script><b>" })).not.toContain("</script>");
  });
});

describe("sitemap and robots", () => {
  it("keeps past shows for 90 days", () => {
    expect(PAST_SHOW_DAYS).toBe(90);
    expect(pastShowCutoff(new Date("2026-11-29T00:00:00Z")).toISOString()).toBe("2026-08-31T00:00:00.000Z");
  });
  it("lists the public pages once each, homepage first", () => {
    const paths = STATIC_SITEMAP.map((p) => p.path);
    expect(paths[0]).toBe("/");
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(expect.arrayContaining(["/shows", "/tours", "/comedians", "/groups", "/venues"]));
  });
  it("hides private areas but leaves noindex pages and share images crawlable", () => {
    expect(ROBOTS_DISALLOW).toEqual(expect.arrayContaining(["/admin", "/dashboard", "/api/"]));
    for (const open of ["/search", "/signin", "/og/"]) expect(ROBOTS_DISALLOW.some((d) => open.startsWith(d))).toBe(false);
  });
  it("keeps crawlers off filtered List and Calendar addresses but not the bare pages", () => {
    // Robots rules match from the start of the address, and * stands for any characters.
    const rule = (d: string) => new RegExp("^" + d.split("*").map((p) => p.replace(/[.?+^$()[\]{}|\\]/g, "\\$&")).join(".*"));
    const blocked = (path: string) => ROBOTS_DISALLOW.some((d) => rule(d).test(path));
    for (const path of ["/shows?in=eg", "/shows/calendar?month=2027-01&day=2027-01-05", "/shows/city/cairo?when=week", "/shows/city/giza?page=2"])
      expect(blocked(path)).toBe(true);
    for (const path of ["/shows", "/shows/calendar", "/shows/city/cairo", "/shows/some-show"]) expect(blocked(path)).toBe(false);
  });
  it("keeps AI training robots out but never Google or ChatGPT search", () => {
    expect(BLOCKED_AI_BOTS).toEqual(expect.arrayContaining(["GPTBot", "meta-externalagent"]));
    for (const ok of ["Googlebot", "OAI-SearchBot", "ChatGPT-User"]) expect(BLOCKED_AI_BOTS).not.toContain(ok);
  });
  it("keeps SEO tool robots out but never search engines (2026-12-24)", () => {
    expect(BLOCKED_SEO_TOOL_BOTS).toContain("SERankingBacklinksBot");
    for (const ok of ["Googlebot", "Bingbot", "DuckDuckBot", "YandexBot", "Applebot"]) expect(BLOCKED_SEO_TOOL_BOTS).not.toContain(ok);
  });
});

describe("search titles (SEO task, 2026-12-18)", () => {
  it("adds the Arabic name only when it differs", () => {
    expect(nameWithArabic("Ali Kandil", "علي قنديل")).toBe("Ali Kandil (علي قنديل)");
    expect(nameWithArabic("Ali Kandil", null)).toBe("Ali Kandil");
    expect(nameWithArabic("Ali Kandil", "  ")).toBe("Ali Kandil");
  });

  it("puts the show's own name before the comedian", () => {
    expect(showPageTitle("Laugh Lab", "Ali Kandil", "Cairo", "Fri 18 Dec")).toBe(
      "Laugh Lab: Ali Kandil live in Cairo, Fri 18 Dec",
    );
    expect(showPageTitle("ali kandil", "Ali Kandil", "Cairo", "Fri 18 Dec")).toBe("Ali Kandil live in Cairo, Fri 18 Dec");
    expect(showPageTitle("Open Mic", null, "Giza", "Sat 19 Dec")).toBe("Open Mic: Giza, Sat 19 Dec");
  });

  it("numbers breadcrumbs and list items from 1 with full addresses", () => {
    const b = breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Shows", path: "/shows" }]);
    expect(b.itemListElement[1]).toMatchObject({ position: 2, name: "Shows" });
    expect(b.itemListElement[1].item).toMatch(/^https:\/\/.+\/shows$/);
    const l = itemListJsonLd("Shows", [{ name: "A", path: "/shows/a" }]);
    expect(l.numberOfItems).toBe(1);
    expect(l.itemListElement[0].url).toMatch(/\/shows\/a$/);
  });
});

describe("cityCanonicalLinkHeader", () => {
  const site = "https://www.comedyradar.net";
  it("names the plain city page for a city page", () => {
    expect(cityCanonicalLinkHeader("/shows/city/frankfurt", site)).toBe(
      '<https://www.comedyradar.net/shows/city/frankfurt>; rel="canonical"',
    );
    expect(cityCanonicalLinkHeader("/shows/city/new-cairo/", site + "/")).toBe(
      '<https://www.comedyradar.net/shows/city/new-cairo>; rel="canonical"',
    );
  });
  it("leaves other paths and odd slugs alone", () => {
    expect(cityCanonicalLinkHeader("/shows", site)).toBeNull();
    expect(cityCanonicalLinkHeader("/shows/city", site)).toBeNull();
    expect(cityCanonicalLinkHeader("/shows/city/berlin/extra", site)).toBeNull();
    expect(cityCanonicalLinkHeader("/shows/city/a>b", site)).toBeNull();
    expect(cityCanonicalLinkHeader("/comedians/frankfurt", site)).toBeNull();
  });
});

describe("title and description lengths (2026-12-24)", () => {
  it("picks the first title option that fits, else the shortest", () => {
    expect(fitTitle("John Achkar (جون أشقر): stand-up shows and tours", "John Achkar (جون أشقر): stand-up comedy")).toBe(
      "John Achkar (جون أشقر): stand-up comedy",
    );
    expect(fitTitle("a".repeat(60), null, false, "b".repeat(50), "c".repeat(55))).toBe("b".repeat(50));
    expect(fitTitle("Short", "Shorter")).toBe("Short");
    expect(fitTitle("x".repeat(TITLE_MAX))).toHaveLength(TITLE_MAX);
  });

  it("cuts long text on a word and marks the cut", () => {
    const long = "The ultimate punchlines you have been waiting for and a good night out in the heart of a comedic night, with sharp observations and well-timed comedy from four comedians.";
    const cut = clipText(long);
    expect(cut.length).toBeLessThanOrEqual(160);
    expect(cut.endsWith("…")).toBe(true);
    expect(long.startsWith(cut.slice(0, -1))).toBe(true);
    expect(long[cut.length - 1]).toBe(" ");
    expect(clipText("  short   text ")).toBe("short text");
  });

  it("uses long own text alone and tops up short text with the standard sentence", () => {
    const standard = "Upcoming stand-up comedy shows, tours and podcasts, with dates, venues and ticket links, all in one place on Comedy Radar.";
    expect(metaDescription(null, standard)).toBe(standard);
    expect(metaDescription("Lebanese comedian", standard)).toBe(clipText(`Lebanese comedian. ${standard}`));
    expect(metaDescription("Lebanese comedian", standard).length).toBeLessThanOrEqual(160);
    expect(metaDescription("Funny guy!", "Short.")).toBe("Funny guy! Short.");
    const bio = "b ".repeat(80).trim();
    expect(metaDescription(bio, standard)).toBe(clipText(bio));
  });
});

describe("comediansCanonicalLinkHeader", () => {
  const site = "https://www.comedyradar.net";
  const h = (path: string, qs = "") => comediansCanonicalLinkHeader(path, new URLSearchParams(qs), site);
  const to = (href: string) => `<https://www.comedyradar.net${href}>; rel="canonical"`;
  it("lets page 2 onward of the plain list name itself", () => {
    expect(h("/comedians", "page=2")).toBe(to("/comedians?page=2"));
    expect(h("/comedians/", "page=14")).toBe(to("/comedians?page=14"));
  });
  it("names /comedians for page 1, filters and odd page values", () => {
    expect(h("/comedians")).toBe(to("/comedians"));
    expect(h("/comedians", "page=1")).toBe(to("/comedians"));
    expect(h("/comedians", "letter=A&page=2")).toBe(to("/comedians"));
    expect(h("/comedians", "sort=az")).toBe(to("/comedians"));
    expect(h("/comedians", "page=02")).toBe(to("/comedians"));
    expect(h("/comedians", "page=abc")).toBe(to("/comedians"));
    expect(h("/comedians", "page=2&page=3")).toBe(to("/comedians"));
    expect(h("/comedians", "page=9999")).toBe(to("/comedians"));
  });
  it("leaves other paths alone", () => {
    expect(h("/comedians/john-achkar", "page=2")).toBeNull();
    expect(h("/groups", "page=2")).toBeNull();
  });
});
