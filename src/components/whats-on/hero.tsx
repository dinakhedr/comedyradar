import { InstagramIcon } from "../icons";
import { ShareButton } from "../share-button";
import { SITE_URL } from "@/lib/site";

const SHARE_BTN =
  "inline-flex h-11 w-11 items-center justify-center rounded-full border border-plum-line bg-radar-plum/70 text-white hover:border-spotlight-yellow hover:text-spotlight-yellow focus-visible:border-spotlight-yellow";

/** Photo, name, line and @comedy_radar, with Share at the top right. No Follow button: people come here from Instagram. */
export function WhatsOnHero() {
  return (
    <div className="relative">
      <div className="absolute top-3.5 right-4">
        <ShareButton title="Comedy Radar: what's on" url={`${SITE_URL}/whats-on`} label="Share this page" className={SHARE_BTN} />
      </div>
      <header className="flex items-center gap-4 px-[22px] pt-10 pb-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/icons/comedy-radar-app-icon.svg"
          alt="Comedy Radar"
          width={84}
          height={84}
          className="h-[84px] w-[84px] shrink-0 rounded-full border-[3px] border-spotlight-yellow bg-spotlight-yellow"
        />
        <div className="flex min-w-0 flex-col items-start gap-1">
          <h1 className="font-display text-[28px] leading-none uppercase tracking-[0.03em]">
            Comedy <span className="text-spotlight-yellow">Radar</span>
          </h1>
          <p className="text-small text-lavender">Your next laugh is on the radar</p>
          <a
            href="https://instagram.com/comedy_radar"
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center gap-1.5 text-small font-extrabold hover:text-spotlight-yellow"
          >
            <InstagramIcon size={18} className="text-spotlight-yellow" />
            @comedy_radar
          </a>
        </div>
      </header>
    </div>
  );
}
