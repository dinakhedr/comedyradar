import type { Metadata } from "next";
import Link from "next/link";
import { KeepWithLastWord, VerifiedHeaderMark } from "@/components/verified/verified-seal";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/badge";
import { NewsletterBand } from "@/components/newsletter-band";
import { IconLink } from "@/components/icon-link";
import { FacebookIcon, GlobeIcon, InstagramIcon } from "@/components/icons";
import { ShareButton } from "@/components/share-button";
import { FavouriteButton } from "@/components/favourites/favourite-button";
import { ShowCard } from "@/components/show-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ClaimPageBox } from "@/components/claim-page-box";
import { isClaimedPage } from "@/lib/data/claimed";
import { VenueLogo, venuePlace } from "@/components/venue-logo";
import { getRenamedVenueSlug, getVenue, type VenueDetail } from "@/lib/data/venue";
import { getPastShows, type PastFor } from "@/lib/data/past-shows";
import { PastShowsSection } from "@/components/past-shows-section";
import { SITE_URL } from "@/lib/site";
import { backupImage, detailOpenGraph, nameWithArabic, fitTitle, clipText } from "@/lib/seo";
import { pageNow } from "@/lib/page-clock";

const container = "mx-auto max-w-[1280px] px-[18px] md:px-8";
const h2 = "font-display text-[26px] md:text-[36px]";
const web = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

export async function generateMetadata({ params }: PageProps<"/venues/[slug]">): Promise<Metadata> {
  const v = await venueOrRedirect((await params).slug);
  if (!v) return { title: "Venue not found" };
  // About 60 characters with " | Comedy Radar" (2026-12-24): the area and Arabic name go first when space is short.
  const full = nameWithArabic(v.name, v.name_ar);
  const place = venuePlace(v.area, v.city.name);
  const title = fitTitle(
    `${full}, ${place}: comedy shows`,
    `${full}, ${v.city.name}: comedy shows`,
    `${v.name}, ${place}: comedy shows`,
    `${v.name}, ${v.city.name}: comedy shows`,
    `${v.name}: comedy shows`,
    v.name,
  );
  const description = clipText(
    `Upcoming stand-up comedy shows at ${full} in ${place}: dates, showtimes, directions and ticket links, all in one place on Comedy Radar.`,
  );
  return {
    title,
    description,
    alternates: { canonical: `/venues/${v.slug}` },
    openGraph: detailOpenGraph(`/venues/${v.slug}`, title, description, backupImage("venue", v.slug, v.name)),
  };
}

/** The venue, or a permanent redirect when `slug` is its address from before a rename. */
async function venueOrRedirect(slug: string): Promise<VenueDetail | null> {
  const v = await getVenue(slug);
  if (v) return v;
  const now = await getRenamedVenueSlug(slug);
  if (now) permanentRedirect(`/venues/${now}`);
  return null;
}

/** Venue page: where it is, its links, and every show there. */
export default function VenuePage({ params, searchParams }: PageProps<"/venues/[slug]">) {
  return (
    <>
      <SiteHeader />
      <main>
        <Suspense
          fallback={
            <div className={`${container} pb-14`} aria-hidden="true">
              <div className="h-[260px] rounded-[28px] bg-radar-plum" />
            </div>
          }
        >
          <VenueContent params={params} searchParams={searchParams} />
        </Suspense>
        <NewsletterBand />
      </main>
      <SiteFooter city={params.then(async (p) => (await getVenue(p.slug))?.city.slug ?? null)} />
    </>
  );
}

function jsonLd(v: VenueDetail) {
  const sameAs = [v.website, v.instagram_url, v.facebook_url].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Place",
    name: v.name,
    ...(v.name_ar ? { alternateName: v.name_ar } : {}),
    url: `${SITE_URL}/venues/${v.slug}`,
    address: {
      "@type": "PostalAddress",
      ...(v.address ? { streetAddress: v.address } : {}),
      addressLocality: venuePlace(v.area, v.city.name),
      addressCountry: v.city.country_code,
    },
    ...(web(v.map_url) ? { hasMap: v.map_url } : {}),
    ...(v.logo_url ? { logo: v.logo_url, image: v.logo_url } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

async function VenueContent({
  params,
  searchParams,
}: {
  params: PageProps<"/venues/[slug]">["params"];
  searchParams: PageProps<"/venues/[slug]">["searchParams"];
}) {
  const { slug } = await params;
  const v = await venueOrRedirect(slug);
  if (!v) notFound();
  const pastOf: PastFor = { kind: "venue", slug: v.slug };
  const past = await getPastShows(pastOf, false);
  const claimed = await isClaimedPage("venue", v.id);
  const now = await pageNow();
  const directions = web(v.map_url);
  const links = [
    { label: "Website", href: web(v.website), Icon: GlobeIcon },
    { label: "Instagram", href: web(v.instagram_url), Icon: InstagramIcon },
    { label: "Facebook", href: web(v.facebook_url), Icon: FacebookIcon },
  ].filter((l) => !!l.href);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(v)).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className={`${container} pt-1 pb-3 text-[13px] text-lavender-text md:pt-2 md:pb-5 md:text-small`}>
        <Link href="/" className="hover:text-white">
          Home
        </Link>{" "}
        <span aria-hidden="true">›</span>{" "}
        <Link href="/venues" className="hover:text-white">
          Venues
        </Link>{" "}
        <span aria-hidden="true">›</span> <span className="font-bold text-white">{v.name}</span>
      </nav>

      <section className={`${container} pb-8 md:pb-10`}>
        <div className="flex flex-col gap-5 rounded-[22px] bg-radar-plum p-5 md:flex-row md:items-center md:gap-8 md:rounded-[28px] md:p-9">
          {v.logo_url && <VenueLogo src={v.logo_url} name={v.name} eager className="w-[120px] md:w-[180px]" />}
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="pink" size="md">
                Venue
              </Badge>
              <Badge tone="purple" size="md">
                {venuePlace(v.area, v.city.name)}, {v.city.country_name}
              </Badge>
            </div>
            <h1 className="font-display text-[40px] leading-none md:text-[60px]">
              {/* Seal right after the last word, nudged up to the middle of the capitals (Dina, 2026-12-19). */}
              <KeepWithLastWord text={v.name}>
                <VerifiedHeaderMark kind="venue" slug={v.slug} size={30} className="ml-2.5 -translate-y-[0.12em] align-middle md:ml-4" iconClassName="h-[30px] w-[30px] md:h-11 md:w-11" />
              </KeepWithLastWord>
            </h1>
            {v.address && <p className="text-base text-lavender md:text-lg">{v.address}</p>}
            <div className="flex flex-wrap items-center gap-2.5">
              {directions && (
                <a
                  href={directions}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-button bg-spotlight-yellow px-4 text-sm font-extrabold text-radar-purple hover:bg-white sm:w-auto"
                >
                  Get directions
                </a>
              )}
              {links.map(({ label, href, Icon }) => (
                <IconLink key={label} href={href!} label={`${v.name} ${label === "Website" ? "website" : `on ${label}`}`}>
                  <Icon />
                </IconLink>
              ))}
              <FavouriteButton kind="venue" id={v.id} name={v.name} />
              <ShareButton title={v.name} url={`${SITE_URL}/venues/${v.slug}`} label={`Share ${v.name}`} />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="shows-title" className={`${container} flex flex-col gap-4 pb-10 md:gap-5 md:pb-14`}>
        <h2 id="shows-title" className={h2}>
          Upcoming <span className="text-spotlight-yellow">shows</span>
        </h2>
        {v.shows.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:gap-5">
            {v.shows.map((s) => (
              <ShowCard key={s.id} show={s} now={now} />
            ))}
          </div>
        ) : (
          <p className="rounded-card bg-radar-plum p-5 text-base text-lavender-text md:p-6 md:text-lg">
            <span className="font-extrabold text-white">No dates on the radar yet.</span> New shows at this venue will appear here as soon as they are announced.
          </p>
        )}
      </section>

      {/* Past shows as ENDED cards, like the comedian and group pages (Dina, 2026-12-09). */}
      <PastShowsSection
        of={pastOf}
        preview={past}
        searchParams={searchParams}
        path={`/venues/${v.slug}`}
        className={container}
        headingClass={h2}
        now={now}
      />

      {!claimed && (
        <ClaimPageBox kind="venue" slug={v.slug} className={`${container} pb-10 md:pb-14`} />
      )}
    </>
  );
}
