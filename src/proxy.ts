import { type NextRequest } from "next/server";
import { cityCanonicalLinkHeader, comediansCanonicalLinkHeader } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const response = await updateSession(request);
  // City pages, filtered or not, name the plain city page as their main address for Google.
  // The All comedians list: page 2 onward names itself, any other filter names /comedians.
  const { pathname, searchParams } = request.nextUrl;
  const link = cityCanonicalLinkHeader(pathname, SITE_URL) ?? comediansCanonicalLinkHeader(pathname, searchParams, SITE_URL);
  if (link && response.status < 300) response.headers.set("Link", link);
  return response;
}

export const config = {
  matcher: [
    // Everything except static files and images.
    "/((?!_next/static|_next/image|favicon.ico|brand/|og/|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)",
  ],
};
