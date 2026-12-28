/**
 * Show Instagram template (1080 × 1350), drawn with next/og.
 * Every value here comes from docs/social-templates.md (template 2): change both together.
 * Satori only understands flexbox and inline styles, so there are no classes.
 */
import { SiteFooter } from "./site-tag";
import { arabicGlyphs, hasArabic, isRtl, wordsLeftToRight, wrapLines } from "./arabic";
import { coverPlacement, DEFAULT_POSTER_FRAME, fitLineup, INFO_WIDTH, NAMES_LINE, showDateParts, showNameLayout, type PosterFrame } from "./show-post";

export const SHOW_POST_SIZE = { width: 1080, height: 1350 } as const;

const PURPLE = "#2B0B4F";
const YELLOW = "#FFD60A";
const PINK = "#FF4D8D";
const PLUM = "#4A1470";
const LAVENDER = "#F1EAFB";

/** Height of the lower section: 1350 − padding 40 + 128 − logo 212 − gap 24 − poster 522 − gap 30. */
const LOWER_H = 394;
/** With a lineup: space kept over the text so a full column never touches the country badge. */
const BADGE_CLEAR = 16;
/** Width of the venue name and the "Area, City" line: info column − pin 46 − gap 16. */
const VENUE_WIDTH = INFO_WIDTH - 46 - 16;

/** Venue name in Luckiest Guy: 40px, shrinking to 30px to fit one line (then "…"). */
function venueNameSize(text: string): number {
  const chars = [...text].length || 1;
  return Math.max(30, Math.min(40, Math.floor(VENUE_WIDTH / (chars * 0.62))));
}

/** Country badge height: border 3 + padding 14 + flag 43 + padding 14 + border 3. */
const BADGE_H = 77;

export type ShowPostInput = {
  name: string;
  title: string;
  /** All the comedians, in the smallest text: under the club or show name, or right under the big name when `title` is empty. */
  people?: string[];
  /** Club show with the show name big: `title` is the club, drawn in yellow. */
  clubLine?: boolean;
  startsAt: string;
  timeZone?: string;
  venue: string;
  /** The venue's area inside its city (e.g. Sheikh Zayed); optional. */
  area?: string;
  city: string;
  country: string;
  /** Poster (or the comedian photo) as a data URL with its size, or null for the plum placeholder. */
  poster: { src: string; size: { width: number; height: number } | null } | null;
  /** The country flag SVG as a data URL, or null. */
  flag: string | null;
  /** The dark horizontal logo SVG as a data URL. */
  logo: string;
  frame?: PosterFrame;
  /** Free Entry: a pink line under the venue (Dina, 2026-12-02, option C). */
  freeEntry?: boolean;
};

/** The radar behind everything: centre (900, 230), R 520, 0° = up, clockwise. */
function Radar() {
  const halo = (cx: number, cy: number, r: number, fill: string) => (
    <>
      <circle cx={cx} cy={cy} r={r * 2.4} fill={fill} opacity="0.22" />
      <circle cx={cx} cy={cy} r={r} fill={fill} />
    </>
  );
  return (
    <svg width="1080" height="1350" viewBox="0 0 1080 1350" style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <radialGradient id="glow" cx="900" cy="230" r="520" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={PLUM} stopOpacity="0.95" />
          <stop offset="0.7" stopColor="#3A1060" stopOpacity="0.35" />
          <stop offset="1" stopColor={PURPLE} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sweep" x1="900" y1="-82" x2="753.5" y2="-45.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={YELLOW} stopOpacity="0.42" />
          <stop offset="1" stopColor={YELLOW} stopOpacity="0" />
        </linearGradient>
      </defs>
      <circle cx="900" cy="230" r="520" fill="url(#glow)" />
      <path d="M 900 230 L 655.9 -229.1 A 520 520 0 0 1 900 -290 Z" fill="url(#sweep)" />
      <line x1="900" y1="230" x2="900" y2="-290" stroke={YELLOW} strokeWidth="3" opacity="0.55" />
      <line x1="224" y1="230" x2="1576" y2="230" stroke={LAVENDER} strokeWidth="2" opacity="0.14" />
      <line x1="900" y1="-446" x2="900" y2="906" stroke={LAVENDER} strokeWidth="2" opacity="0.14" />
      <circle cx="900" cy="230" r="83.2" fill="none" stroke={YELLOW} strokeWidth="3" opacity="0.3" />
      <circle cx="900" cy="230" r="208" fill="none" stroke={LAVENDER} strokeWidth="2" strokeDasharray="6 10" opacity="0.18" />
      <circle cx="900" cy="230" r="322.4" fill="none" stroke={YELLOW} strokeWidth="3" opacity="0.26" />
      <circle cx="900" cy="230" r="426.4" fill="none" stroke={LAVENDER} strokeWidth="2" strokeDasharray="6 10" opacity="0.14" />
      <circle cx="900" cy="230" r="520" fill="none" stroke={YELLOW} strokeWidth="3" opacity="0.22" />
      <circle cx="900" cy="230" r="22" fill={YELLOW} opacity="0.22" />
      <circle cx="900" cy="230" r="10" fill={YELLOW} />
      {halo(692.8, -17, 11, PINK)}
      {halo(1269.3, 443.2, 9, YELLOW)}
      {halo(780.7, 400.4, 8, PINK)}
      {halo(411.4, 407.9, 8, YELLOW)}
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke={YELLOW} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

/** Pink ticket beside FREE ENTRY, the same size as the venue pin. */
function TicketIcon() {
  return (
    <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke={PINK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
      <path d="M10 9v6" strokeDasharray="1.5 2" />
    </svg>
  );
}

/** Arabic letters fall through to Lalezar (site rule); everything else uses the first font. */
const fontFor = (family: string) => `${family}, Lalezar`;

/**
 * One line of text. With Arabic letters it is drawn word by word in screen
 * order (see arabic.ts): Arabic words in Lalezar, other words in `family`.
 */
export function Line({ text, family, weight, size, maxWidth, rtl }: { text: string; family: string; weight?: number; size: number; maxWidth: number; rtl?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "row", flexWrap: "nowrap", gap: Math.round(size * 0.22), maxWidth, overflow: "hidden" }}>
      {wordsLeftToRight(text, rtl).map((w, i) =>
        w.rtl ? (
          // Each joined letter is its own box, so the renderer cannot turn them around or mis-measure them.
          <div key={i} style={{ display: "flex", flexShrink: 0, fontFamily: "Lalezar", fontWeight: 400 }}>
            {arabicGlyphs(w.text).map((g, j) => (
              <div key={j} style={{ display: "flex" }}>
                {g}
              </div>
            ))}
          </div>
        ) : (
          <div key={i} style={{ display: "flex", flexShrink: 0, whiteSpace: "nowrap", fontFamily: family, fontWeight: weight ?? 400 }}>
            {w.text}
          </div>
        ),
      )}
    </div>
  );
}

/** Lalezar is narrower per letter than Luckiest Guy: about 0.42 × the font size. */
const ARABIC_NAME_CHAR = 0.42;

function arabicNameLines(name: string): { lines: string[]; size: number } {
  const fits = (t: string, size: number) => [...t].length * ARABIC_NAME_CHAR * size <= INFO_WIDTH;
  // 1. One line, 64px down to 52px.
  for (let size = 64; size >= 52; size -= 2) if (fits(name, size)) return { lines: [name], size };
  // 2. Two lines at the dash ("مصر بتضحك" / "المحطة الأولى"), when the name has one.
  const parts = name.split(/\s+[-–—|]\s+/);
  if (parts.length === 2) for (let size = 64; size >= 44; size -= 2) if (parts.every((p) => fits(p, size))) return { lines: parts, size };
  // 3. Otherwise wrapped word by word into at most two lines.
  for (let size = 64; size >= 44; size -= 2) {
    const lines = wrapLines(name, INFO_WIDTH, size, ARABIC_NAME_CHAR, 99);
    if (lines.length <= 2) return { lines, size };
  }
  return { lines: wrapLines(name, INFO_WIDTH, 44, ARABIC_NAME_CHAR, 2), size: 44 };
}

/** Club name under the show name: Luckiest Guy 40px, shrinking to 26px to fit one line (then "…"). */
function clubNameSize(text: string): number {
  return Math.max(26, Math.min(40, Math.floor(INFO_WIDTH / ([...text].length * 0.62 || 1))));
}

export function ShowPostImage({ name, title, people, clubLine = false, startsAt, timeZone, venue, area = "", city, country, poster, flag, logo, frame = DEFAULT_POSTER_FRAME, freeEntry = false }: ShowPostInput) {
  const d = showDateParts(startsAt, timeZone);
  const n = showNameLayout(name);
  // An Arabic big name (a show name, Dina 2026-12-08) is kept whole in reading order, never split
  // into "first / last": the largest size from 64px down to 44px where it fits in at most 2 lines.
  const arabicName = hasArabic(name) ? arabicNameLines(name) : null;
  // Venue row: the venue name big beside the pin, then "Area, City" small under it.
  // With no venue, the city goes big and the country small.
  const big = venue || city || country;
  const small = venue ? [area, city].filter(Boolean).join(", ") : city ? country : "";
  const bigSize = venueNameSize(big);
  // Club show with the club big: the show title is a clear second line, bigger when it fits on one line.
  const titleSize = people && !clubLine && [...title].length * 0.58 * 36 <= INFO_WIDTH ? 36 : 30;
  // An Arabic title is wrapped first (in reading order), then each line is laid out word by word.
  const arabicTitle = hasArabic(title) ? wrapLines(title, INFO_WIDTH, titleSize, 0.5, 2) : null;
  const clubSize = clubNameSize(title);
  // All the names are listed (Dina, 2026-12-28): what the other rows leave free decides their size.
  const nameH = arabicName ? arabicName.lines.length * arabicName.size * 1.15 : n.size * (n.twoLines ? 2 : 1);
  const titleLines = title ? (arabicTitle ?? wrapLines(title, INFO_WIDTH, titleSize, 0.54, 2)).length : 0;
  const titleH = !title ? 0 : clubLine ? 8 + clubSize : 10 + titleLines * titleSize * 1.2;
  const venueH = Math.max(46, bigSize * 1.1) + (small ? 4 + 36 : 0);
  // Info column: padding 12, divider 38, gap over the names 8; Free Entry row 14 + 46.
  const lineup = fitLineup(people ?? [], title ? 26 : 30, LOWER_H - BADGE_CLEAR - 12 - 38 - 8 - nameH - titleH - venueH - (freeEntry ? 60 : 0));
  const namesRtl = isRtl((people ?? []).join(" "));
  // A very long lineup: the whole poster gets smaller, same crop, centred.
  const scale = (522 - lineup.shrink) / 522;
  const posterW = Math.round(936 * scale);
  const posterH = 522 - lineup.shrink;
  const pl = coverPlacement(posterW - 12, posterH - 12, poster?.size ?? null, frame);
  const notch = (side: "left" | "right") => (
    <div style={{ position: "absolute", [side]: -22, top: "50%", marginTop: -22, width: 44, height: 44, borderRadius: 22, background: PURPLE, display: "flex" }} />
  );

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: PURPLE,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        padding: "40px 72px 128px",
      }}
    >
      <Radar />

      {/* 1. Logo */}
      <div style={{ display: "flex", height: 212 - lineup.lift, flexShrink: 0 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page */}
        <img src={logo} alt="" width={440} height={212} style={{ width: 440, height: 212, objectFit: "contain", marginLeft: -41 }} />
      </div>

      {/* 2. Gap */}
      <div style={{ display: "flex", height: 24, flexShrink: 0 }} />

      {/* 3. Poster with country badge */}
      <div style={{ display: "flex", position: "relative", width: posterW, height: posterH, flexShrink: 0, alignSelf: "center" }}>
        <div
          style={{
            display: "flex",
            position: "relative",
            width: posterW,
            height: posterH,
            borderRadius: 28,
            border: `6px solid ${YELLOW}`,
            overflow: "hidden",
            background: PLUM,
          }}
        >
          {poster && (
            // eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page
            <img
              src={poster.src}
              alt=""
              width={pl.width}
              height={pl.height}
              style={{ position: "absolute", left: pl.left, top: pl.top, width: pl.width, height: pl.height }}
            />
          )}
        </div>
        {country && (
          <div
            style={{
              position: "absolute",
              right: 32,
              // Half on the poster's border, half below it: translateY(50%) of the
              // 77px badge. (A transform here makes the renderer clip the flag.)
              bottom: -BADGE_H / 2,
              height: BADGE_H,
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              gap: 16,
              background: PLUM,
              border: "3px solid #7E62A6",
              borderRadius: 18,
              padding: "14px 22px",
            }}
          >
            {flag && (
              // 64 × 43 window on the 64 × 48 (4:3) flag, centred.
              <div
                style={{
                  display: "flex",
                  position: "relative",
                  width: 64,
                  height: 43,
                  borderRadius: 5,
                  overflow: "hidden",
                  flexShrink: 0,
                  boxShadow: "0 0 0 2px rgba(241,234,251,0.25)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page */}
                <img src={flag} alt="" width={64} height={48} style={{ position: "absolute", left: 0, top: -2, width: 64, height: 48 }} />
              </div>
            )}
            <div
              style={{
                display: "flex",
                fontFamily: "Luckiest Guy",
                fontSize: 30,
                letterSpacing: 2,
                color: "#FFFFFF",
                textTransform: "uppercase",
                whiteSpace: "nowrap",
                lineHeight: 1,
                position: "relative",
                top: 2,
              }}
            >
              {hasArabic(country) ? <Line text={country} family="Luckiest Guy" size={30} maxWidth={600} /> : country}
            </div>
          </div>
        )}
      </div>

      {/* 4. Gap */}
      <div style={{ display: "flex", height: 30, flexShrink: 0 }} />

      {/* 5. Lower section: fills the rest, content centred */}
      <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", paddingTop: lineup.lines.length ? BADGE_CLEAR : 0 }}>
        <div style={{ display: "flex", flexDirection: "row", alignItems: "stretch" }}>
          {/* a. Ticket stub */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              width: 220,
              flexShrink: 0,
              background: YELLOW,
              color: PURPLE,
              borderRadius: 22,
              padding: "22px 0",
              overflow: "hidden",
              position: "relative",
            }}
          >
            <div style={{ display: "flex", fontFamily: "Nunito", fontWeight: 800, fontSize: 26, letterSpacing: 4 }}>{d.weekdayShort}</div>
            <div style={{ display: "flex", fontFamily: "Luckiest Guy", fontSize: 104, lineHeight: 1, position: "relative", top: 10 }}>{d.day2}</div>
            <div style={{ display: "flex", fontFamily: "Nunito", fontWeight: 800, fontSize: 26, letterSpacing: 4 }}>{d.monthShort}</div>
            <div style={{ display: "flex", width: 100, height: 3, background: "rgba(43,11,79,0.25)", margin: "10px 0 8px" }} />
            <div style={{ display: "flex", fontFamily: "Luckiest Guy", fontSize: 38 }}>{d.time}</div>
            {notch("left")}
            {notch("right")}
          </div>

          {/* b. Perforation */}
          <div style={{ display: "flex", borderLeft: "4px dashed rgba(241,234,251,0.35)", margin: "8px 40px" }} />

          {/* c. Info column */}
          <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "space-between", padding: "6px 0", width: INFO_WIDTH }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {arabicName ? (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {arabicName.lines.map((line, i) => (
                    <div key={i} style={{ display: "flex", color: i === 0 ? "#FFFFFF" : YELLOW, fontSize: arabicName.size, lineHeight: 1.15 }}>
                      <Line text={line} family="Luckiest Guy" size={arabicName.size} maxWidth={INFO_WIDTH} rtl={isRtl(name)} />
                    </div>
                  ))}
                </div>
              ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: n.twoLines ? "column" : "row",
                  flexWrap: "nowrap",
                  fontFamily: "Luckiest Guy",
                  fontSize: n.size,
                  lineHeight: 1,
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                }}
              >
                <div style={{ display: "flex", color: "#FFFFFF", marginRight: n.twoLines || !n.last ? 0 : Math.round(n.size * 0.2) }}>{n.first}</div>
                {n.last && <div style={{ display: "flex", color: YELLOW }}>{n.last}</div>}
              </div>
              )}
              {clubLine ? (
                <div
                  style={{
                    display: hasArabic(title) ? "flex" : "block",
                    marginTop: 8,
                    fontFamily: fontFor("Luckiest Guy"),
                    fontSize: clubSize,
                    color: YELLOW,
                    lineHeight: 1,
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: INFO_WIDTH,
                  }}
                >
                  {hasArabic(title) ? <Line text={title} family="Luckiest Guy" size={clubSize} maxWidth={INFO_WIDTH} rtl={isRtl(title)} /> : title}
                </div>
              ) : arabicTitle ? (
                <div style={{ display: "flex", flexDirection: "column", marginTop: 10, fontFamily: "Nunito", fontWeight: 800, fontSize: titleSize, color: LAVENDER, lineHeight: 1.2 }}>
                  {arabicTitle.map((line, i) => (
                    <Line key={i} text={line} family="Nunito" weight={800} size={titleSize} maxWidth={INFO_WIDTH} rtl={isRtl(title)} />
                  ))}
                </div>
              ) : (
                title && (
                  <div
                    style={{
                      display: "block",
                      marginTop: 10,
                      fontFamily: fontFor("Nunito"),
                      fontWeight: 800,
                      fontSize: titleSize,
                      color: LAVENDER,
                      lineHeight: 1.2,
                      lineClamp: 2,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      maxWidth: INFO_WIDTH,
                    }}
                  >
                    {title}
                  </div>
                )
              )}
              {lineup.lines.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", marginTop: 8, fontFamily: "Nunito", fontWeight: title ? 700 : 800, fontSize: lineup.size, color: LAVENDER, lineHeight: NAMES_LINE }}>
                  {lineup.lines.map((line, i) => (
                    <Line key={i} text={line} family="Nunito" weight={title ? 700 : 800} size={lineup.size} maxWidth={INFO_WIDTH} rtl={namesRtl} />
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", height: 2, background: "rgba(241,234,251,0.15)", margin: "18px 0" }} />

            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 16 }}>
                <PinIcon />
                <div
                  style={{
                    display: hasArabic(big) ? "flex" : "block",
                    fontFamily: fontFor("Luckiest Guy"),
                    fontSize: bigSize,
                    color: "#FFFFFF",
                    textTransform: "uppercase",
                    lineHeight: 1.1,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: VENUE_WIDTH,
                    position: "relative",
                    top: 3,
                  }}
                >
                  {hasArabic(big) ? <Line text={big} family="Luckiest Guy" size={bigSize} maxWidth={VENUE_WIDTH} /> : big}
                </div>
              </div>
              {small && (
                <div
                  style={{
                    display: hasArabic(small) ? "flex" : "block",
                    marginLeft: 46 + 16,
                    fontFamily: fontFor("Nunito"),
                    fontWeight: 700,
                    fontSize: 26,
                    color: LAVENDER,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: VENUE_WIDTH,
                  }}
                >
                  {hasArabic(small) ? <Line text={small} family="Nunito" weight={700} size={26} maxWidth={VENUE_WIDTH} rtl={false} /> : small}
                </div>
              )}
            </div>
            {freeEntry && (
              <div style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 16, marginTop: 14 }}>
                <TicketIcon />
                <div style={{ display: "flex", fontFamily: "Luckiest Guy", fontSize: 40, color: PINK, lineHeight: 1, position: "relative", top: 3 }}>FREE ENTRY</div>
              </div>
            )}
          </div>
        </div>
      </div>
      <SiteFooter width={1080} height={116} size={38} />
    </div>
  );
}
