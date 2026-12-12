import { getHomeSettings, getSpotlight } from "@/lib/data/home";
import { showHref } from "@/lib/show-display";
import { SpotlightStage } from "./spotlight-stage";

/** Spotlight band: only the shows picked in Admin > Spotlight; none picked, no section. */
export async function RadarSpotlight() {
  const settings = await getHomeSettings();
  const slides = await getSpotlight(settings.spotlightSlides);
  if (slides.length === 0) return null;
  return (
    <section className="rh-spot" aria-roledescription="carousel" aria-label="Spotlight shows">
      <div className="rh-spot-rings" aria-hidden="true">
        <span style={{ width: 1100, height: 1100 }} />
        <span style={{ width: 760, height: 760 }} />
      </div>
      <SpotlightStage
        seconds={settings.spotlightAutoadvanceSeconds}
        slides={slides.map(({ show }) => ({ id: show.id, href: showHref(show), title: show.title, poster: show.poster_url }))}
      />
    </section>
  );
}
