/**
 * Arabic text for the social images. The image renderer (Satori) gets
 * right-to-left text wrong: words come out in the wrong order when Arabic,
 * English and numbers are mixed, and it measures Arabic words before their
 * letters are joined, so the gaps between words are uneven. So here:
 * 1. a line is split into words, put in the order they are seen on screen;
 * 2. each Arabic letter is swapped for its joined form (initial, medial,
 *    final: the font's Arabic presentation forms) and the letters of a word
 *    are listed left to right, each drawn as its own box.
 * Tested in arabic.test.ts.
 */

const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;
const LATIN_OR_DIGIT = /[A-Za-z0-9À-ɏ]/;

/** Short vowel marks and other marks the image cannot place: left out. */
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;

/** True when the text has Arabic letters. */
export const hasArabic = (s: string) => ARABIC.test(s);

export type Word = { text: string; rtl: boolean };

/**
 * The words of one line, left to right as they are seen on screen. A line that
 * starts with an Arabic letter reads right to left (English words and numbers
 * inside it keep their own order); other lines read left to right with any
 * group of Arabic words turned around. `rtl` sets the direction instead (for
 * the second line of a wrapped title, or a line that is always English-shaped).
 */
export function wordsLeftToRight(line: string, rtl?: boolean): Word[] {
  const words = line.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const dir = words.map((w) => (ARABIC.test(w) ? "R" : LATIN_OR_DIGIT.test(w) ? "L" : "N"));
  const firstStrong = rtl === undefined ? (dir.find((d) => d !== "N") ?? "L") : rtl ? "R" : "L";
  // Words with no letters (".." or "·") follow the words on both sides when
  // those agree, else the direction of the whole line.
  const resolved = dir.map((d, i) => {
    if (d !== "N") return d;
    let a = i - 1;
    while (a >= 0 && dir[a] === "N") a--;
    let b = i + 1;
    while (b < dir.length && dir[b] === "N") b++;
    const before = a >= 0 ? dir[a] : firstStrong;
    const after = b < dir.length ? dir[b] : firstStrong;
    return before === after ? before : firstStrong;
  });
  const runs: { d: string; words: Word[] }[] = [];
  words.forEach((w, i) => {
    const word = { text: w, rtl: dir[i] === "R" };
    const last = runs[runs.length - 1];
    if (last && last.d === resolved[i]) last.words.push(word);
    else runs.push({ d: resolved[i], words: [word] });
  });
  const ordered = firstStrong === "R" ? [...runs].reverse() : runs;
  return ordered.flatMap((r) => (r.d === "R" ? [...r.words].reverse() : r.words));
}

/**
 * Splits text into at most `maxLines` lines by an estimated width (characters ×
 * charWidth × font size), in reading order. The last line ends with "…" when
 * the text is cut. Used for Arabic titles, which are laid out word by word.
 */
export function wrapLines(text: string, maxWidth: number, fontSize: number, charWidth: number, maxLines: number): string[] {
  const perLine = Math.max(2, Math.floor(maxWidth / (fontSize * charWidth)));
  const lines: string[] = [];
  let line = "";
  for (const w of text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean)) {
    const next = line ? `${line} ${w}` : w;
    if ([...next].length <= perLine) line = next;
    else {
      if (line) lines.push(line);
      line = w;
      // A single word longer than a line is cut (only happens with very long words).
      while ([...line].length > perLine) {
        lines.push([...line].slice(0, perLine).join(""));
        line = [...line].slice(perLine).join("");
      }
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  const last = [...kept[maxLines - 1]];
  kept[maxLines - 1] = `${last.slice(0, Math.min(last.length, perLine - 1)).join("").trimEnd()}…`;
  return kept;
}

/** True when text reads right to left: its first letter is Arabic. */
export function isRtl(text: string): boolean {
  for (const c of text) {
    if (ARABIC.test(c)) return true;
    if (LATIN_OR_DIGIT.test(c)) return false;
  }
  return false;
}

/**
 * Presentation forms: [isolated, final, initial, medial]. Letters that only join
 * to the letter before them (alef, dal, ra, waw…) have [isolated, final].
 * The isolated form is the plain letter (Lalezar draws that one).
 */
const FORMS: Record<string, number[]> = {
  "\u0622": [0x0622, 0xfe82],
  "\u0623": [0x0623, 0xfe84],
  "\u0624": [0x0624, 0xfe86],
  "\u0625": [0x0625, 0xfe88],
  "\u0626": [0x0626, 0xfe8a, 0xfe8b, 0xfe8c],
  "\u0627": [0x0627, 0xfe8e],
  "\u0628": [0x0628, 0xfe90, 0xfe91, 0xfe92],
  "\u0629": [0x0629, 0xfe94],
  "\u062A": [0x062a, 0xfe96, 0xfe97, 0xfe98],
  "\u062B": [0x062b, 0xfe9a, 0xfe9b, 0xfe9c],
  "\u062C": [0x062c, 0xfe9e, 0xfe9f, 0xfea0],
  "\u062D": [0x062d, 0xfea2, 0xfea3, 0xfea4],
  "\u062E": [0x062e, 0xfea6, 0xfea7, 0xfea8],
  "\u062F": [0x062f, 0xfeaa],
  "\u0630": [0x0630, 0xfeac],
  "\u0631": [0x0631, 0xfeae],
  "\u0632": [0x0632, 0xfeb0],
  "\u0633": [0x0633, 0xfeb2, 0xfeb3, 0xfeb4],
  "\u0634": [0x0634, 0xfeb6, 0xfeb7, 0xfeb8],
  "\u0635": [0x0635, 0xfeba, 0xfebb, 0xfebc],
  "\u0636": [0x0636, 0xfebe, 0xfebf, 0xfec0],
  "\u0637": [0x0637, 0xfec2, 0xfec3, 0xfec4],
  "\u0638": [0x0638, 0xfec6, 0xfec7, 0xfec8],
  "\u0639": [0x0639, 0xfeca, 0xfecb, 0xfecc],
  "\u063A": [0x063a, 0xfece, 0xfecf, 0xfed0],
  "\u0641": [0x0641, 0xfed2, 0xfed3, 0xfed4],
  "\u0642": [0x0642, 0xfed6, 0xfed7, 0xfed8],
  "\u0643": [0x0643, 0xfeda, 0xfedb, 0xfedc],
  "\u0644": [0x0644, 0xfede, 0xfedf, 0xfee0],
  "\u0645": [0x0645, 0xfee2, 0xfee3, 0xfee4],
  "\u0646": [0x0646, 0xfee6, 0xfee7, 0xfee8],
  "\u0647": [0x0647, 0xfeea, 0xfeeb, 0xfeec],
  "\u0648": [0x0648, 0xfeee],
  "\u0649": [0x0649, 0xfef0],
  "\u064A": [0x064a, 0xfef2, 0xfef3, 0xfef4],
};
/** Lam + alef is one letter: [isolated, final]. */
const LAM_ALEF: Record<string, number[]> = {
  "\u0622": [0xfef5, 0xfef6],
  "\u0623": [0xfef7, 0xfef8],
  "\u0625": [0xfef9, 0xfefa],
  "\u0627": [0xfefb, 0xfefc],
};
const TATWEEL = "\u0640";
const joinsBoth = (c: string | undefined) => c === TATWEEL || (c !== undefined && (FORMS[c]?.length ?? 0) === 4);
const joinsBefore = (c: string | undefined) => c === TATWEEL || (c !== undefined && !!FORMS[c]);

/** Swaps each Arabic letter for its joined form, in reading order. */
export function joinArabic(text: string): string[] {
  const s = [...text.replace(MARKS, "")];
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const prevJoins = joinsBoth(s[i - 1]);
    if (c === "\u0644" && LAM_ALEF[s[i + 1]]) {
      out.push(String.fromCodePoint(LAM_ALEF[s[i + 1]][prevJoins ? 1 : 0]));
      i++;
      continue;
    }
    const f = FORMS[c];
    if (!f) {
      out.push(c);
      continue;
    }
    const nextJoins = f.length === 4 && joinsBefore(s[i + 1]);
    const form = prevJoins && nextJoins ? 3 : prevJoins ? 1 : nextJoins ? 2 : 0;
    out.push(String.fromCodePoint(f[Math.min(form, f.length - 1)]));
  }
  return out;
}

const MIRROR: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "«": "»", "»": "«", "<": ">", ">": "<" };

/**
 * The letters of an Arabic word, joined and listed left to right as seen on
 * screen (digits inside the word stay left to right).
 */
export function arabicGlyphs(word: string): string[] {
  const letters = joinArabic(word);
  const out: string[] = [];
  let digits: string[] = [];
  for (const c of letters) {
    if (/[0-9\u0660-\u0669]/.test(c)) digits.push(c);
    else {
      if (digits.length) out.push(digits.join(""));
      digits = [];
      out.push(MIRROR[c] ?? c);
    }
  }
  if (digits.length) out.push(digits.join(""));
  return out.reverse();
}
