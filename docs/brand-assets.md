# Comedy Radar — Brand Assets

Brand reference for building the website. Full source: *Comedy Radar — Brand Guidelines* (claude.ai artifact, owned by Dina) — export the logo and icon SVG files from it into `public/brand/`.

## Platform
- **Name:** Comedy Radar · **Tagline:** If it's live and it's funny, it's on the radar.
- **Coverage zones:** Local Range (shows in the country), Outbound Range (its comedians on tour), Inbound Range (visiting comedians). Launch market: Egypt.
- **Radar vocabulary:** On the Radar (upcoming), New Signal (new show), Strong Signal (trending), Fading Signal (last tickets), Track (follow), Within Range (near you), New Territory (new country), Spotlight (featured carousel).
- **Contact:** comedyradarnetwork@gmail.com · Instagram **@comedy_radar** (only social account). English only at launch. Domain on hold.

## Logo
- Wordmark: **COMEDY** stacked above **RADAR**, Luckiest Guy, uppercase.
- Dark version (primary): white COMEDY, yellow RADAR on Radar Purple.
- Light version: purple COMEDY, deep pink (#E63E7A) RADAR on white.
- Icon: retro stage microphone with "volume" waves on both sides growing longer outward.
- Icon alone → inside a Spotlight Yellow rounded square (corner 24%), purple mic, purple / pink / purple waves (app icon, favicon, Instagram profile picture).
- Icon with the wordmark → no square. Waves on dark: yellow, pink, pink 55%. On light: pink, purple, yellow.

## Colors (Electric Laugh)
| Name | HEX | Role |
|---|---|---|
| Radar Purple | #2B0B4F | Primary background, text on light |
| Spotlight Yellow | #FFD60A | Accent, primary buttons, RADAR on dark |
| Laugh Pink | #FF4D8D | Waves, tags, badges |
| Laugh Pink Deep | #E63E7A | RADAR on light (24px+ text only) |
| Radar Plum | #4A1470 | Cards and panels on purple |
| Plum Deep | #3D1470 | Image placeholders, tour bands |
| Plum Line | #5A2A86 | Outlines of secondary buttons and chips |
| Stage Black | #121212 | Alternative dark background, admin sidebar |
| Lavender | #F1EAFB | Light background (creator dashboard) |
| Lavender Text | #CDBEE6 | Secondary text on purple |
| Club Teal | #2EC4B6 | CLUB tag and ring for comedy clubs (Radar Purple text). Only for clubs. |
| Organiser Orange | #FF8C42 | ORGANISER tag and ring for show organisers (production houses, venues that put on shows), Radar Purple text. Only for organisers. |
| White | #FFFFFF | Text on dark, cards on light |

Rules: never yellow text on white; never white text on yellow. Proportions about 60% purple, 25% white/lavender, 10% yellow, 5% pink.

## Typography
- Display: **Luckiest Guy** — uppercase, short headlines only.
- Text: **Nunito** 400 / 700 / 800.
- Scale (px): display-xl 64 · display-lg 48 · display-md 32 · heading 22 · body 16 · small 14 · label 13.

## Shapes and patterns
- Radius: cards 20px (Spotlight 28px), buttons 12px, chips fully rounded.
- Public site: purple base, Radar Plum cards, yellow primary buttons with purple text, pill filter chips, yellow newsletter band.
- Creator dashboard: lavender background, white cards, purple sidebar with yellow active item.
- Admin panel: Stage Black sidebar, pink "SUPER ADMIN" label, yellow active item, white "ADMIN PANEL" top bar.
- Primary CTA "Get tickets"; tour cards "View tour"; sold out "Join waitlist". No prices on cards (show page only).
- Social posts: purple background with faint radar waves, logo top left, one big headline with one yellow line, photo in a rounded frame, one yellow call to action.

## Link and share buttons (public pages)

- Website, Instagram, Facebook, TikTok, YouTube, WhatsApp and Share are **square outline icon buttons** (44 × 44, plum border, yellow on hover) with a hover name and a screen-reader label. Only real actions with words stay as text buttons (Get directions, Add to calendar, See all dates).
- In code: `IconLink` / `ICON_BTN` in `src/components/icon-link.tsx`, `ShareButton`, `SocialLinks`; icons in `src/components/icons.tsx`.
- Podcast listen links (comedian pages) are **app tiles**: each platform's own app icon in a 48 × 48 rounded square (44 × 44 on phones), with the platform name on hover and "Listen on …" as the screen-reader label; yellow ring on hover and focus. In code: `PodcastTile` in `src/components/podcast-tile.tsx`; the Anghami tile is `public/brand/platforms/anghami.png`.
- Venue logos: square, "Clean" style (rounded corners, soft shadow, no frame), `VenueLogo` in `src/components/venue-logo.tsx`.

## Messages (success and error)
Decided by Dina, 2026-11-26. Success and error messages are never shown in a pill, banner or coloured box.
- Plain bold text (Nunito 700, 16px; 14–15px inside small forms) with a small line icon on the left, right under the page title or under the form that caused it.
- Success: green #157A3F with a tick icon.
- Error: red #D12A1F with a circled "!" icon.
- Both pass contrast on white and Lavender. Not for use on Radar Purple.
- Pills stay only for status tags (see "Status" below).
- They disappear by themselves: success after about 4 seconds, errors after about 8 (longer messages stay a bit longer). Notes that describe the page itself (e.g. a suspended account) stay.
- Buttons that save, delete or change something show a small spinner and are greyed out while they work (`SubmitButton` in `src/components/submit-button.tsx`). Edit icons that open a page show the spinner while it loads (`LinkPending`).
- In code: `SuccessNote` and `ErrorNote` in `src/components/status-note.tsx`; forms use `FormMessage`.

## Status (pills and icons)
Decided by Dina, 2026-11-26. One set of status colours across the admin panel and the creator dashboard.
- Pills are for status only, and only in tables and grids. Compact lists (e.g. admin Venues) use small round status icons instead, with the name on hover.
- Published: green #157A3F with white text; icon = green circle with a white tick. Also used for Live, Verified, Approved, Accepted.
- Pending: Spotlight Yellow with purple text; icon = yellow circle with a clock. Also used for In review, Waiting.
- Draft: light grey #ECEAF0 with a dashed grey #A39CB3 border; icon = dashed grey circle with dots.
- Archived: white with a grey #A39CB3 outline; icon = white circle with a grey archive box. Also used for Expired.
- Rejected: red #D12A1F with white text; icon = red circle with a white X. Also used for Declined, Not approved.
- Shows only: Sold out = purple, Cancelled = pink.
- In code: `StatusPill`, `StatusIcon` and `ShowStatusPill` in `src/components/status.tsx`; colours in `src/lib/status.ts`. Never set status colours by hand on a page.

## Design references
*Comedy Radar — Design Canvas* (claude.ai artifact), page "Website pages": row 1 public pages, row 2 creator dashboard, row 3 super admin panel, row 4 supporting and system pages. Each page's content is described in the specs.
