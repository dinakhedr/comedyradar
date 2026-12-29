import { describe, expect, it } from "vitest";
import {
  cityTag,
  coverPlacement,
  imageSize,
  posterFrameOf,
  showDateParts,
  sizedFlagSvg,
  fitLineup,
  showPostCaption, showPostHeadings,
  showPostFileName,
  showNameLayout,
  toShowPost,
  type RawShowPost,
  type ShowPost,
} from "./show-post";

const comedian = { id: "c1", name: "Taha Desouky", name_ar: "طه دسوقي", slug: "taha-desouky", photo_url: null, instagram_url: "https://instagram.com/tahadesouky" };
const raw = (over: Partial<RawShowPost> = {}): RawShowPost => ({
  id: "s1",
  slug: "ana-zay-elfol-maly-riyadh",
  title: "Ana Zay Elfol Maly",
  starts_at: "2026-12-03T18:00:00Z",
  status: "published",
  poster_url: null,
  poster_tall_url: null,
  tour_id: null,
  tours: null,
  venues: { name: "Venue name", cities: { name: "Riyadh", countries: { code: "sa", name: "Saudi Arabia" } } },
  cities: { name: "Jeddah", countries: { code: "SA", name: "Saudi Arabia" } },
  show_performers: [{ comedian_id: "c1", group_id: null, link_status: "accepted", comedians: comedian }],
  ...over,
});

describe("toShowPost", () => {
  it("keeps a show with exactly one comedian, place from the venue", () => {
    const s = toShowPost(raw())!;
    expect(s.performer).toMatchObject({ name: "Taha Desouky", kind: "comedian" });
    expect([s.venue, s.city, s.country, s.countryCode]).toEqual(["Venue name", "Riyadh", "Saudi Arabia", "SA"]);
    expect(s.tourName).toBeNull();
  });
  it("keeps a show by one group or comedy club", () => {
    const club = { id: "g1", name: "Cairo Comedy Club", name_ar: null, slug: "cairo-comedy-club", photo_url: "https://x/club.png", instagram_url: null };
    const s = toShowPost(raw({ show_performers: [{ comedian_id: null, group_id: "g1", link_status: "accepted", comedians: null, comedy_groups: club }] }))!;
    expect(s.performer).toEqual({ ...club, kind: "group" });
    // A group link without its row (e.g. not readable) is skipped.
    expect(toShowPost(raw({ show_performers: [{ comedian_id: null, group_id: "g", link_status: "accepted", comedians: null }] }))).toBeNull();
  });
  it("keeps a club with its lineup: club is the main act, comedians in billing order", () => {
    const club = { id: "g9", name: "Cairo Jazz Club", name_ar: null, slug: "cairo-jazz-club", photo_url: null, instagram_url: "https://www.instagram.com/cairojazzclub/" };
    const hamza = { ...comedian, id: "c2", name: "Hamza Bahaa", instagram_url: "https://instagram.com/hamzabahaa" };
    const ghada = { ...comedian, id: "c3", name: "Ghada Salah", instagram_url: null };
    const s = toShowPost(
      raw({
        show_performers: [
          { comedian_id: "c3", group_id: null, link_status: "accepted", billing_order: 3, comedians: ghada },
          { comedian_id: "c2", group_id: null, link_status: "pending", billing_order: 2, comedians: hamza },
          { comedian_id: null, group_id: "g9", link_status: "accepted", billing_order: 1, comedians: null, comedy_groups: club },
          { comedian_id: "c1", group_id: null, link_status: "declined", billing_order: 4, comedians: comedian },
        ],
      }),
    )!;
    expect(s.performer).toMatchObject({ name: "Cairo Jazz Club", kind: "group" });
    expect(s.lineup.map((c) => c.name)).toEqual(["Hamza Bahaa", "Ghada Salah"]);
    const caption = showPostCaption(s);
    expect(caption).toContain("📸 Follow @cairojazzclub\n🎤 Lineup: @hamzabahaa, Ghada Salah\n");
    expect(showPostCaption(s, "save")).toContain("🎤 Lineup: @hamzabahaa, Ghada Salah");
  });
  it("a lineup without a club: the headliner is the main act", () => {
    const two = raw().show_performers!.concat({ comedian_id: "c2", group_id: null, link_status: "accepted", billing_order: 2, comedians: { ...comedian, id: "c2", name: "Ali Quandil" } });
    const s = toShowPost(raw({ show_performers: two }))!;
    expect(s.performer.name).toBe("Taha Desouky");
    expect(s.lineup.map((c) => c.name)).toEqual(["Ali Quandil"]);
    expect(toShowPost(raw({ show_performers: [] }))).toBeNull();
  });
  it("lists special guests right after the main act, then the rest of the lineup", () => {
    const hakeem = { ...comedian, id: "c2", name: "Hakeem Diab", instagram_url: "https://instagram.com/hakeem.diab1" };
    const fatma = { ...comedian, id: "c3", name: "Fatma Maarouf", instagram_url: "https://instagram.com/fatmamarouf" };
    const rows = (guests: string[]) =>
      raw().show_performers!.concat(
        { comedian_id: "c2", group_id: null, link_status: "accepted", billing_order: 2, is_special_guest: guests.includes("c2"), comedians: hakeem },
        { comedian_id: "c3", group_id: null, link_status: "accepted", billing_order: 3, is_special_guest: guests.includes("c3"), comedians: fatma },
      );
    const one = toShowPost(raw({ show_performers: rows(["c2"]) }))!;
    expect(one.lineup.map((c) => c.special_guest)).toEqual([true, false]);
    expect(showPostCaption(one)).toContain("📸 Follow @tahadesouky\n🌟 Special guest: @hakeem.diab1\n🎤 Lineup: @fatmamarouf\n");
    expect(showPostCaption(one, "save")).toContain("📸 Follow @tahadesouky\n🌟 Special guest: @hakeem.diab1\n🎤 Lineup: @fatmamarouf\n");
    // Everyone in the lineup is a special guest: no Lineup line, plural label.
    const both = showPostCaption(toShowPost(raw({ show_performers: rows(["c2", "c3"]) }))!);
    expect(both).not.toContain("Lineup");
    expect(both).toContain("🌟 Special guests: @hakeem.diab1, @fatmamarouf\n");
    // No guests: no Special guest line.
    expect(showPostCaption(toShowPost(raw({ show_performers: rows([]) }))!)).not.toContain("Special guest");
  });
  it("puts the opening act on its own line after the special guests, out of the Lineup line", () => {
    const hakeem = { ...comedian, id: "c2", name: "Hakeem Diab", instagram_url: "https://instagram.com/hakeem.diab1" };
    const fatma = { ...comedian, id: "c3", name: "Fatma Maarouf", instagram_url: "https://instagram.com/fatmamarouf" };
    const ali = { ...comedian, id: "c4", name: "Ali Quandil", instagram_url: "https://instagram.com/aliquandil" };
    const rows = raw().show_performers!.concat(
      { comedian_id: "c2", group_id: null, link_status: "accepted", billing_order: 2, is_special_guest: true, comedians: hakeem },
      { comedian_id: "c3", group_id: null, link_status: "accepted", billing_order: 3, is_opening_act: true, comedians: fatma },
      { comedian_id: "c4", group_id: null, link_status: "accepted", billing_order: 4, comedians: ali },
    );
    const s = toShowPost(raw({ show_performers: rows }))!;
    expect(s.lineup.map((c) => c.opening_act)).toEqual([false, true, false]);
    const expected = "📸 Follow @tahadesouky\n🌟 Special guest: @hakeem.diab1\n🎙️ Opening act: @fatmamarouf\n🎤 Lineup: @aliquandil\n";
    expect(showPostCaption(s)).toContain(expected);
    expect(showPostCaption(s, "save")).toContain(expected);
    expect(showPostCaption(toShowPost(raw({ show_performers: rows.slice(0, 1) }))!)).not.toContain("Opening act");
  });
  it("puts the host on its own line before the special guests, out of the Lineup line", () => {
    const act = (id: string, name: string, order: number, flags = {}) => ({ comedian_id: id, group_id: null, link_status: "accepted", billing_order: order, comedians: { ...comedian, id, name, instagram_url: null }, ...flags });
    const rows = raw().show_performers!.concat(act("c2", "Aya Gamal", 2, { is_special_guest: true }), act("c3", "Hamza Bahaa", 3, { is_host: true }), act("c4", "Karim Wahba", 4));
    const s = toShowPost(raw({ show_performers: rows }))!;
    const expected = "\n📣 Host: Hamza Bahaa\n🌟 Special guest: Aya Gamal\n🎤 Lineup: Karim Wahba\n";
    expect(showPostCaption(s)).toContain(expected);
    expect(showPostCaption(s, "save")).toContain(expected);
    expect(showPostCaption(toShowPost(raw({ show_performers: rows.slice(0, 1) }))!)).not.toContain("Host");
  });
  it("lists everyone in the lineup, with no Follow line, when the show lists all comedians equally", () => {
    const fekry = { ...comedian, id: "c2", name: "Fekry Tarek", instagram_url: "https://instagram.com/fekrytarekfekry" };
    const reem = { ...comedian, id: "c3", name: "Reem Nabil", instagram_url: "https://instagram.com/reem.naabil" };
    const rows = raw().show_performers!.concat(
      { comedian_id: "c2", group_id: null, link_status: "accepted", billing_order: 2, comedians: fekry },
      { comedian_id: "c3", group_id: null, link_status: "accepted", billing_order: 3, comedians: reem },
    );
    const equal = toShowPost(raw({ equal_lineup: true, show_performers: rows }))!;
    for (const t of ["new", "save"] as const) {
      const caption = showPostCaption(equal, t);
      expect(caption).not.toContain("Follow");
      expect(caption).toContain("🎤 Lineup: @tahadesouky, @fekrytarekfekry, @reem.naabil\n");
    }
    // The show name leads the caption instead of the main act, and is not repeated.
    const fresh = showPostCaption(equal, "new");
    expect(fresh.startsWith("Ana Zay Elfol Maly is on the radar 📡\n\n🗓 ")).toBe(true);
    expect(fresh.split("Ana Zay Elfol Maly").length).toBe(2);
    const save = showPostCaption(equal, "save");
    expect(save).toMatch(/^Save the date: Ana Zay Elfol Maly live in .+ 🎤\n\n[A-Z][a-z]+day /);
    // Tick off: as before.
    expect(showPostCaption(toShowPost(raw({ show_performers: rows }))!)).toContain("📸 Follow @tahadesouky\n🎤 Lineup: @fekrytarekfekry, @reem.naabil\n");
    // The image: show title big, lineup small; without the tick, the main act big.
    expect(showPostHeadings(equal)).toEqual({ name: "Ana Zay Elfol Maly", title: "", people: ["Taha Desouky", "Fekry Tarek", "Reem Nabil"] });
    expect(showPostHeadings(toShowPost(raw({ show_performers: rows }))!)).toEqual({ name: "Taha Desouky", title: "Ana Zay Elfol Maly" });
    // A club show: show name, club, comedians (Dina, 2026-12-23).
    const club = { ...comedian, id: "g1", name: "Cairo Comedy Club", instagram_url: null };
    const clubShow = toShowPost(raw({ equal_lineup: true, show_performers: [{ comedian_id: null, group_id: "g1", link_status: "accepted", billing_order: 1, comedians: null, comedy_groups: club }, ...rows.slice(1)] }))!;
    expect(showPostHeadings(clubShow)).toEqual({ name: "Ana Zay Elfol Maly", title: "Cairo Comedy Club", people: ["Fekry Tarek", "Reem Nabil"] });
    // A one-act show ignores the tick.
    expect(showPostCaption(toShowPost(raw({ equal_lineup: true }))!)).toContain("📸 Follow @tahadesouky");
  });
  it("a one-act show has an empty lineup and no Lineup line", () => {
    const s = toShowPost(raw())!;
    expect(s.lineup).toEqual([]);
    expect(showPostCaption(s)).not.toContain("Lineup");
  });
  it("uses the tour name when the title is empty, and the tour poster when the show has none", () => {
    const s = toShowPost(raw({ title: " ", tour_id: "t", tours: { name: "Let's Make It Personal", poster_url: "https://x/tour.jpg", poster_tall_url: null } }))!;
    expect(s.title).toBe("Let's Make It Personal");
    expect(s.tourName).toBe("Let's Make It Personal");
    expect(s.poster).toBe("https://x/tour.jpg");
    expect(toShowPost(raw({ poster_url: "https://x/own.jpg", tour_id: "t", tours: { name: "T", poster_url: "https://x/tour.jpg", poster_tall_url: null } }))!.poster).toBe("https://x/own.jpg");
  });
  it("falls back to the show's city when there is no venue", () => {
    const s = toShowPost(raw({ venues: null }))!;
    expect([s.venue, s.city]).toEqual(["", "Jeddah"]);
  });
});

describe("dates", () => {
  it("formats in Cairo time", () => {
    const d = showDateParts("2026-12-03T18:00:00Z");
    expect([d.weekdayShort, d.day2, d.monthShort, d.time, d.weekdayLong, d.day, d.monthLong]).toEqual(["THU", "03", "DEC", "8:00 PM", "Thursday", 3, "December"]);
  });
  it("crosses midnight in the city's time zone, not UTC", () => {
    expect(showDateParts("2026-12-03T22:30:00Z").ymd).toBe("2026-12-04");
    expect(showDateParts("2026-12-03T22:30:00Z").time).toBe("12:30 AM");
  });
  it("makes the file name", () => {
    expect(showPostFileName("ana-zay-elfol-maly-riyadh", "2026-12-03T18:00:00Z")).toBe("comedy-radar-ana-zay-elfol-maly-riyadh-2026-12-03.png");
    expect(showPostFileName("", "2026-12-03T18:00:00Z")).toBe("comedy-radar-show-2026-12-03.png");
  });
});

describe("showNameLayout", () => {
  it("one line at 64px for a normal name", () => {
    expect(showNameLayout("Taha Desouky")).toMatchObject({ first: "Taha", last: "Desouky", size: 64, twoLines: false });
  });
  it("shrinks before going to two lines", () => {
    const l = showNameLayout("Mohamed Abdelrahman");
    expect(l.twoLines).toBe(false);
    expect(l.size).toBeLessThan(64);
    expect(l.size).toBeGreaterThanOrEqual(44);
  });
  it("two lines when even 44px is too wide", () => {
    expect(showNameLayout("Mohamed Abdel Rahman El Sayed")).toMatchObject({ first: "Mohamed", last: "Abdel Rahman El Sayed", twoLines: true });
  });
  it("balances a very long show name over two lines that fit", () => {
    const l = showNameLayout("The Very Long Friday Night Comedy Special");
    expect(l).toMatchObject({ first: "The Very Long Friday", last: "Night Comedy Special", twoLines: true });
    expect(l.last.length * 0.62 * l.size).toBeLessThanOrEqual(632);
  });
});

describe("captions", () => {
  const show = toShowPost(raw())! as ShowPost;
  it("New show", () => {
    expect(showPostCaption(show, "new")).toBe(
      [
        "Taha Desouky is on the radar 📡",
        "",
        "Ana Zay Elfol Maly",
        "🗓 Thursday 3 December · 8:00 PM",
        "📍 Venue name, Riyadh, Saudi Arabia",
        "",
        "🎟 Show details and ticket link: link in bio",
        "📸 Follow @tahadesouky",
        "",
        "#standupcomedy #comedyradar #riyadhcomedy #TahaDesouky",
      ].join("\n"),
    );
  });
  it("Save the date, with a tour line and no Instagram", () => {
    const s = { ...show, tourName: "Let's Make It Personal", performer: { ...show.performer, instagram_url: null } };
    expect(showPostCaption(s, "save")).toBe(
      [
        "Save the date: Taha live in Riyadh 🎤",
        "",
        "Ana Zay Elfol Maly · Thursday 3 December, 8:00 PM at Venue name.",
        "Part of Let's Make It Personal.",
        "",
        "Tag the friend you're going with 👇",
        "",
        "🎟 Show details and ticket link: link in bio",
        "",
        "#standupcomedy #comedyradar #riyadhcomedy #TahaDesouky",
      ].join("\n"),
    );
  });
  it("a club keeps its whole name in Save the date", () => {
    const s: ShowPost = { ...show, performer: { id: "g1", name: "Cairo Comedy Club", name_ar: null, slug: "cairo-comedy-club", photo_url: null, instagram_url: null, kind: "group" } };
    expect(showPostCaption(s, "save").split("\n")[0]).toBe("Save the date: Cairo Comedy Club live in Riyadh 🎤");
    expect(showPostCaption(s).split("\n")[0]).toBe("Cairo Comedy Club is on the radar 📡");
    expect(showPostCaption(s)).toContain("#CairoComedyClub");
  });
  it("Free Entry: its own line, no ticket link wording (Dina, 2026-12-02)", () => {
    const free = toShowPost(raw({ free_entry: true }))!;
    expect(free.freeEntry).toBe(true);
    expect(free.bookingNeeded).toBe(false);
    expect(showPostCaption(free)).toContain("📍 Venue name, Riyadh, Saudi Arabia\n\n🆓 Free Entry\n🎟 Show details: link in bio\n📸 Follow @tahadesouky");
    expect(showPostCaption(free, "save")).toContain("👇\n\n🆓 Free Entry\n🎟 Show details: link in bio\n");
    expect(showPostCaption(free)).not.toContain("ticket link");
    const booking = toShowPost(raw({ free_entry: true, ticket_url: "https://book.example.com" }))!;
    expect(booking.bookingNeeded).toBe(true);
    expect(showPostCaption(booking)).toContain("\n\n🆓 Free Entry, booking needed: link in bio\n📸 Follow @tahadesouky");
    const paid = toShowPost(raw({ ticket_url: "https://tickets.example.com" }))!;
    expect(paid.freeEntry).toBe(false);
    expect(showPostCaption(paid)).toContain("🎟 Show details and ticket link: link in bio");
  });
  it("booking by phone: the number goes in the caption (Dina, 2026-12-09)", () => {
    const both = toShowPost(raw({ booking_phone: "201012345678" }))!;
    expect(showPostCaption(both)).toContain("\n\n📞 Book on WhatsApp or call: 010 1234 5678\n🎟 Show details: link in bio\n📸 Follow @tahadesouky");
    expect(showPostCaption(both)).not.toContain("ticket link");
    const wa = toShowPost(raw({ booking_phone: "201012345678", booking_calls: false }))!;
    expect(showPostCaption(wa)).toContain("📞 Book on WhatsApp: 010 1234 5678");
    const call = toShowPost(raw({ booking_phone: "971501234567", booking_whatsapp: false }))!;
    expect(showPostCaption(call)).toContain("📞 Call to book: +971501234567");
    const free = toShowPost(raw({ free_entry: true, booking_phone: "201012345678" }))!;
    expect(showPostCaption(free)).toContain("\n\n🆓 Free Entry, booking needed\n📞 Book on WhatsApp or call: 010 1234 5678\n🎟 Show details: link in bio\n");
  });
  it("city tag", () => {
    expect(cityTag("6th of October")).toBe("6thofoctober");
    expect(cityTag("Abu Dhabi")).toBe("abudhabi");
  });
});

describe("poster framing", () => {
  it("reads zoom, posX, posY safely", () => {
    const q = (o: Record<string, string>) => posterFrameOf(new URLSearchParams(o));
    expect(q({})).toEqual({ zoom: 1, x: 50, y: 50 });
    expect(q({ zoom: "9", posX: "-4", posY: "abc" })).toEqual({ zoom: 3, x: 0, y: 50 });
  });
  it("covers the box and moves to the focus point", () => {
    // 1376 × 768 poster in the 924 × 510 box: scale 0.6715 → 924 × 516
    expect(coverPlacement(924, 510, { width: 1376, height: 768 }, { zoom: 1, x: 50, y: 50 })).toEqual({ width: 924, height: 516, left: 0, top: -3 });
    // A tall photo at zoom 2, top-left
    expect(coverPlacement(924, 510, { width: 800, height: 1000 }, { zoom: 2, x: 0, y: 0 })).toMatchObject({ width: 1848, left: 0, top: 0 });
    expect(coverPlacement(924, 510, null, { zoom: 1, x: 50, y: 50 })).toEqual({ width: 924, height: 510, left: 0, top: 0 });
  });
  it("reads image sizes from PNG and JPEG headers", () => {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    expect(imageSize(png)).toEqual({ width: 1, height: 1 });
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0xdc, 0x06, 0x1a, 0x03, 0, 0, 0, 0]);
    expect(imageSize(jpeg)).toEqual({ width: 1562, height: 732 });
    expect(imageSize(Buffer.from("nope"))).toBeNull();
  });
  it("gives flag SVGs a size", () => {
    expect(sizedFlagSvg('<svg xmlns="x" viewBox="0 0 640 480"><path/></svg>')).toBe('<svg xmlns="x" viewBox="0 0 640 480" width="64" height="48"><path/></svg>');
  });
});

describe("show organiser shows and the Big name toggle (Dina, 2026-12-08)", () => {
  const fekr = { id: "g2", name: "Fekr Production", name_ar: null, slug: "fekr-production", photo_url: null, instagram_url: "https://instagram.com/fekrproduction", is_organiser: true };
  const ahmed = { ...comedian, id: "c4", name: "Ahmed Khairy", instagram_url: "https://instagram.com/ahmed.khairy" };
  const show = toShowPost(
    raw({
      title: "Masr Betedhak",
      show_performers: [
        { comedian_id: null, group_id: "g2", link_status: "accepted", billing_order: 1, comedians: null, comedy_groups: fekr },
        { comedian_id: "c4", group_id: null, link_status: "accepted", billing_order: 2, comedians: ahmed },
      ],
    }),
  )!;
  it("starts with the show name big and the comedians small, organiser left out", () => {
    expect(showPostHeadings(show)).toEqual({ name: "Masr Betedhak", title: "", people: ["Ahmed Khairy"] });
    expect(showPostHeadings(show, "act")).toEqual({ name: "Fekr Production", title: "Masr Betedhak" });
  });
  it("credits the organiser on its own line, not in the lineup", () => {
    const caption = showPostCaption(show);
    expect(caption.startsWith("Masr Betedhak is on the radar 📡")).toBe(true);
    expect(caption).toContain("🎬 Organised by @fekrproduction\n🎤 Lineup: @ahmed.khairy\n");
    expect(showPostCaption(show, "new", "act").startsWith("Fekr Production is on the radar 📡")).toBe(true);
  });
  it("lets any show lead with the show name", () => {
    const solo = toShowPost(raw())!;
    expect(showPostHeadings(solo, "show")).toEqual({ name: "Ana Zay Elfol Maly", title: "", people: ["Taha Desouky"] });
    expect(showPostCaption(solo, "new", "show").startsWith("Ana Zay Elfol Maly is on the radar 📡")).toBe(true);
  });
});

describe("Arabic show names and long lineups (Dina, 2026-12-08)", () => {
  const fekr = { id: "g2", name: "Fekr Production", name_ar: null, slug: "fekr-production", photo_url: null, instagram_url: "https://instagram.com/fekrproduction", is_organiser: true };
  const ahmed = { ...comedian, id: "c4", name: "Ahmed Khairy", instagram_url: "https://instagram.com/ahmed.khairy" };
  const show = toShowPost(
    raw({
      title: "مصر بتضحك - المحطة الأولى",
      tour_id: "t1",
      tours: { name: "مصر بتضحك", poster_url: null, poster_tall_url: null },
      show_performers: [
        { comedian_id: null, group_id: "g2", link_status: "accepted", billing_order: 1, comedians: null, comedy_groups: fekr },
        { comedian_id: "c4", group_id: null, link_status: "accepted", billing_order: 2, comedians: ahmed },
      ],
    }),
  )!;
  it("lists every name, never +N more (Dina, 2026-12-28)", () => {
    const six = ["Mariam El-syed", "Kawther Ezzat", "Maha Ahmed", "Denar Ehab", "Sara Mohamed", "Nour Ali"];
    const all = (f: { lines: string[] }) => f.lines.join(" ");
    expect(fitLineup(six, 26, 120)).toMatchObject({ size: 26, lift: 0, shrink: 0 });
    // Less room: smaller text, then the poster moves up, then it gets smaller. All names stay.
    expect(fitLineup(six, 26, 50)).toMatchObject({ lift: 0, shrink: 0 });
    expect(fitLineup(six, 26, 30).lift).toBeGreaterThan(0);
    const many = [...six, ...six, ...six];
    const tight = fitLineup(many, 26, 30);
    expect(tight).toMatchObject({ size: 20, lift: 40 });
    expect(tight.shrink).toBeGreaterThan(0);
    for (const room of [120, 50, 30, 0]) {
      expect(all(fitLineup(six, 26, room))).toBe(six.join(", "));
      expect(all(fitLineup(many, 26, room))).toBe(many.join(", "));
    }
    // A name stays whole on its line.
    expect(fitLineup(six, 26, 120).lines.every((l) => !/(^|, )(El-syed|Ezzat|Ahmed|Ehab)/.test(l))).toBe(true);
    expect(fitLineup([], 26, 120).lines).toEqual([]);
  });
  it("puts an Arabic show name on its own caption line", () => {
    expect(showPostCaption(show, "new").startsWith("📡 New on the radar:\nمصر بتضحك - المحطة الأولى\n")).toBe(true);
    expect(showPostCaption(show, "save").startsWith("🎤 Save the date, live in Riyadh:\nمصر بتضحك - المحطة الأولى\n")).toBe(true);
  });
  it("drops the Part of line when the show name already says the tour", () => {
    expect(showPostCaption(show, "save")).not.toContain("Part of");
    const other = toShowPost(raw({ tour_id: "t1", tours: { name: "Big Tour", poster_url: null, poster_tall_url: null } }))!;
    expect(showPostCaption(other, "save")).toContain("Part of Big Tour.");
  });
});

describe("club shows (Dina, 2026-12-23)", () => {
  const konafa = { id: "g3", name: "Konafa Comedy Night", name_ar: null, slug: "konafa", photo_url: null, instagram_url: "https://instagram.com/konafacomedynight" };
  const melad = { ...comedian, id: "c5", name: "Melad Tharwat", instagram_url: "https://instagram.com/melad.tharwat" };
  const bishoy = { ...comedian, id: "c6", name: "Bishoy Joseph", instagram_url: "https://instagram.com/bishoojoz" };
  const rows = [
    { comedian_id: null, group_id: "g3", link_status: "accepted", billing_order: 1, comedians: null, comedy_groups: konafa },
    { comedian_id: "c5", group_id: null, link_status: "accepted", billing_order: 2, comedians: melad },
    { comedian_id: "c6", group_id: null, link_status: "accepted", billing_order: 3, comedians: bishoy },
  ];
  const show = toShowPost(raw({ title: "آيس سبانخ لاتيه", equal_lineup: true, show_performers: rows }))!;
  it("image: show, club, comedians; or club, show, comedians", () => {
    const people = ["Melad Tharwat", "Bishoy Joseph"];
    expect(showPostHeadings(show)).toEqual({ name: "آيس سبانخ لاتيه", title: "Konafa Comedy Night", people });
    expect(showPostHeadings(show, "act")).toEqual({ name: "Konafa Comedy Night", title: "آيس سبانخ لاتيه", people });
  });
  it("caption: the club is only in the Follow line, whichever name is big", () => {
    for (const t of ["new", "save"] as const) {
      const caption = showPostCaption(show, t);
      expect(caption).toContain("📸 Follow @konafacomedynight\n🎤 Lineup: @melad.tharwat, @bishoojoz\n");
      expect(caption.toLowerCase().split("konafa").length).toBe(2);
      expect(showPostCaption(show, t, "act")).toBe(caption);
    }
    expect(showPostCaption(show).startsWith("📡 New on the radar:\nآيس سبانخ لاتيه\n")).toBe(true);
  });
  it("follows the club by name when it has no Instagram link", () => {
    const s = { ...show, performer: { ...show.performer, instagram_url: null } };
    expect(showPostCaption(s)).toContain("📸 Follow Konafa Comedy Night\n");
  });
  it("a group with no lineup that is not a club is unchanged; a club with no lineup follows the club rules", () => {
    const only = (is_club: boolean) => toShowPost(raw({ show_performers: [{ ...rows[0], comedy_groups: { ...konafa, is_club } }] }))!;
    expect(showPostHeadings(only(false))).toEqual({ name: "Konafa Comedy Night", title: "Ana Zay Elfol Maly" });
    expect(showPostHeadings(only(true))).toEqual({ name: "Ana Zay Elfol Maly", title: "Konafa Comedy Night", people: [] });
  });
});
