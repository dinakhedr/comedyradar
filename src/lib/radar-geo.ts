/**
 * Where On tour's radar puts each city (homepage v3, "Radar from Cairo", Dina 2026-12-12).
 * The database keeps no coordinates, so the cities in use are listed here by name.
 * A city that is missing gets no dot on the radar; its tour row still shows.
 */

type Geo = { lat: number; lon: number; country: string };

const CITIES: Record<string, Geo> = {
  "abu dhabi": { lat: 24.45, lon: 54.38, country: "AE" },
  dubai: { lat: 25.2, lon: 55.27, country: "AE" },
  vienna: { lat: 48.21, lon: 16.37, country: "AT" },
  manama: { lat: 26.23, lon: 50.59, country: "BH" },
  geneva: { lat: 46.2, lon: 6.14, country: "CH" },
  berlin: { lat: 52.52, lon: 13.4, country: "DE" },
  algiers: { lat: 36.75, lon: 3.06, country: "DZ" },
  alexandria: { lat: 31.2, lon: 29.92, country: "EG" },
  cairo: { lat: 30.04, lon: 31.24, country: "EG" },
  "el gouna": { lat: 27.39, lon: 33.68, country: "EG" },
  giza: { lat: 30.01, lon: 31.21, country: "EG" },
  mansoura: { lat: 31.04, lon: 31.38, country: "EG" },
  "north coast": { lat: 30.83, lon: 28.95, country: "EG" },
  zagazig: { lat: 30.59, lon: 31.5, country: "EG" },
  madrid: { lat: 40.42, lon: -3.7, country: "ES" },
  paris: { lat: 48.86, lon: 2.35, country: "FR" },
  london: { lat: 51.51, lon: -0.13, country: "GB" },
  manchester: { lat: 53.48, lon: -2.24, country: "GB" },
  baghdad: { lat: 33.31, lon: 44.36, country: "IQ" },
  erbil: { lat: 36.19, lon: 44.01, country: "IQ" },
  rome: { lat: 41.9, lon: 12.5, country: "IT" },
  amman: { lat: 31.95, lon: 35.93, country: "JO" },
  "kuwait city": { lat: 29.37, lon: 47.98, country: "KW" },
  "al fidar": { lat: 34.17, lon: 35.65, country: "LB" },
  beirut: { lat: 33.89, lon: 35.5, country: "LB" },
  saida: { lat: 33.56, lon: 35.37, country: "LB" },
  tripoli: { lat: 34.44, lon: 35.83, country: "LB" },
  casablanca: { lat: 33.57, lon: -7.59, country: "MA" },
  marrakech: { lat: 31.63, lon: -8.01, country: "MA" },
  rabat: { lat: 34.02, lon: -6.84, country: "MA" },
  tanger: { lat: 35.76, lon: -5.83, country: "MA" },
  amsterdam: { lat: 52.37, lon: 4.9, country: "NL" },
  doha: { lat: 25.29, lon: 51.53, country: "QA" },
  jeddah: { lat: 21.49, lon: 39.19, country: "SA" },
  riyadh: { lat: 24.71, lon: 46.68, country: "SA" },
  gothenburg: { lat: 57.71, lon: 11.97, country: "SE" },
  malmö: { lat: 55.6, lon: 13.0, country: "SE" },
  stockholm: { lat: 59.33, lon: 18.07, country: "SE" },
  aleppo: { lat: 36.2, lon: 37.13, country: "SY" },
  damascus: { lat: 33.51, lon: 36.29, country: "SY" },
  hama: { lat: 35.13, lon: 36.75, country: "SY" },
  homs: { lat: 34.73, lon: 36.72, country: "SY" },
  suwayda: { lat: 32.71, lon: 36.57, country: "SY" },
  istanbul: { lat: 41.01, lon: 28.98, country: "TR" },
  sfax: { lat: 34.74, lon: 10.76, country: "TN" },
  tunis: { lat: 36.81, lon: 10.18, country: "TN" },
  "los angeles": { lat: 34.05, lon: -118.24, country: "US" },
  "new york": { lat: 40.71, lon: -74.01, country: "US" },
};

/**
 * Where a country's dot goes when none of its show cities is listed above (Dina,
 * 2026-12-18: every country with an upcoming show is on the radar). Capital or
 * main city of each country.
 */
const COUNTRIES: Record<string, { lat: number; lon: number }> = {
  AE: { lat: 25.2, lon: 55.27 }, AT: { lat: 48.21, lon: 16.37 }, AU: { lat: -33.87, lon: 151.21 },
  BE: { lat: 50.85, lon: 4.35 }, BH: { lat: 26.23, lon: 50.59 }, CA: { lat: 43.65, lon: -79.38 },
  CH: { lat: 47.37, lon: 8.54 }, CY: { lat: 34.68, lon: 33.04 }, CZ: { lat: 50.08, lon: 14.44 },
  DE: { lat: 52.52, lon: 13.4 }, DK: { lat: 55.68, lon: 12.57 }, DZ: { lat: 36.75, lon: 3.06 },
  ES: { lat: 40.42, lon: -3.7 }, FI: { lat: 60.17, lon: 24.94 }, FR: { lat: 48.86, lon: 2.35 },
  GB: { lat: 51.51, lon: -0.13 }, GR: { lat: 37.98, lon: 23.73 }, HU: { lat: 47.5, lon: 19.04 },
  IE: { lat: 53.35, lon: -6.26 }, IN: { lat: 28.61, lon: 77.21 }, IQ: { lat: 33.31, lon: 44.36 },
  IT: { lat: 41.9, lon: 12.5 }, JO: { lat: 31.95, lon: 35.93 }, KW: { lat: 29.37, lon: 47.98 },
  LB: { lat: 33.89, lon: 35.5 }, LY: { lat: 32.89, lon: 13.19 }, MA: { lat: 33.57, lon: -7.59 },
  MT: { lat: 35.9, lon: 14.51 }, MY: { lat: 3.14, lon: 101.69 }, NL: { lat: 52.37, lon: 4.9 },
  NO: { lat: 59.91, lon: 10.75 }, OM: { lat: 23.59, lon: 58.41 }, PL: { lat: 52.23, lon: 21.01 },
  PS: { lat: 31.9, lon: 35.2 }, PT: { lat: 38.72, lon: -9.14 }, QA: { lat: 25.29, lon: 51.53 },
  RO: { lat: 44.43, lon: 26.1 }, SA: { lat: 24.71, lon: 46.68 }, SD: { lat: 15.5, lon: 32.56 },
  SE: { lat: 59.33, lon: 18.07 }, SY: { lat: 33.51, lon: 36.29 }, TN: { lat: 36.81, lon: 10.18 },
  TR: { lat: 41.01, lon: 28.98 }, US: { lat: 40.71, lon: -74.01 }, YE: { lat: 15.37, lon: 44.19 },
};

/** A country's fallback place, or null when it isn't listed. */
export function countryGeo(code: string): Geo | null {
  const c = COUNTRIES[code.toUpperCase()];
  return c ? { ...c, country: code.toUpperCase() } : null;
}

const HOME = CITIES.cairo;
const RAD = Math.PI / 180;

export function cityGeo(name: string | null | undefined): Geo | null {
  if (!name) return null;
  return CITIES[name.trim().toLowerCase().replace(/[-_]+/g, " ")] ?? null;
}

/**
 * A city's place on the radar, Cairo in the middle and north at the top:
 * left and top as percentages of the radar, and the bearing in degrees
 * (the sweep reaches it at bearing / 360 of a turn). Far cities sit on the rim.
 */
export function radarPoint(geo: Geo): { left: number; top: number; bearing: number } {
  const [la1, lo1, la2, lo2] = [HOME.lat * RAD, HOME.lon * RAD, geo.lat * RAD, geo.lon * RAD];
  const dLat = la2 - la1;
  const dLon = lo2 - lo1;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
  const y = Math.sin(dLon) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLon);
  const bearing = ((Math.atan2(y, x) / RAD) + 360) % 360;
  // Radar of radius 280: 40 from the middle at Cairo, the rim at about 3,700 km.
  const r = Math.min(40 + 215 * Math.sqrt(km / 3700), 255);
  const left = ((280 + r * Math.sin(bearing * RAD)) / 560) * 100;
  const top = ((280 - r * Math.cos(bearing * RAD)) / 560) * 100;
  return { left, top, bearing };
}
