/**
 * Backup share image (1200 × 630), drawn with next/og. Used when a page has no
 * poster or photo: Radar Purple, the big logo, a soft radar on the right, then
 * the page name (Luckiest Guy) and one line (Nunito). Approved mockup:
 * project files seo/ (2026-11-29). No website link, handle or type pill.
 * Satori only understands flexbox and inline styles, so there are no classes.
 */
import { SHARE_SIZE, hasArabic } from "@/lib/seo";
import { fitFontSize } from "./text";
import { SiteFooter } from "./site-tag";

const PURPLE = "#2B0B4F";
const PLUM = "#4A1470";
const LAVENDER = "#F1EAFB";

export type ShareCardInput = {
  title: string;
  sub: string;
  /** The dark horizontal logo SVG as a data URL (with its background square removed). */
  logo: string;
};

/** Title size: big for short names, smaller for long lines (also used by the tests). */
export function shareTitleSize(title: string): number {
  const t = title.trim();
  // Long titles wrap onto two lines of about half the text each.
  const perLine = t.length > 22 ? Math.ceil(t.length / 2) + 2 : t.length;
  return fitFontSize([t.slice(0, perLine)], 92, 52, 820);
}

/** Text shortened to a maximum length with "…" (titles and lines can be long). */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Removes the purple square behind the logo so it sits on the gradient. */
export function logoWithoutBackground(svg: string): string {
  return svg.replace(/<rect width="495" height="230"[^>]*\/>/, "");
}

/** The radar on the right, as an SVG data URL (Satori cannot draw conic gradients). */
export function radarSvg(): string {
  const cx = 520;
  const cy = 520;
  const rings = [
    { r: 520, dash: false },
    { r: 410, dash: true },
    { r: 300, dash: false },
    { r: 190, dash: true },
    { r: 85, dash: false },
  ]
    .map(({ r, dash }) =>
      dash
        ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#F1EAFB" stroke-opacity="0.18" stroke-width="1.5" stroke-dasharray="4 6"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#FFD60A" stroke-opacity="0.28" stroke-width="2"/>`,
    )
    .join("");
  // Sweep: a wedge from straight up, 90° to the left, fading away from its leading edge.
  const sweep = `<path d="M${cx} ${cy} L${cx} 0 A520 520 0 0 0 0 ${cy} Z" fill="url(#s)"/>`;
  const blip = (x: number, y: number, r: number, c: string) =>
    `<circle cx="${cx + x}" cy="${cy + y}" r="${r * 2.4}" fill="${c}" fill-opacity="0.22"/><circle cx="${cx + x}" cy="${cy + y}" r="${r}" fill="${c}"/>`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="1040" viewBox="0 0 1040 1040" opacity="0.5">` +
    `<defs><linearGradient id="s" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD60A" stop-opacity="0.32"/><stop offset="0.6" stop-color="#FFD60A" stop-opacity="0.05"/><stop offset="1" stop-color="#FFD60A" stop-opacity="0"/></linearGradient></defs>` +
    `<line x1="0" y1="${cy}" x2="1040" y2="${cy}" stroke="#F1EAFB" stroke-opacity="0.12" stroke-width="2"/>` +
    `<line x1="${cx}" y1="0" x2="${cx}" y2="1040" stroke="#F1EAFB" stroke-opacity="0.12" stroke-width="2"/>` +
    sweep +
    rings +
    blip(-170, -200, 9, "#FF4D8D") +
    blip(150, 110, 7, "#FFD60A") +
    blip(-60, 250, 6, "#FF4D8D") +
    blip(-330, 60, 5, "#FFD60A") +
    `<circle cx="${cx}" cy="${cy}" r="8" fill="#FFD60A"/>` +
    `</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export function ShareCard({ title, sub, logo }: ShareCardInput) {
  const t = clip(title, 70);
  const s = clip(sub, 110);
  const arabic = hasArabic(t);
  const size = arabic ? Math.min(84, shareTitleSize(t) + 8) : shareTitleSize(t);
  return (
    <div
      style={{
        ...SHARE_SIZE,
        display: "flex",
        position: "relative",
        overflow: "hidden",
        backgroundColor: PURPLE,
        backgroundImage: `radial-gradient(circle at 960px 315px, ${PLUM} 0%, ${PURPLE} 55%)`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={radarSvg()} width={1040} height={1040} alt="" style={{ position: "absolute", left: 440, top: -205 }} />
      <div style={{ display: "flex", flexDirection: "column", padding: "40px 80px", width: "100%" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={387} height={180} alt="" />
        <div style={{ display: "flex", flexDirection: "column", marginTop: 36, maxWidth: 820 }}>
          <div
            style={{
              display: "flex",
              fontFamily: arabic ? "Lalezar, Nunito" : "Luckiest Guy",
              fontSize: size,
              lineHeight: arabic ? 1.3 : 1.02,
              color: "#FFFFFF",
              textTransform: arabic ? "none" : "uppercase",
              textShadow: "0 4px 0 rgba(0,0,0,0.25)",
            }}
          >
            {t}
          </div>
          <div style={{ display: "flex", fontFamily: "Nunito", fontWeight: 700, fontSize: 32, color: LAVENDER, marginTop: 16, maxWidth: 760 }}>
            {s}
          </div>
        </div>
      </div>
      <SiteFooter width={1200} height={84} size={30} />
    </div>
  );
}
