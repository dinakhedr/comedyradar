import { NextResponse, type NextRequest } from "next/server";
import { getCities } from "@/lib/data/home";

/**
 * Near me on the What's on page: sends the visitor to the shows of their city,
 * using the rough city and country Vercel reads from their connection (no location
 * prompt). A city with shows on the site opens its city page; otherwise the shows of
 * their country; otherwise the shows page as it opens (Egypt).
 */
export async function GET(request: NextRequest) {
  const decode = (v: string | null) => {
    try {
      return v ? decodeURIComponent(v).trim().toLowerCase() : "";
    } catch {
      return "";
    }
  };
  const city = decode(request.headers.get("x-vercel-ip-city"));
  const country = decode(request.headers.get("x-vercel-ip-country")).toUpperCase();
  const cities = await getCities();
  const slugOf = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  let target = "/shows";
  const match = city ? cities.find((c) => c.name.toLowerCase() === city || c.slug === slugOf(city)) : undefined;
  if (match) target = `/shows/city/${match.slug}`;
  else if (/^[A-Z]{2}$/.test(country) && cities.some((c) => c.country_code === country)) target = `/shows?in=${country.toLowerCase()}`;

  return NextResponse.redirect(new URL(target, request.url), 307);
}
