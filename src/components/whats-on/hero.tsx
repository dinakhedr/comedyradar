import Link from "next/link";
import { GlobeIcon } from "../icons";

/**
 * Photo, name and line, with the name and line centred beside the logo (Dina, 2026-12-20).
 * No Instagram link or Share: people come here from Instagram. The globe at the top
 * right opens the full website.
 */
export function WhatsOnHero() {
  return (
    <div className="relative">
      <Link
        href="/"
        aria-label="Visit comedyradar.net"
        title="Visit comedyradar.net"
        className="absolute top-3.5 right-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-plum-line bg-radar-plum/70 text-white hover:border-spotlight-yellow hover:text-spotlight-yellow focus-visible:border-spotlight-yellow"
      >
        <GlobeIcon size={20} />
      </Link>
      <header className="flex items-center gap-4 px-[22px] pt-10 pb-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/icons/comedy-radar-app-icon.svg"
          alt="Comedy Radar"
          width={84}
          height={84}
          className="h-[84px] w-[84px] shrink-0 rounded-full border-[3px] border-spotlight-yellow bg-spotlight-yellow"
        />
        <div className="flex min-w-0 flex-col justify-center gap-1.5 pr-12">
          <h1 className="font-display text-[28px] leading-none uppercase tracking-[0.03em]">
            Comedy <span className="text-spotlight-yellow">Radar</span>
          </h1>
          <p className="text-small text-lavender">Your next laugh is on the radar</p>
        </div>
      </header>
    </div>
  );
}
