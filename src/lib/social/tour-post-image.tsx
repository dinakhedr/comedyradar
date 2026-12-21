/**
 * Tour announcement Instagram templates (1080 × 1350), drawn with next/og: three
 * designs of the same post. Every value comes from docs/social-templates.md
 * (template 5): change both together. Satori only understands flexbox and inline styles.
 */
import type { CSSProperties, ReactNode } from "react";
import { hasArabic, isRtl, wrapLines } from "./arabic";
import { Line } from "./show-post-image";
import { coverPlacement, showDateParts, type PosterFrame } from "./show-post";
import { SiteFooter } from "./site-tag";
import { DEFAULT_TOUR_FRAME, fitBody, fitDisplay, layoutA, layoutB, layoutC, stackName, type TourDesign, type TourPostDate } from "./tour-post";

const PURPLE = "#2B0B4F";
const YELLOW = "#FFD60A";
const PINK = "#FF4D8D";
const PLUM = "#4A1470";
const LAVENDER = "#F1EAFB";

export type TourPostInput = {
  design: TourDesign;
  /** The comedian or group. */
  name: string;
  tour: string;
  dates: TourPostDate[];
  /** The performer's photo as a data URL with its size, or null (plain plum). */
  photo: { src: string; size: { width: number; height: number } | null } | null;
  /** Flag SVGs as data URLs, by country code. */
  flags: Record<string, string | null>;
  /** The dark horizontal logo SVG without its purple square (it sits on the radar), as a data URL. */
  logo: string;
  frame?: PosterFrame;
  /** Design B: purple frame around the photo (Dina, 2026-12-21); false = rounded edges only. */
  photoFrame?: boolean;
};

const display = (size: number, extra: CSSProperties = {}): CSSProperties => ({
  display: "flex",
  fontFamily: "Luckiest Guy",
  fontWeight: 400,
  fontSize: size,
  lineHeight: 1,
  textTransform: "uppercase",
  whiteSpace: "nowrap",
  // Luckiest Guy sits high in its line box.
  position: "relative",
  top: Math.round(size * 0.08),
  ...extra,
});
const body = (size: number, weight: 700 | 800, extra: CSSProperties = {}): CSSProperties => ({ display: "flex", fontFamily: "Nunito", fontWeight: weight, fontSize: size, whiteSpace: "nowrap", ...extra });

function Radar({ cx, cy }: { cx: number; cy: number }) {
  return (
    <svg width="1080" height="1350" viewBox="0 0 1080 1350" style={{ position: "absolute", left: 0, top: 0 }}>
      <circle cx={cx} cy={cy} r="520" fill="#3A1060" opacity="0.55" />
      <path d={`M ${cx} ${cy} L ${cx - 244.1} ${cy - 459.1} A 520 520 0 0 1 ${cx} ${cy - 520} Z`} fill={YELLOW} opacity="0.14" />
      <circle cx={cx} cy={cy} r="208" fill="none" stroke={LAVENDER} strokeWidth="2" strokeDasharray="6 10" opacity="0.18" />
      <circle cx={cx} cy={cy} r="322" fill="none" stroke={YELLOW} strokeWidth="3" opacity="0.26" />
      <circle cx={cx} cy={cy} r="426" fill="none" stroke={LAVENDER} strokeWidth="2" strokeDasharray="6 10" opacity="0.14" />
      <circle cx={cx} cy={cy} r="520" fill="none" stroke={YELLOW} strokeWidth="3" opacity="0.22" />
    </svg>
  );
}

function Logo({ src, width, style }: { src: string; width: number; style?: CSSProperties }) {
  const height = Math.round((width * 230) / 495);
  // eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page
  return <img src={src} alt="" width={width} height={height} style={{ width, height, flexShrink: 0, ...style }} />;
}

/** The photo drawn to cover a w × h box, zoomed and moved. */
function Photo({ photo, w, h, frame }: { photo: TourPostInput["photo"]; w: number; h: number; frame: PosterFrame }) {
  if (!photo) return null;
  const p = coverPlacement(w, h, photo.size, frame);
  // eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page
  return <img src={photo.src} alt="" width={p.width} height={p.height} style={{ position: "absolute", left: p.left, top: p.top, width: p.width, height: p.height }} />;
}

function Flag({ src, height }: { src: string | null | undefined; height: number }) {
  if (!src) return null;
  const width = Math.round((height * 4) / 3);
  // eslint-disable-next-line @next/next/no-img-element -- drawn by next/og, not a web page
  return <img src={src} alt="" width={width} height={height} style={{ width, height, borderRadius: 4, flexShrink: 0 }} />;
}

/** The tour name: up to `maxLines` lines, Arabic drawn word by word (see arabic.ts). */
function TourName({ text, size, width, maxLines, color, center }: { text: string; size: number; width: number; maxLines: number; color: string; center?: boolean }) {
  const lines = wrapLines(text, width, size, hasArabic(text) ? 0.48 : 0.54, maxLines);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: center ? "center" : "flex-start", color, fontSize: size, lineHeight: 1.2, fontFamily: "Nunito", fontWeight: 800 }}>
      {lines.map((l, i) => (hasArabic(l) ? <Line key={i} text={l} family="Nunito" weight={800} size={size} maxWidth={width} rtl={isRtl(text)} /> : <div key={i} style={body(size, 800)}>{l}</div>))}
    </div>
  );
}

const day = (d: TourPostDate) => {
  const p = showDateParts(d.startsAt);
  return { d: p.day2, m: p.monthShort };
};

function Root({ children }: { children: ReactNode }) {
  return (
    <div style={{ width: 1080, height: 1350, display: "flex", position: "relative", overflow: "hidden", background: PURPLE, color: "#FFFFFF" }}>
      {children}
      <SiteFooter width={1080} height={116} size={38} />
    </div>
  );
}

function DesignA({ name, tour, dates, photo, flags, logo, frame }: Required<TourPostInput>) {
  const n = dates.length;
  const l = layoutA(n);
  const nameLines = n <= 8 ? 3 : 2;
  const nm = stackName(name, 118, 420, l.photoH - 12 - nameLines * 41 - 34);
  const h = l.photoH - 12;
  return (
    <Root>
      <Radar cx={900} cy={230} />
      <div style={{ position: "absolute", left: 72, top: 30, width: 936, height: 1174, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 124, flexShrink: 0 }}>
          <Logo src={logo} width={290} style={{ marginLeft: -24 }} />
          <div style={display(72, { color: YELLOW })}>On tour</div>
        </div>
        <div style={{ display: "flex", position: "relative", flexShrink: 0, marginTop: 10, width: 936, height: l.photoH, borderRadius: 28, border: `6px solid ${YELLOW}`, background: PLUM, overflow: "hidden" }}>
          <div style={{ display: "flex", position: "absolute", left: 324, top: 0, width: 600, height: h, overflow: "hidden" }}>
            <Photo photo={photo} w={600} h={h} frame={frame} />
            <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: 600, height: h, background: "linear-gradient(90deg, #4A1470 0%, rgba(74,20,112,0) 38%)" }} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", position: "absolute", left: 40, top: 0, width: 440, height: h }}>
            {nm.lines.map((x, i) => (
              <div key={i} style={display(nm.size, { color: x.first ? "#FFFFFF" : YELLOW })}>
                {x.text}
              </div>
            ))}
            <div style={{ display: "flex", marginTop: 14 }}>
              <TourName text={tour} size={34} width={420} maxLines={nameLines} color="#FFFFFF" />
            </div>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 24, width: 940, gap: l.gap }}>
          {dates.map((x, i) => {
            const d = day(x);
            // The last ticket of an odd list takes the whole row.
            const wide = l.cols === 2 && n % 2 === 1 && i === n - 1;
            const textW = wide ? l.textW + 936 - l.cell : l.textW;
            const countrySize = fitBody(x.country, l.country, textW - (x.countryCode ? Math.round(l.country * 1.4) + 9 : 0));
            return (
              <div key={x.id} style={{ display: "flex", width: wide ? 936 : l.cell, height: l.row, borderRadius: 18, background: PLUM, overflow: "hidden" }}>
                <div style={{ display: "flex", flexDirection: l.stubRow ? "row" : "column", alignItems: "center", justifyContent: "center", gap: l.stubRow ? 8 : l.dense ? 4 : 6, width: l.stub, flexShrink: 0, background: YELLOW, color: PURPLE }}>
                  <div style={display(l.day)}>{d.d}</div>
                  <div style={body(l.month, 800, { letterSpacing: 1, lineHeight: 1 })}>{d.m}</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: l.tight ? 4 : 8, paddingLeft: l.pad }}>
                  <div style={display(fitDisplay(x.city, l.city, 16, textW))}>{x.city}</div>
                  {x.country && (
                    <div style={{ display: "flex", alignItems: "center", gap: 9, color: LAVENDER }}>
                      <Flag src={flags[x.countryCode]} height={Math.round(l.country * 1.05)} />
                      <div style={body(countrySize, 700, { lineHeight: 1.15 })}>{x.country}</div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Root>
  );
}

function DesignB({ name, tour, dates, photo, flags, logo, frame, photoFrame }: Required<TourPostInput>) {
  const n = dates.length;
  const l = layoutB(n);
  const nameLines = n <= 8 ? 3 : 2;
  const nm = stackName(name, 118, l.nameW, l.photoH - nameLines * 41 - 14);
  const border = photoFrame ? 8 : 0;
  const line = "2px solid rgba(43,11,79,0.18)";
  const notch = (left: number) => <div style={{ display: "flex", position: "absolute", left, top: 4, width: 48, height: 48, borderRadius: 24, background: PURPLE }} />;
  return (
    <Root>
      <Radar cx={540} cy={560} />
      <div style={{ position: "absolute", left: 0, top: 14, width: 1080, display: "flex", justifyContent: "center" }}>
        <Logo src={logo} width={290} />
      </div>
      <div style={{ position: "absolute", left: 60, top: 158, width: 960, height: 1046, borderRadius: 36, background: YELLOW, color: PURPLE, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", height: l.top, flexShrink: 0, padding: "32px 0 6px 36px" }}>
          <div style={{ display: "flex", position: "relative", width: l.photoW, height: l.photoH, flexShrink: 0, borderRadius: 30, ...(border ? { border: `${border}px solid ${PURPLE}` } : {}), background: PLUM, overflow: "hidden" }}>
            <Photo photo={photo} w={l.photoW - border * 2} h={l.photoH - border * 2} frame={frame} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 40 }}>
            {nm.lines.map((x, i) => (
              <div key={i} style={display(nm.size)}>
                {x.text}
              </div>
            ))}
            <div style={{ display: "flex", marginTop: 14 }}>
              <TourName text={tour} size={34} width={l.nameW} maxLines={nameLines} color={PURPLE} />
            </div>
          </div>
        </div>
        <div style={{ display: "flex", position: "relative", width: 960, height: 56, flexShrink: 0 }}>
          {notch(-24)}
          {notch(936)}
          <svg width="872" height="5" viewBox="0 0 872 5" style={{ position: "absolute", left: 44, top: 26 }}>
            <line x1="0" y1="2.5" x2="872" y2="2.5" stroke={PURPLE} strokeWidth="5" strokeDasharray="14 8" opacity="0.45" />
          </svg>
        </div>
        <div style={{ display: "flex", flex: 1, flexWrap: "wrap", alignContent: "center", columnGap: 44, padding: "0 44px 18px", width: 960 }}>
          {dates.map((x, i) => {
            const d = day(x);
            if (l.dense)
              return (
                <div key={x.id} style={{ display: "flex", alignItems: "center", width: 414, height: l.row, borderBottom: line }}>
                  <div style={display(31, { width: 126, flexShrink: 0 })}>{`${d.d} ${d.m}`}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <div style={display(fitDisplay(x.city, 29, 14, 286))}>{x.city}</div>
                    {x.country && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <Flag src={flags[x.countryCode]} height={18} />
                        <div style={body(18, 800, { lineHeight: 1.1 })}>{x.country}</div>
                      </div>
                    )}
                  </div>
                </div>
              );
            const countryW = Math.ceil([...x.country].length * 0.56 * l.country) + Math.round(l.country * 1.45) + 12;
            return (
              <div key={x.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: 872, height: l.row, ...(i === n - 1 ? {} : { borderBottom: line }) }}>
                <div style={{ display: "flex", alignItems: "center" }}>
                  <div style={display(l.text, { width: l.dateW + 24, flexShrink: 0 })}>{`${d.d} ${d.m}`}</div>
                  <div style={display(fitDisplay(x.city, l.text, 18, 872 - l.dateW - 48 - countryW))}>{x.city}</div>
                </div>
                {x.country && (
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={body(l.country, 800, { lineHeight: 1 })}>{x.country}</div>
                    <Flag src={flags[x.countryCode]} height={Math.round(l.country * 1.09)} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Root>
  );
}

function DesignC({ name, tour, dates, photo, flags, logo, frame }: Required<TourPostInput>) {
  const l = layoutC(dates.length);
  const { first, last } = stackName(name, 100, 10_000, 1000).lines.reduce((a, x) => (x.first ? { ...a, first: x.text } : { ...a, last: `${a.last} ${x.text}`.trim() }), { first: "", last: "" });
  const size = fitDisplay(name, l.name, 36, 940);
  const fill: CSSProperties = { display: "flex", position: "absolute", left: 0, top: 0, width: l.photoW, height: l.photoH };
  const arabic = hasArabic(tour);
  const tourSize = arabic ? 36 : Math.max(24, fitBody(tour, 36, 860));
  const rule = <div style={{ display: "flex", flex: 1, height: 4, borderRadius: 2, background: PINK }} />;
  return (
    <Root>
      <div style={{ display: "flex", position: "absolute", left: (1080 - l.photoW) / 2, top: 136, width: l.photoW, height: l.photoH, overflow: "hidden", background: PLUM }}>
        <Photo photo={photo} w={l.photoW} h={l.photoH} frame={frame} />
        {l.photoW < 1080 && <div style={{ ...fill, background: "linear-gradient(90deg, #2B0B4F 0%, rgba(43,11,79,0) 24%, rgba(43,11,79,0) 76%, #2B0B4F 100%)" }} />}
        <div style={{ ...fill, background: "linear-gradient(180deg, rgba(43,11,79,0) 58%, rgba(43,11,79,0.72) 82%, #2B0B4F 100%)" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", position: "absolute", left: 0, top: 0, width: 1080, height: 136, background: PURPLE, borderBottom: `8px solid ${YELLOW}` }}>
        <Logo src={logo} width={270} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "flex-end", position: "absolute", left: 60, top: 136, width: 960, height: 1066 }}>
        <div style={{ display: "flex", justifyContent: "center", gap: Math.round(size * 0.2) }}>
          <div style={display(size, { textShadow: "0 5px 0 rgba(43,11,79,0.9)" })}>{first}</div>
          {last && <div style={display(size, { color: YELLOW, textShadow: "0 5px 0 rgba(43,11,79,0.9)" })}>{last}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 14 }}>
          {rule}
          <TourName text={tour} size={tourSize} width={arabic ? 860 : 900} maxLines={1} color="#FFFFFF" center />
          {rule}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 18, rowGap: l.gap, marginTop: l.top, marginBottom: 14 }}>
          {dates.map((x) => {
            const d = day(x);
            return (
              <div key={x.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: l.lineGap, width: l.cell }}>
                <div style={display(l.date, { color: YELLOW })}>{`${d.d} ${d.m}`}</div>
                <div style={{ display: "flex", alignItems: "center", height: l.city }}>
                  <div style={display(fitDisplay(x.city, l.city, 14, l.cell))}>{x.city}</div>
                </div>
                {x.country && (
                  <div style={{ display: "flex", alignItems: "center", gap: 10, color: LAVENDER, marginTop: 3 }}>
                    <Flag src={flags[x.countryCode]} height={Math.round(l.country * 1.05)} />
                    <div style={body(fitBody(x.country, l.country, l.cell - Math.round(l.country * 1.4) - 10), 700, { lineHeight: 1.1 })}>{x.country}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </Root>
  );
}

const DESIGNS = { a: DesignA, b: DesignB, c: DesignC };

export function TourPostImage(input: TourPostInput) {
  const Design = DESIGNS[input.design];
  return <Design {...input} frame={input.frame ?? DEFAULT_TOUR_FRAME} photoFrame={input.photoFrame ?? true} />;
}
