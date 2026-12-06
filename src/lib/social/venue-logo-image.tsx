/**
 * Venue logo template (1080 × 1080), drawn with next/og: a straight yellow
 * ticket on pink, the venue name on the ticket and "★ CITY ★" on the stub.
 * Every value comes from docs/social-templates.md (template 3) and venue-logo.ts.
 * Satori only understands flexbox and inline styles, so there are no classes.
 */
import { arabicGlyphs, hasArabic, wordsLeftToRight } from "./arabic";
import { lineHeightFor, NAME_BOX, STUB, TICKET, VENUE_LOGO_SIZE, venueLogoLines } from "./venue-logo";

const PURPLE = "#2B0B4F";
const YELLOW = "#FFD60A";
const PINK = "#FF4D8D";

export type VenueLogoInput = {
  name: string;
  city: string;
  /** Name size in px; the auto size when the slider was not moved. */
  size: number;
};

/** One line of the name. Arabic words are drawn letter by letter (see arabic.ts). */
function NameLine({ text, size }: { text: string; size: number }) {
  if (!hasArabic(text)) {
    return <div style={{ display: "flex", whiteSpace: "nowrap", fontFamily: "Luckiest Guy", lineHeight: 1 }}>{text}</div>;
  }
  return (
    <div style={{ display: "flex", flexDirection: "row", flexWrap: "nowrap", gap: Math.round(size * 0.22) }}>
      {wordsLeftToRight(text).map((w, i) =>
        w.rtl ? (
          <div key={i} style={{ display: "flex", flexShrink: 0, fontFamily: "Lalezar" }}>
            {arabicGlyphs(w.text).map((g, j) => (
              <div key={j} style={{ display: "flex" }}>
                {g}
              </div>
            ))}
          </div>
        ) : (
          <div key={i} style={{ display: "flex", flexShrink: 0, whiteSpace: "nowrap", fontFamily: "Luckiest Guy" }}>
            {w.text.toUpperCase()}
          </div>
        ),
      )}
    </div>
  );
}

/** The small purple star on each side of the city (the fonts have no ★). */
function Star() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
      <path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill={PURPLE} />
    </svg>
  );
}

export function VenueLogoImage({ name, city, size }: VenueLogoInput) {
  const lines = venueLogoLines(name, size);
  const { x, y, w, h, radius, notch } = TICKET;
  const mid = y + h / 2;
  return (
    <div style={{ width: VENUE_LOGO_SIZE.width, height: VENUE_LOGO_SIZE.height, display: "flex", position: "relative", background: PINK, color: PURPLE }}>
      <svg width="1080" height="1080" viewBox="0 0 1080 1080" style={{ position: "absolute", left: 0, top: 0 }}>
        <rect x={x} y={y} width={w} height={h} rx={radius} fill={YELLOW} />
        {/* The two half-circle cut-outs on the sides, in the background pink. */}
        <circle cx={x} cy={mid} r={notch} fill={PINK} />
        <circle cx={x + w} cy={mid} r={notch} fill={PINK} />
        <line x1={x + 109} y1={STUB.lineY} x2={x + w - 109} y2={STUB.lineY} stroke={PURPLE} strokeOpacity="0.45" strokeWidth="10" strokeDasharray="34 22" />
      </svg>
      <div
        style={{
          position: "absolute",
          left: NAME_BOX.x,
          top: NAME_BOX.y,
          width: NAME_BOX.w,
          height: NAME_BOX.h,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          fontSize: size,
          lineHeight: `${lineHeightFor(size)}px`,
          overflow: "hidden",
        }}
      >
        {lines.map((l, i) => (
          <div key={i} style={{ display: "flex", height: lineHeightFor(size), alignItems: "center" }}>
            <NameLine text={l} size={size} />
          </div>
        ))}
      </div>
      {city && (
        <div
          style={{
            position: "absolute",
            left: x,
            width: w,
            top: STUB.cityY - 40,
            height: 80,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Nunito, Lalezar",
            fontWeight: 800,
            fontSize: 56,
            gap: 26,
          }}
        >
          <Star />
          <div style={{ display: "flex", letterSpacing: 10 }}>{city.toUpperCase()}</div>
          <Star />
        </div>
      )}
    </div>
  );
}
