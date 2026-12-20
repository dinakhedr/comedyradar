/**
 * Milestone templates (1080 × 1350), drawn with next/og. One design per type,
 * approved by Dina on 2026-12-09 (mockups in project files, milestones/):
 * Comedians = spotlight stage, Groups & Clubs = speech bubbles,
 * Shows = ticket, Venues = radar. All on Laugh Pink with the purple logo strip
 * on top. Satori only understands flexbox and inline styles, so shapes are SVG.
 */
import type { ReactNode } from "react";
import { SiteFooter, SiteTag } from "./site-tag";
import { citiesLine, MILESTONE_LABEL, MILESTONE_SIZE, milestoneNumberSize, type MilestoneType } from "./milestone";

const PURPLE = "#2B0B4F";
const PLUM = "#4A1470";
const YELLOW = "#FFD60A";
const PINK = "#FF4D8D";
const PINK_DEEP = "#E63E7A";
const LAVENDER = "#F1EAFB";
const WHITE = "#FFFFFF";

/** Height of the purple logo strip, and of the yellow line under it. */
const STRIP = 180;
const LINE = 8;
const TOP = STRIP + LINE;
/** Height of the site band at the bottom (site-tag.tsx); the scene above it is scaled to fit. */
const SITE_BAND = 116;
const W = MILESTONE_SIZE.width;
const H = MILESTONE_SIZE.height;
const SCENE_SCALE = (H - SITE_BAND - TOP) / (H - TOP);
// Centre of the scene moves from the middle of TOP..H to the middle of TOP..H-SITE_BAND.
const SCENE_SHIFT = -SITE_BAND / 2;

export type MilestoneInput = {
  type: MilestoneType;
  /** The number as typed (e.g. "110" or "100+"). */
  number: string;
  /** Venues only: the number of cities. */
  cities?: string;
  /** The dark horizontal logo SVG as a data URL. */
  logo: string;
};

const abs = (left: number, top: number, extra: Record<string, string | number> = {}) => ({ position: "absolute" as const, left, top: top + TOP, display: "flex", ...extra });

/** Small SVG drawn as an image: inline SVG inside a turned box (the ticket) is misplaced by Satori. */
const svgImg = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** The radar waves on each side of "ON THE RADAR". */
function Arc({ color, right = false }: { color: string; right?: boolean }) {
  const inner = right ? ["M16 14a20 20 0 0 1 0 32", "M30 4a34 34 0 0 1 0 52"] : ["M30 14a20 20 0 0 0 0 32", "M16 4a34 34 0 0 0 0 52"];
  const src = svgImg(
    `<svg xmlns="http://www.w3.org/2000/svg" width="46" height="60" viewBox="0 0 46 60"><path d="${inner[0]}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"/><path d="${inner[1]}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" opacity="0.6"/></svg>`,
  );
  // eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page
  return <img src={src} alt="" width={46} height={60} style={{ width: 46, height: 60, marginTop: -8, flexShrink: 0 }} />;
}

/** "((  ON THE RADAR  ))" line. */
function OnTheRadar({ color, size = 58 }: { color: string; size?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 22, color, fontFamily: "Luckiest Guy", fontSize: size, letterSpacing: 5, lineHeight: 1, whiteSpace: "nowrap" }}>
      <Arc color={color} />
      <div style={{ display: "flex", paddingTop: 6 }}>ON THE RADAR</div>
      <Arc color={color} right />
    </div>
  );
}

/** A full-width centred line of text (left 0, width 1080). */
function Centered({ top, children, style }: { top: number; children: ReactNode; style?: Record<string, string | number> }) {
  return <div style={{ ...abs(0, top), width: W, justifyContent: "center", ...style }}>{children}</div>;
}

function BigNumber({ type, n, top, color, shadow }: { type: MilestoneType; n: string; top: number; color: string; shadow: string }) {
  const size = milestoneNumberSize(type, n);
  // Smaller numbers stay centred on the same point as the approved 430px one.
  const shift = Math.round((milestoneNumberSize(type, "1") - size) / 2);
  return (
    <Centered top={top + shift} style={{ fontFamily: "Luckiest Guy", fontSize: size, lineHeight: 1, letterSpacing: 6, color, textShadow: shadow, whiteSpace: "nowrap" }}>
      {n}
    </Centered>
  );
}

const STAR_PATH = "M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z";

/** Comedians: the number in a yellow spotlight between purple curtains, a mic on the stage. */
function Comedians({ n }: { n: string }) {
  const stripes = (x0: number) => [0, 75].map((dx) => <rect key={dx} x={x0 + dx + 40} y={0} width={35} height={H} fill={PLUM} />);
  return (
    <>
      <svg width={W} height={H - TOP} viewBox={`0 0 ${W} ${H - TOP}`} style={{ position: "absolute", left: 0, top: TOP }}>
        <defs>
          <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={YELLOW} stopOpacity="0.95" />
            <stop offset="1" stopColor={YELLOW} stopOpacity="0.6" />
          </linearGradient>
          <clipPath id="curtL">
            <path d="M0 0 H150 V712 A140 140 0 0 1 10 852 H0 Z" />
          </clipPath>
          <clipPath id="curtR">
            <path d="M930 0 H1080 V852 H1070 A140 140 0 0 1 930 712 Z" />
          </clipPath>
        </defs>
        <g clipPath="url(#curtL)">
          <rect x={0} y={0} width={150} height={H} fill={PURPLE} />
          {stripes(0)}
        </g>
        <g clipPath="url(#curtR)">
          <rect x={930} y={0} width={150} height={H} fill={PURPLE} />
          {stripes(930)}
        </g>
        <polygon points="480,-40 600,-40 840,1040 240,1040" fill="url(#beam)" />
        <path d="M470 -30 H610 V50 A30 30 0 0 1 580 80 H500 A30 30 0 0 1 470 50 Z" fill={PURPLE} />
        <ellipse cx={540} cy={1040} rx={430} ry={60} fill={YELLOW} />
        <rect x={0} y={1040} width={W} height={H} fill={PURPLE} />
        <rect x={0} y={1040} width={W} height={12} fill={PLUM} />
        {/* Mic on its stand */}
        <rect x={530} y={915} width={20} height={40} rx={10} fill={PURPLE} />
        <rect x={538} y={955} width={5} height={80} fill={PURPLE} />
        <rect x={523} y={1033} width={34} height={7} rx={3.5} fill={PURPLE} />
      </svg>
      <BigNumber type="comedians" n={n} top={355} color={PURPLE} shadow={`0 14px 0 ${PINK_DEEP}`} />
      <Centered top={770} style={{ fontFamily: "Luckiest Guy", fontSize: 124, lineHeight: 1, color: PURPLE }}>
        {MILESTONE_LABEL.comedians}
      </Centered>
      <Centered top={1068}>
        <SiteTag size={38} />
      </Centered>
    </>
  );
}

/** Groups & Clubs: the number in a big purple speech bubble, with HAHA and LOL bubbles. */
function Groups({ n }: { n: string }) {
  const small = (left: number, top: number, rotate: number, bg: string, text: string, fontSize: number) => (
    <div
      style={{
        ...abs(left, top),
        width: 230,
        height: 170,
        borderRadius: "50%",
        background: bg,
        transform: `rotate(${rotate}deg)`,
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 8,
        fontFamily: "Luckiest Guy",
        fontSize,
        color: PURPLE,
      }}
    >
      {text}
    </div>
  );
  return (
    <>
      <svg width={W} height={H - TOP} viewBox={`0 0 ${W} ${H - TOP}`} style={{ position: "absolute", left: 0, top: TOP }}>
        <ellipse cx={558} cy={478} rx={380} ry={300} fill={PINK_DEEP} />
        <ellipse cx={540} cy={460} rx={380} ry={300} fill={PURPLE} />
        <polygon points="300,700 397,700 270,850" fill={PURPLE} />
        <polygon points="180,240 240,240 216,300" fill={YELLOW} />
        <polygon points="840,228 900,228 864,288" fill={WHITE} />
      </svg>
      {small(40, 90, -12, YELLOW, "HAHA", 64)}
      {small(800, 80, 10, WHITE, "LOL", 60)}
      <BigNumber type="groups" n={n} top={320} color={YELLOW} shadow={`0 16px 0 ${PINK}`} />
      <Centered top={885} style={{ fontFamily: "Luckiest Guy", fontSize: 120, lineHeight: 1, color: PURPLE }}>
        {MILESTONE_LABEL.groups}
      </Centered>
    </>
  );
}

/** Shows: the number on a tilted yellow ticket, "SHOWS" on a purple strip under it. */
function Shows({ n }: { n: string }) {
  const size = milestoneNumberSize("shows", n);
  return (
    <>
      <svg width={W} height={H - TOP} viewBox={`0 0 ${W} ${H - TOP}`} style={{ position: "absolute", left: 0, top: TOP }}>
        {[90, 180, 270, 360, 450, 540, 630, 720].map((r) => (
          <circle key={r} cx={540} cy={680} r={r} fill="none" stroke={PURPLE} strokeOpacity="0.1" strokeWidth="4" />
        ))}
      </svg>
      {/*
        The ticket: 920 × 600, turned 7° to the left. Satori misplaces SVG and
        images inside a turned box, so the stars and radar waves are part of
        the ticket's own SVG, and the words are placed at fixed points.
      */}
      <div style={{ ...abs(80, 195), width: 920, height: 600, transform: "rotate(-7deg)" }}>
        <svg width="942" height="622" viewBox="0 0 942 622" style={{ position: "absolute", left: 0, top: 0 }}>
          <rect x={22} y={22} width={920} height={600} rx={28} fill={PURPLE} />
          <rect x={0} y={0} width={920} height={600} rx={28} fill={YELLOW} />
          <circle cx={0} cy={300} r={45} fill={PINK} />
          <circle cx={920} cy={300} r={45} fill={PINK} />
          <line x1={736} y1={36} x2={736} y2={564} stroke={PURPLE} strokeWidth="8" strokeDasharray="14 10" />
          {[158, 604].map((x) => (
            <path key={x} transform={`translate(${x - 20} 98) scale(${40 / 24})`} d={STAR_PATH} fill={PINK_DEEP} />
          ))}
          {[65, 535].map((y, i) => (
            <g key={y} transform={`translate(830 ${y}) rotate(90) translate(-23 -30)`}>
              <path d={i === 0 ? "M30 14a20 20 0 0 0 0 32" : "M16 14a20 20 0 0 1 0 32"} fill="none" stroke={PURPLE} strokeWidth="6" strokeLinecap="round" />
              <path d={i === 0 ? "M16 4a34 34 0 0 0 0 52" : "M30 4a34 34 0 0 1 0 52"} fill="none" stroke={PURPLE} strokeWidth="6" strokeLinecap="round" opacity="0.6" />
            </g>
          ))}
        </svg>
        <div style={{ position: "absolute", left: 30, top: 92, width: 702, height: 50, display: "flex", justifyContent: "center", fontFamily: "Luckiest Guy", fontSize: 46, lineHeight: 1, letterSpacing: 8, color: PINK_DEEP }}>
          LIVE COMEDY
        </div>
        <div style={{ position: "absolute", left: 30, top: 404 - Math.round(size / 2), width: 702, height: size, display: "flex", justifyContent: "center", fontFamily: "Luckiest Guy", fontSize: size, lineHeight: 1, letterSpacing: 6, color: PURPLE, whiteSpace: "nowrap" }}>
          {n}
        </div>
        <div style={{ position: "absolute", left: 630, top: 270, width: 400, height: 60, display: "flex", alignItems: "center", justifyContent: "center", transform: "rotate(90deg)", fontFamily: "Luckiest Guy", fontSize: 50, lineHeight: 1, letterSpacing: 5, color: PURPLE, paddingTop: 6, whiteSpace: "nowrap" }}>
          ON THE RADAR
        </div>
      </div>
      <div
        style={{
          ...abs(150, 845),
          width: 780,
          height: 160,
          background: PURPLE,
          transform: "rotate(3deg)",
          alignItems: "center",
          justifyContent: "center",
          paddingTop: 16,
          fontFamily: "Luckiest Guy",
          fontSize: 136,
          color: YELLOW,
        }}
      >
        {MILESTONE_LABEL.shows}
      </div>
    </>
  );
}

/** Venues: the number on a purple radar screen, a yellow VENUES ribbon, pin + cities. */
function Venues({ n }: { n: string }) {
  const pin = (x: number, y: number, s: number, fill: string) => (
    <path key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} d="M0 0c-14 0-24 10-24 23 0 17 24 40 24 40s24-23 24-40c0-13-10-23-24-23z" fill={fill} />
  );
  return (
    <>
      <svg width={W} height={H - TOP} viewBox={`0 0 ${W} ${H - TOP}`} style={{ position: "absolute", left: 0, top: TOP }}>
        <circle cx={540} cy={570} r={530} fill={PURPLE} />
        <circle cx={540} cy={570} r={518} fill={YELLOW} />
        <circle cx={540} cy={570} r={500} fill={PURPLE} />
        <path d="M540 570 L540 70 A500 500 0 0 1 973 320 Z" fill={PINK} opacity="0.28" />
        <g fill="none" stroke={LAVENDER} strokeWidth="3" opacity="0.22">
          <circle cx={540} cy={570} r={160} />
          <circle cx={540} cy={570} r={300} />
          <circle cx={540} cy={570} r={440} />
          <line x1={540} y1={70} x2={540} y2={1070} />
          <line x1={40} y1={570} x2={1040} y2={570} />
        </g>
        {pin(780, 220, 1, PINK)}
        {pin(230, 300, 0.8, YELLOW)}
        {pin(890, 400, 0.7, YELLOW)}
        {pin(220, 630, 0.7, LAVENDER)}
      </svg>
      <BigNumber
        type="venues"
        n={n}
        top={315}
        color={YELLOW}
        shadow={`6px 6px 0 ${PINK}, 12px 12px 0 ${PINK}, 18px 18px 0 ${PINK_DEEP}, 24px 24px 0 ${PINK_DEEP}`}
      />
      <div
        style={{
          // Wider than the post so it still runs off both edges at the 90% scene scale.
          ...abs(-100, 728),
          width: 1280,
          height: 170,
          background: YELLOW,
          transform: "rotate(-5deg)",
          boxShadow: `0 14px 0 ${PURPLE}`,
          alignItems: "center",
          justifyContent: "center",
          paddingTop: 16,
          fontFamily: "Luckiest Guy",
          fontSize: 136,
          color: PURPLE,
        }}
      >
        {MILESTONE_LABEL.venues}
      </div>
    </>
  );
}

/**
 * Lines with small images ("ON THE RADAR" waves, the cities pin) are drawn outside the scaled
 * scene: images inside the transformed scene did not draw on the live site (Dina, 2026-12-20).
 * sceneTop maps a top from the unscaled layout to where it lands in the scaled scene.
 */
const sceneTop = (top: number) => Math.round((TOP + H) / 2 + SCENE_SHIFT + (top + TOP - (TOP + H) / 2) * SCENE_SCALE - TOP);

/** "📍 N CITIES" under the Venues ribbon, at the scene's 90% size. */
function CitiesLine({ cities }: { cities: string }) {
  const pinW = Math.round(52 * SCENE_SCALE);
  const pinH = Math.round(60 * SCENE_SCALE);
  return (
    <Centered top={sceneTop(960)} style={{ alignItems: "center", gap: 20, fontFamily: "Luckiest Guy", fontSize: Math.round(58 * SCENE_SCALE), letterSpacing: 4, lineHeight: 1, color: WHITE }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page */}
      <img
        src={svgImg(
          `<svg xmlns="http://www.w3.org/2000/svg" width="52" height="60" viewBox="0 0 24 24"><path d="M12 1C7.6 1 4 4.6 4 9c0 6 8 14 8 14s8-8 8-14c0-4.4-3.6-8-8-8z" fill="${PINK}"/><circle cx="12" cy="9" r="3.2" fill="${PURPLE}"/></svg>`,
        )}
        alt=""
        width={pinW}
        height={pinH}
        style={{ width: pinW, height: pinH, marginTop: -9, flexShrink: 0 }}
      />
      <div style={{ display: "flex", paddingTop: 5 }}>{citiesLine(cities)}</div>
    </Centered>
  );
}

export function MilestoneImage({ type, number, cities = "", logo }: MilestoneInput) {
  return (
    <div style={{ width: W, height: H, display: "flex", position: "relative", overflow: "hidden", background: PINK, color: PURPLE }}>
      {type === "comedians" && <Comedians n={number} />}
      {type !== "comedians" && (
        // The site band (site-tag.tsx) takes the bottom 116px, so the pink scene is drawn at 90%
        // and centred in the space left between the logo strip and the band (Dina, 2026-12-20).
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, display: "flex", transform: `translate(0px, ${SCENE_SHIFT}px) scale(${SCENE_SCALE})`, transformOrigin: `${W / 2}px ${(TOP + H) / 2}px` }}>
          {type === "groups" && <Groups n={number} />}
          {type === "shows" && <Shows n={number} />}
          {type === "venues" && <Venues n={number} />}
        </div>
      )}
      {type === "groups" && (
        <Centered top={sceneTop(1012)}>
          <OnTheRadar color={WHITE} size={Math.round(58 * SCENE_SCALE)} />
        </Centered>
      )}
      {type === "venues" && cities && <CitiesLine cities={cities} />}
      {/* Logo strip on top (Dina, 2026-12-09): purple, yellow line under it. */}
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: STRIP, background: PURPLE, display: "flex" }} />
      <div style={{ position: "absolute", left: 0, top: STRIP, width: W, height: LINE, background: YELLOW, display: "flex" }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page */}
      <img src={logo} alt="" width={340} height={158} style={{ position: "absolute", left: (W - 340) / 2, top: 12, width: 340, height: 158 }} />
      {type !== "comedians" && <SiteFooter width={W} height={SITE_BAND} size={38} />}
    </div>
  );
}
