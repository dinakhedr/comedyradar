import { SearchIcon } from "../icons";

/**
 * Hero: "Your next laugh is on the radar" and the line under it, centred, on every screen
 * (Dina, 2026-12-09, option 2). The search bar and the filter pills moved down to Coming up.
 */
export function Hero() {
  return (
    <section className="mx-auto max-w-[1280px] px-[18px] pt-4 pb-6 text-center md:px-8 md:pt-9 md:pb-9">
      <h1 className="pt-1 font-display text-[36px] leading-[1.02] md:pt-1.5 md:text-display-xl">
        Your next <span className="text-spotlight-yellow">laugh</span> is on the radar
      </h1>
      <p className="mx-auto mt-2.5 max-w-[320px] text-[15.5px] leading-snug text-lavender/90 md:mt-3 md:max-w-[760px] md:text-xl">
        Every stand-up show in Egypt and our comedians on tour, in one place.
      </p>
    </section>
  );
}

/** The site search box (spec 5.2), shown above the Coming up filters. */
export function HomeSearch() {
  return (
    <form
      action="/search"
      role="search"
      className="flex w-full gap-1.5 rounded-[14px] bg-white p-[5px] md:gap-2 md:rounded-2xl md:p-1.5"
    >
      <label htmlFor="hero-search" className="sr-only">
        Search shows, comedians, groups or venues
      </label>
      <input
        id="hero-search"
        name="q"
        type="search"
        placeholder="Search a comedian, group, show or venue"
        className="min-w-0 flex-1 rounded-[10px] px-3 py-3 text-base text-radar-purple placeholder:text-radar-purple/60 md:px-4 md:py-3.5 md:text-[17px]"
      />
      <button
        type="submit"
        aria-label="Scan the radar"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-radar-purple text-spotlight-yellow hover:bg-radar-plum md:h-auto md:w-auto md:rounded-button md:px-7 md:py-3.5 md:text-base md:font-extrabold"
      >
        <SearchIcon className="md:hidden" />
        <span className="hidden md:inline">Scan the radar</span>
      </button>
    </form>
  );
}
