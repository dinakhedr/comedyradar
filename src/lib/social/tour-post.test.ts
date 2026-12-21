import { describe, expect, it } from "vitest";
import { fitDisplay, isTourDesign, layoutA, layoutB, layoutC, stackName, TOUR_MAX_DATES, tourPostCaption, tourPostFileName, tourSummary, toTourPost, type RawTourPost } from "./tour-post";

const now = Date.UTC(2027, 0, 1);
const city = (name: string, code: string, country: string) => ({ name, countries: { code, name: country } });
const TAMPA = city("Tampa", "US", "United States");
const AMMAN = city("Amman", "jo", "Jordan");
const show = (id: string, starts_at: string, cities: ReturnType<typeof city>, status = "published") => ({ id, starts_at, status, venues: null, cities });
const raw = (shows: RawTourPost["shows"], more: Partial<RawTourPost> = {}): RawTourPost => ({
  id: "t1",
  slug: "feena-nehke",
  name: " Feena Nehke?  US Tour ",
  comedians: { id: "c1", name: "John Achkar", slug: "john-achkar", photo_url: null, instagram_url: "https://www.instagram.com/johnachkar/" },
  comedy_groups: null,
  shows,
  ...more,
});

describe("toTourPost", () => {
  it("keeps upcoming public dates, soonest first", () => {
    const t = toTourPost(
      raw([
        show("b", "2027-02-11T01:00:00Z", AMMAN),
        show("a", "2027-02-10T01:00:00Z", TAMPA),
        show("old", "2026-12-01T01:00:00Z", TAMPA),
        show("draft", "2027-02-12T01:00:00Z", TAMPA, "draft"),
        show("cancelled", "2027-02-13T01:00:00Z", TAMPA, "cancelled"),
      ]),
      now,
    )!;
    expect(t.name).toBe("Feena Nehke? US Tour");
    expect(t.dates.map((d) => d.id)).toEqual(["a", "b"]);
    expect(t.dates[1]).toMatchObject({ city: "Amman", country: "Jordan", countryCode: "JO" });
    expect(tourSummary(t.dates)).toBe("2 dates · 2 countries");
  });

  it("makes one date of two shows on the same day in the same city", () => {
    const t = toTourPost(raw([show("a", "2027-02-10T17:00:00Z", AMMAN, "sold_out"), show("b", "2027-02-10T20:00:00Z", AMMAN), show("c", "2027-02-10T20:00:00Z", TAMPA, "sold_out")]), now)!;
    expect(t.dates.map((d) => [d.id, d.soldOut])).toEqual([["a", false], ["c", true]]);
  });

  it("uses the venue's city first, and the country when there is no city", () => {
    const t = toTourPost(raw([{ ...show("a", "2027-02-10T17:00:00Z", TAMPA), venues: { cities: AMMAN } }, show("b", "2027-02-11T17:00:00Z", city("", "EG", "Egypt"))]), now)!;
    expect(t.dates.map((d) => [d.city, d.country])).toEqual([["Amman", "Jordan"], ["Egypt", ""]]);
  });

  it("is null with no upcoming dates or no performer, and works for a group", () => {
    expect(toTourPost(raw([]), now)).toBeNull();
    expect(toTourPost(raw(null), now)).toBeNull();
    const one = [show("a", "2027-02-10T17:00:00Z", TAMPA)];
    expect(toTourPost(raw(one, { comedians: null }), now)).toBeNull();
    const act = raw(one).comedians;
    expect(toTourPost(raw(one, { comedians: null, comedy_groups: act }), now)?.performer.kind).toBe("group");
  });
});

describe("layouts", () => {
  it.each(Array.from({ length: TOUR_MAX_DATES }, (_, i) => i + 1))("%i dates fit every design", (n) => {
    const a = layoutA(n);
    expect(a.photoH).toBeGreaterThanOrEqual(300);
    expect(124 + 10 + a.photoH + 24 + a.listH).toBeLessThanOrEqual(1174);
    const b = layoutB(n);
    // A two-line row (city, country) needs 52px, a one-line row the text itself.
    expect(b.row).toBeGreaterThanOrEqual(b.dense ? 52 : b.text + 10);
    expect(b.top + 56 + 18 + b.rows * b.row).toBeLessThanOrEqual(1046);
    const c = layoutC(n);
    const block = c.date + c.city + c.country * 1.1 + 3 + 2 * c.lineGap;
    expect(c.name + 14 + 44 + c.top + c.rows * block + (c.rows - 1) * c.gap + 14).toBeLessThanOrEqual(1066 - 150);
  });

  it("shrinks long lines and stacks long names", () => {
    expect(fitDisplay("Tampa", 44, 16, 300)).toBe(44);
    expect(fitDisplay("6th of October City", 44, 16, 200)).toBeLessThan(25);
    expect(stackName("John Achkar", 118, 420, 400).lines).toEqual([{ text: "John", first: true }, { text: "Achkar", first: false }]);
    expect(stackName("Mohamed Abdel Rahman El Sayed", 118, 420, 400).lines.map((l) => l.text)).toEqual(["Mohamed", "Abdel Rahman", "El Sayed"]);
    expect(stackName("Shaweesh", 118, 420, 400).lines).toHaveLength(1);
  });
});

describe("caption and file name", () => {
  const t = toTourPost(raw([show("a", "2027-02-10T17:00:00Z", TAMPA), show("b", "2027-03-02T17:00:00Z", AMMAN, "sold_out")]), now)!;
  it("lists only the ticked dates", () => {
    expect(tourPostCaption(t, t.dates)).toBe(
      [
        "John Achkar is going on tour 📡",
        "",
        "🎤 Feena Nehke? US Tour",
        "🗓 10 February · Tampa, United States",
        "🗓 2 March · Amman, Jordan (sold out)",
        "",
        "🎟 All dates and ticket links: link in bio",
        "📸 Follow @johnachkar",
        "",
        "#standupcomedy #comedyradar #comedytour #JohnAchkar",
      ].join("\n"),
    );
    expect(tourPostCaption(t, t.dates.slice(1))).not.toContain("Tampa");
  });
  it("names the file after the tour and design", () => {
    expect(tourPostFileName("feena-nehke", "b")).toBe("comedy-radar-tour-feena-nehke-b.png");
    expect(isTourDesign("c")).toBe(true);
    expect(isTourDesign("d")).toBe(false);
  });
});
