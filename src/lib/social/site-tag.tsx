/**
 * The site address at the bottom of the social images (Dina, 2026-12-20, option C):
 * a globe icon and "comedyradar.net", no frame, in a purple band with a yellow line on top.
 * Used by the Instagram templates and the link preview card. See docs/social-templates.md.
 */
export const SITE_LABEL = "comedyradar.net";

const PURPLE = "#2B0B4F";
const YELLOW = "#FFD60A";

const svgImg = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

function Globe({ size }: { size: number }) {
  const src = svgImg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${YELLOW}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><path d="M12 2.5a14.5 14.5 0 0 1 0 19a14.5 14.5 0 0 1 0-19z"/></svg>`,
  );
  // eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page
  return <img src={src} alt="" width={size} height={size} style={{ width: size, height: size, flexShrink: 0 }} />;
}

/** Globe icon + "comedyradar.net" in white Nunito ExtraBold. */
export function SiteTag({ size = 44 }: { size?: number }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: Math.round(size * 0.4),
        fontFamily: "Nunito",
        fontWeight: 800,
        fontSize: size,
        lineHeight: 1,
        color: "#FFFFFF",
        whiteSpace: "nowrap",
      }}
    >
      <Globe size={Math.round(size * 1.05)} />
      <div style={{ display: "flex" }}>{SITE_LABEL}</div>
    </div>
  );
}

/** Full-width purple band at the bottom, 6px yellow line on top, with the site tag centred. */
export function SiteFooter({ width, height = 116, size = 44 }: { width: number; height?: number; size?: number }) {
  return (
    <div style={{ position: "absolute", left: 0, bottom: 0, width, height, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", width, height: 6, background: YELLOW }} />
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", background: PURPLE }}>
        <SiteTag size={size} />
      </div>
    </div>
  );
}
