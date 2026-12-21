/**
 * Month highlight cover (1080 × 1080), drawn with next/og: the month in purple on
 * the yellow half, the year in yellow on the purple half (Dina, 2026-12-22).
 * Values come from docs/social-templates.md (template 6): change both together.
 */
import { MONTHS, type HighlightMonth } from "./highlight";
import { fitDisplay } from "./tour-post";

const PURPLE = "#2B0B4F";
const YELLOW = "#FFD60A";

/** Widest line that stays clear of the round crop. */
const MAX_WIDTH = 700;
/**
 * Middle of each word, in px from the line between the halves: the visual middle of a
 * half circle (4r / 3π = 229, drawn letters land there). The exact middle of the half (270) looks pushed to the edge.
 */
const FROM_MIDDLE = 231;
/** The middle of the capitals sits this much (× font size) above the middle of the line box. */
const GLYPH_LIFT = 0.155;

function Word({ text, size, middle, color }: { text: string; size: number; middle: number; color: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        position: "absolute",
        left: 0,
        top: Math.round(middle - size / 2 + size * GLYPH_LIFT),
        width: 1080,
        fontFamily: "Luckiest Guy",
        fontSize: size,
        lineHeight: 1,
        color,
      }}
    >
      {text}
    </div>
  );
}

export function HighlightImage({ month, year }: HighlightMonth) {
  const name = MONTHS[month - 1].toUpperCase();
  return (
    <div style={{ width: 1080, height: 1080, display: "flex", position: "relative", background: YELLOW }}>
      <div style={{ display: "flex", position: "absolute", left: 0, top: 540, width: 1080, height: 540, background: PURPLE }} />
      <Word text={name} size={fitDisplay(name, 350, 200, MAX_WIDTH)} middle={540 - FROM_MIDDLE} color={PURPLE} />
      <Word text={String(year)} size={fitDisplay(String(year), 330, 200, MAX_WIDTH)} middle={540 + FROM_MIDDLE} color={YELLOW} />
    </div>
  );
}
