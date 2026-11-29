import { describe, expect, it } from "vitest";
import { arabicGlyphs, hasArabic, isRtl, joinArabic, wordsLeftToRight, wrapLines } from "./arabic";

const order = (s: string) => wordsLeftToRight(s).map((w) => w.text);

describe("wordsLeftToRight", () => {
  it("turns an Arabic line around, word by word", () => {
    expect(order("أنا زي الفل.. مالي؟!")).toEqual(["مالي؟!", "الفل..", "زي", "أنا"]);
  });
  it("keeps English words and numbers inside Arabic text in their own order", () => {
    expect(order("عرض Taha Desouky في القاهرة 2026")).toEqual(["2026", "القاهرة", "في", "Taha", "Desouky", "عرض"]);
  });
  it("turns only the Arabic words in an English line", () => {
    expect(order("Metro · مسرح مترو · Beirut")).toEqual(["Metro", "·", "مترو", "مسرح", "·", "Beirut"]);
  });
  it("can be told the direction (second line of an Arabic title starting with a number)", () => {
    expect(order("2026 مع ضيوف")).toEqual(["2026", "ضيوف", "مع"]);
    expect(wordsLeftToRight("2026 مع ضيوف", true).map((w) => w.text)).toEqual(["ضيوف", "مع", "2026"]);
  });
  it("marks which words are Arabic", () => {
    expect(wordsLeftToRight("Show عرض").map((w) => w.rtl)).toEqual([false, true]);
    expect(hasArabic("Ana Zay Elfol Maly")).toBe(false);
    expect(isRtl("2026 عرض")).toBe(false);
    expect(isRtl("«عرض» 2026")).toBe(true);
  });
});

describe("wrapLines", () => {
  it("keeps short text on one line", () => {
    expect(wrapLines("one two", 600, 30, 0.5, 2)).toEqual(["one two"]);
  });
  it("wraps by words and adds … when cut", () => {
    expect(wrapLines("aaaa bbbb cccc dddd eeee", 30 * 0.5 * 9, 30, 0.5, 2)).toEqual(["aaaa bbbb", "cccc ddd…"]);
  });
});

const cps = (a: string[]) => a.map((c) => c.codePointAt(0)!.toString(16));

describe("joinArabic", () => {
  it("joins the letters of a word (initial, medial, final)", () => {
    expect(cps(joinArabic("بيت"))).toEqual(["fe91", "fef4", "fe96"]);
  });
  it("starts again after a letter that only joins to the one before", () => {
    expect(cps(joinArabic("دار"))).toEqual(["62f", "627", "631"]);
  });
  it("makes lam + alef one letter", () => {
    expect(cps(joinArabic("لا"))).toEqual(["fefb"]);
    expect(cps(joinArabic("سلام"))).toEqual(["feb3", "fefc", "645"]);
  });
  it("drops vowel marks", () => {
    expect(joinArabic("بَيت")).toEqual(joinArabic("بيت"));
  });
});

describe("arabicGlyphs", () => {
  it("lists the joined letters left to right", () => {
    expect(cps(arabicGlyphs("بيت"))).toEqual(["fe96", "fef4", "fe91"]);
  });
  it("keeps numbers left to right and turns brackets around", () => {
    expect(arabicGlyphs("(ب12)")).toEqual(["(", "12", "ب", ")"]);
  });
});
