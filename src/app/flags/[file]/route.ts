import { readFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Country flag pictures for the website: /flags/sy.svg. Served from the
 * flag-icons package (same set as the social images), so every phone shows
 * the same flag, including the new Syrian flag that some Android emoji lack.
 */
export async function GET(_request: Request, ctx: RouteContext<"/flags/[file]">) {
  const { file } = await ctx.params;
  const code = /^([a-z]{2})\.svg$/.exec(file.toLowerCase())?.[1];
  const svg = code
    ? await readFile(join(process.cwd(), "node_modules/flag-icons/flags/4x3", `${code}.svg`)).catch(() => null)
    : null;
  if (!svg) return new Response("Not found", { status: 404, headers: { "cache-control": "public, max-age=300" } });
  return new Response(new Uint8Array(svg), {
    headers: {
      "content-type": "image/svg+xml",
      "cache-control": "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400",
    },
  });
}
