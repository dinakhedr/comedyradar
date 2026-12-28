# Social image templates

Images for Instagram made from the database in the super admin panel
(**Social images**, `/admin/social`). Each template is a PNG drawn on the server
with `ImageResponse` from `next/og` (Satori + Resvg). Super admin only (with 2-step).

## How a template is built (follow this for new ones)

| Piece | Where |
| --- | --- |
| Drawing (JSX with inline styles, flexbox only) | `src/lib/social/<template>.tsx` |
| Text rules (name split, possessive, font auto-fit) | `src/lib/social/text.ts` (tested in `text.test.ts`) |
| Fonts, logo, photo as data URL, super admin check | `src/lib/social/server.ts` |
| Image route | `src/app/api/admin/social/<template>/[slug or showId]/route.tsx` |
| Admin page (one tab per template) | `src/app/admin/(panel)/social/page.tsx` + `src/components/admin/social-images.tsx` (Comedian feature), `social-show.tsx` (Show), `social-tour.tsx` (Tour), `social-venue-logo.tsx` (Venue logo), `social-highlight.tsx` (Highlight covers) |
| Arabic text (word order, joined letters) | `src/lib/social/arabic.ts` (tested in `arabic.test.ts`) |
| Render test (real PNG, checks the size) | `src/lib/social/render.test.ts` |

Rules for every template:
- Fonts are TTF files in `assets/fonts/` (not `public`), read with `readFile`. `next.config.ts`
  (`outputFileTracingIncludes`) ships them with the route on Vercel. Arabic letters use Lalezar
  (same rule as the website). Satori cannot lay out right-to-left text, so Arabic lines go through
  `arabic.ts`: words in screen order, each letter swapped for its joined form and drawn as its own box.
- The logo is `public/brand/logos/comedy-radar-horizontal-dark.svg`, inlined as a data URL.
- Photos are fetched on the server and passed as data URLs (JPEG, PNG or GIF, up to 6 MB, 8 s).
  If a photo is missing or fails, the template draws its placeholder instead of failing.
- Route answers 403 to anyone who is not the super admin with 2-step done.
- `?download=1` sets `Content-Disposition: attachment` and logs the download in the
  Activity log (action `generate_social_image`, through `public.admin_log_social_image`).
- Brand only: no handle, labels, pills, prices, gradients or shadows unless the template says so.
- Site address (Dina, 2026-12-20, option C): every template except the venue logo and the highlight covers ends with the
  site band from `src/lib/social/site-tag.tsx` (`SiteFooter`): full width, 116px tall on the
  1080 × 1350 posts (84px on the 1200 × 630 share card), a 6px #FFD60A line on top, #2B0B4F fill,
  and a yellow globe icon + "comedyradar.net" (Nunito 800, white, 38px; 26px on the share card)
  centred. The Comedians milestone has no band: the same tag (`SiteTag`, 38px) takes the place of
  "ON THE RADAR" in its purple floor. Room for the band: Comedian Feature CTA band 170px tall,
  116px from the bottom (root padding bottom 286); Show root padding 40/72/128; share card
  padding 40px 80px, title margin top 36. Groups, Shows and Venues milestones keep their own
  numbers below, but the whole pink scene is drawn at (1350 − 116 − 188) / (1350 − 188) = 90%,
  moved up 58px, so it sits centred between the logo strip and the band; the Venues ribbon is
  1280px wide at (−100, 728) so it still runs off both edges. These override the numbers below.

To try a template locally: `SOCIAL_OUT=/some/folder npx vitest run src/lib/social/render.test.ts`
saves the test PNGs (add `SOCIAL_PHOTO=data:image/jpeg;base64,...` for a real photo).

Ideas for later templates, same pattern: story (1080 × 1920).

---

## 1. Comedian Feature (`comedian-feature`)

Reference: `docs/social-templates/comedian-feature.png`.
Route: `GET /api/admin/social/comedian-feature/[slug]` → 1080 × 1350 PNG.
Query: `firstName` (optional override), `zoom` (1–3, default 1.4), `x` and `y` (focus point in %, 0–100, default 50 and 20),
`download=1` (file name `comedy-radar-<slug>-feature.png`).
Data: `comedians.name` (English), `slug`, `photo_url`.

**Names.** First name = `firstName` if given, else the first word of the English name.
Last name = the rest of the name (several words allowed, may be empty).

**Root:** background #2B0B4F, position relative, overflow hidden, flex column, align-items center,
padding 48px 72px 220px.

1. **Logo row:** full width, logo left-aligned, 520 × 250, object-fit contain, marginLeft −48.
2. **Radar block:** 560 × 560, marginTop −56, position relative. Inline SVG (viewBox 0 0 560 560), in order:
   - Sweep wedge: `M 280 280 L 280 4 A 276 276 0 0 1 554.9 304.1 Z`, fill #FFD60A, opacity 0.12
   - Crosshair: lines (280,0)–(280,560) and (0,280)–(560,280), stroke #F1EAFB, width 2, opacity 0.12
   - Outer ring: circle (280,280) r 227, no fill, stroke #FFD60A, width 4, opacity 0.22
   - Inner ring: r 204, stroke #FF4D8D, width 4, opacity 0.40
   - Signal dots: (425.9,106.1) r 13 #FF4D8D; (149.8,465.9) r 10 #FFD60A; (103.3,178.0) r 8 #FFD60A opacity 0.8
   - Photo: absolute at left 100, top 100, 360 × 360 circle, border 6px solid #FFD60A, photo object-fit cover.
     Framing (added 2026-11-28): the photo is drawn at 348 × zoom px square and shifted so the focus point
     (`x`, `y` in %) decides which part shows. The default (zoom 1.4, x 50, y 20) zooms in on the upper body.
     The admin page has Zoom, Left ↔ right and Up ↕ down sliders with a live preview.
     No photo: #4A1470 (Radar Plum) fill with a light person icon (#F1EAFB, opacity 0.75).
3. **Spacer** 20px.
4. **Name:** Luckiest Guy, 104px, line-height 0.92, uppercase, centred, two lines: first name #FFFFFF,
   last name #FFD60A. Auto-fit: if either line is wider than 936px (estimate: characters × 0.62 × font size),
   both lines get smaller together, down to 72px at least.
5. **Yellow CTA band:** absolute, left 0, right 0, bottom 0, height 220, background #FFD60A, padding 0 72px,
   flex row, align center, space-between, gap 32.
   - Left: Luckiest Guy 58px, line-height 1.08, uppercase, #2B0B4F, two lines: `Find {FirstName}'s shows` /
     `on our radar`. A first name ending in "s" gets only an apostrophe (`Find Abbas' shows`).
     Auto-shrink (down to 44px) if line 1 is wider than 760px.
   - Right: 112 × 112 circle, #2B0B4F, yellow arrow (`M5 12h14M13 6l6 6-6 6`, 44 × 44, stroke #FFD60A, width 2.5, round caps and joins).

**Instagram caption** (added 2026-11-28): shown under the image on `/admin/social`, editable, with **Copy caption**.
Built by `featureCaption` in `src/lib/social/text.ts`:

```
{FullName} is on the radar 📡

Every upcoming show, date and venue for {FirstName}, all in one place. New dates are added as soon as they're announced.

🔗 Find {FirstNamePossessive} shows: link in bio
{HandleLine}

#standupcomedy #comedyradar {NameTag}
```

- `{FirstName}` is the "First name for the CTA" field; `{FirstNamePossessive}` follows the same "s" rule as the image.
- `{HandleLine}` = `📸 Follow @handle` from the comedian's Instagram link; the whole line is left out when there is none.
- `{NameTag}` = `#` + the English name with only letters and digits, each word capitalised (`#TahaDesouky`).


---

## 2. Show (`show`)

(Called "Solo show" until 2026-11-30; renamed because it is also used for club shows. Old `?tab=solo` links still open it.)

Reference: `docs/social-templates/show.png`. Tab **Show** on `/admin/social` (`?tab=show&show=<id>`).
Route: `GET /api/admin/social/show/[showId]` → 1080 × 1350 PNG, super admin only (403 otherwise).
Query: `zoom` (1–3, default 1), `posX` and `posY` (which part of the poster shows, in %, 0–100, default 50 and 50),
`download=1` (file name `comedy-radar-<show-slug>-<yyyy-mm-dd>.png`, logged in the Activity log as
`generate_social_image` with template `show_post` (`solo_show` before 2026-11-30), on the main act).
Code: `src/lib/social/show-post-image.tsx` (drawing), `src/lib/social/show-post.ts` (data, dates, names, captions; tested in `show-post.test.ts`).

**Which shows.** Any show with at least one performer (declined links do not count). The **main act** (name on the
image, {FullName}, {HandleLine}, {NameTag}) is the group / comedy club when there is one (e.g. Cairo Jazz Club),
else the headliner (billing order 1). The other comedians are the **lineup** (billing order) and go in {LineupLine}. Standalone shows and tour dates. The tab lists published and sold-out shows,
upcoming by default (soonest first), with **Include past shows** to add older ones (newest first).
Search: comedian or group / club (English or Arabic), show title or tour name. Filters: country, city, date range.
Each row: date, comedian or group, show title, venue, city + flag, and a **Tour** tag for tour dates.

**Data.**
- Comedian or group English name: first word = first name (white), the rest = last name (yellow).
  No poster: the comedian's or the group's photo / logo fills the frame.
- Caption for a group: the whole name where a comedian's first name goes ("Save the date: Cairo Comedy Club live in Cairo").
- Title: the show title; if empty, the tour name.
- Free Entry (Dina, 2026-12-02, option C): a pink line under the venue rows, 46px pink ticket icon +
  "FREE ENTRY" in Luckiest Guy 40px pink (#FF4D8D), 14px above. Caption: "🆓 Free Entry" then
  "🎟 Show details: link in bio" instead of the ticket link line; with a booking link,
  one line "🆓 Free Entry, booking needed: link in bio".
- Date and time from `starts_at` in the city's time zone. Cities have no time zone yet, so every
  city uses Africa/Cairo, like the rest of the site (times are entered in Cairo time). Weekday 3 letters
  (THU), day 2 digits (03), month 3 letters (DEC), time `8:00 PM`.
- Venue name and area (`venues.area`, optional), city and country from the show's venue → city → country (the show's own city when it has no venue).
- Country ISO code: `countries.code` (already ISO 3166-1 alpha-2, so no new column).
- Poster: the show's wide poster, else its tour's (same rule as the site), else the comedian's photo,
  else a #4A1470 placeholder. Fetched on the server and passed as a data URL.
- Flag: `flag-icons` package, 4x3 set, by ISO code, as an SVG data URL (the `<svg>` gets a width and
  height added, or the renderer draws it at the wrong scale). No emoji flags.

**Root:** background #2B0B4F, padding 64px 72px 64px, flex column, overflow hidden.

**Radar background** (one SVG over the whole canvas, behind everything). Centre (900, 230), R 520,
0° = straight up, clockwise.
- Glow: circle r 520, radial gradient #4A1470 op 0.95 at 0 → #3A1060 op 0.35 at 70% → #2B0B4F op 0 at 100%.
- Sweep: `M 900 230 L 655.9 -229.1 A 520 520 0 0 1 900 -290 Z`, linear gradient #FFD60A op 0.42 → 0
  (x1 900, y1 -82 → x2 753.5, y2 -45.5, userSpaceOnUse).
- Leading edge: (900, 230)–(900, -290), #FFD60A, width 3, op 0.55.
- Crosshair: (224, 230)–(1576, 230) and (900, -446)–(900, 906), #F1EAFB, width 2, op 0.14.
- Rings: r 83.2 solid #FFD60A w3 op 0.30 · r 208 dashed "6 10" #F1EAFB w2 op 0.18 · r 322.4 solid #FFD60A w3 op 0.26 ·
  r 426.4 dashed #F1EAFB w2 op 0.14 · r 520 solid #FFD60A w3 op 0.22.
- Centre: dot r 10 #FFD60A + halo r 22 #FFD60A op 0.22.
- Signal dots (halo 2.4× the radius, op 0.22): (692.8, -17) r 11 #FF4D8D · (1269.3, 443.2) r 9 #FFD60A ·
  (780.7, 400.4) r 8 #FF4D8D · (411.4, 407.9) r 8 #FFD60A.

1. **Logo:** dark horizontal logo, 440 × 212, object-fit contain, marginLeft −41.
2. **Gap** 24px.
3. **Poster:** 936 × 522, radius 28, border 6px solid #FFD60A, covers the frame (zoom and position from the query).
   **Country badge** on the poster's bottom-right corner: right 32, half on the border and half below it
   (bottom −38.5 for the 77px badge; a CSS transform here makes the renderer clip the flag).
   Badge: #4A1470, border 3px solid #7E62A6, radius 18, padding 14px 22px, row, centred, gap 16.
   Flag 64 × 43 (the 4:3 flag, centred), radius 5, 2px rgba(241,234,251,0.25) outline.
   Country name: Luckiest Guy 30px, letter-spacing 2px, #FFFFFF, uppercase, no wrap, 2px lower. Full name.
4. **Gap** 30px.
5. **Lower section:** fills the rest, content centred vertically. One row, align stretch:
   - **Ticket stub:** width 220, #FFD60A, text #2B0B4F, radius 22, padding 22px 0, column, centred, gap 2, overflow hidden.
     Weekday Nunito 800 26px letter-spacing 4px · Day Luckiest Guy 104px line-height 1, 0.1em lower ·
     Month Nunito 800 26px letter-spacing 4px · Divider 100 × 3 #2B0B4F at 25%, margin 10px 0 8px ·
     Time Luckiest Guy 38px. Two 44 × 44 #2B0B4F notches, vertically centred, at left −22 and right −22.
   - **Perforation:** border-left 4px dashed rgba(241,234,251,0.35), margin 8px 40px.
   - **Info column** (632px wide), column, space-between, padding 6px 0:
     - Comedian name on one line: Luckiest Guy 64px, line-height 1, uppercase; first name #FFFFFF,
       last name #FFD60A. Shrinks to fit (down to 44px, estimate characters × 0.62 × size); if it still
       does not fit, first and last name go on two lines. A longer show or club name is
       split where the two lines balance, down to 30px.
     - 10px below: show title, Nunito 800 30px #F1EAFB, line-height 1.2, at most 2 lines with "…".
       An Arabic title uses Lalezar and is wrapped by an estimate (0.5 × size per character).
     - Divider: 2px, rgba(241,234,251,0.15).
     - Venue block (changed 2026-11-29, Dina): first line = pin icon 46px (stroke #FFD60A, width 2;
       `M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z` + circle cx 12 cy 9.5 r 2.5), gap 16, then the
       **venue name** in Luckiest Guy 40px #FFFFFF uppercase, one line (shrinks to 30px, then "…").
       Second line, lined up under the venue name (indent 62px), gap 4: `{Area}, {City}` in Nunito 700 26px #F1EAFB
       (`{City}` alone when the venue has no area; one line with "…"). The country is not repeated (the badge shows it).
       No venue: the city goes on the first line and the country on the second.

**Club shows** (Dina, 2026-12-23): the main act is a group ticked as a comedy club, or a group with comedians
in its lineup (not a show organiser). The info column has three lines. "Show name" picked (the start):
show name big as above, then the **club** in Luckiest Guy 40px #FFD60A uppercase, one line (shrinks to 26px), then the
**comedians** in Nunito 700 26px #F1EAFB. Club picked: club big, show title 36px (30px on two lines when long), comedians 26px. 
**All the comedians are listed**, never "+N more" (Dina, 2026-12-28; also when the show name is big on any other show,
where the names start at 800 30px). `fitLineup`: a name stays whole on its line; the text shrinks to 20px to fit;
then the poster moves up by at most 40px; then, for a very long lineup, the whole poster gets smaller (same crop, centred).
Caption: the club is only in the Follow line (its name when it has no Instagram). It is not in the lineup or the
hashtags, and the caption starts with the show name whichever name is big on the image.

No handle, prices, "get tickets" wording, labels or pills: Comedy Radar does not sell tickets.

**Instagram captions** (template buttons above the caption box; editable, **Copy caption**, character counter
out of 2,200). Built by `showPostCaption` in `src/lib/social/show-post.ts`. Same placeholders as the Comedian Feature
({FirstName}, {FullName}, {FirstNamePossessive}, {HandleLine}, {NameTag}), plus {ShowTitle}, {Weekday} (Thursday),
{Day} (3), {Month} (December), {Time} (8:00 PM), {Venue}, {City}, {Country}, {CityTag} (city in lower case with only
letters and digits: `riyadh`, `6thofoctober`) and {TourLine} (`Part of {TourName}.` for a tour date; the
whole line is left out otherwise, like {HandleLine}) and {LineupLine} (`🎤 Lineup: @hamzabahaa, @ghadasalah, …`: each
lineup comedian's Instagram handle, or their name when they have none; left out when there is no lineup).

Template 1, **New show**:

```
{FullName} is on the radar 📡

{ShowTitle}
🗓 {Weekday} {Day} {Month} · {Time}
📍 {Venue}, {City}, {Country}
{TourLine}

🎟 Show details and ticket link: link in bio
{HandleLine}
{LineupLine}

#standupcomedy #comedyradar #{CityTag}comedy {NameTag}
```

Template 2, **Save the date**:

```
Save the date: {FirstName} live in {City} 🎤

{ShowTitle} · {Weekday} {Day} {Month}, {Time} at {Venue}.
{TourLine}

Tag the friend you're going with 👇

🎟 Show details and ticket link: link in bio
{HandleLine}
{LineupLine}

#standupcomedy #comedyradar #{CityTag}comedy {NameTag}
```

---

## 3. Venue logo (`venue-logo`)

A square logo for a venue that has no logo of its own (Dina, 2026-12-06: option B2, the straight ticket).
Tab **Venue logo** (`/admin/social?tab=venue`). Nothing is read from the database: Dina types the
venue name, picks the city (or "No city"), and can change the name size. Download the PNG, then upload
it as the venue's logo in Venues (the website adds the rounded corners and shadow, "Clean" style).

- Size 1080 × 1080. Background Laugh Pink #FF4D8D.
- Ticket: Spotlight Yellow #FFD60A, x 86, y 227, 908 × 626, corners 60, a pink half circle (r 72)
  cut into the middle of each side.
- Name: Radar Purple #2B0B4F, Luckiest Guy capitals (Arabic in Lalezar), centred in the box
  x 204, y 290, 672 × 363, line height 1.05, whole words per line, at most 4 lines.
  Auto size: the biggest size up to 170px where the whole name fits (widths of Luckiest Guy
  capitals are in `venue-logo.ts`). The slider sets 40 to 220px; a name that needs more than
  4 lines at that size ends with "…".
- Stub: a dashed purple line (45% opacity) at y 690, then the city in Nunito 800, 56px, capitals,
  letter spacing 10, with a small purple star on each side, centred on y 760. No city: line only.
- Route `/api/admin/social/venue-logo?name=&city=&size=&download=1`. Not logged in the Activity
  log (it is not about a saved venue).
- Code: `src/lib/social/venue-logo.ts` (layout, tested in `venue-logo.test.ts` with real PNG renders),
  `venue-logo-image.tsx` (drawing).


---

## 4. Milestones (`milestone`)

![Milestone cards](social-templates/milestones.png)

A post that celebrates a number (Dina, 2026-12-09, after 13 rounds of mockups in project files
`milestones/`). Tab **Milestones** (`/admin/social?tab=milestone&type=…`). Pick the type; the number
starts from the website's count and can be changed (e.g. "100+", "1,000", "1K+": digits, comma,
dot, K and a final +, at most 6 characters). Venues also has the number of cities (empty hides it).

Counts (`getMilestoneCounts`): published comedians; published groups and clubs, **not** show
organisers; public shows (published + sold out) **including past ones**; published venues and the
number of different cities they are in.

All four: 1080 × 1350, Laugh Pink #FF4D8D background, a Radar Purple strip on top (0–180) with an
8px Spotlight Yellow line under it and the horizontal dark logo centred (340 × 158 at y 12). Never
the logo at the bottom or in a corner (Dina rejected those). Numbers in Luckiest Guy: 430px (Groups
420px) up to 3 characters, smaller for longer numbers so they fit (`milestoneNumberSize`), kept on
the same centre. "ON THE RADAR" = Luckiest Guy 58px with radar waves on both sides.

1. **Comedians — Spotlight stage**: purple striped curtains, yellow spotlight from a lamp, number in
   purple with a deep pink drop, "COMEDIANS" 124px, mic on a yellow pool, purple stage with
   "ON THE RADAR" in yellow.
2. **Groups & Clubs — Speech bubbles**: big purple bubble (with deep pink shadow) holding the yellow
   number, small yellow "HAHA" and white "LOL" bubbles, "GROUPS & CLUBS" 120px, white "ON THE RADAR".
3. **Shows — Ticket**: yellow ticket turned −7° with a purple shadow, "★ LIVE COMEDY ★" in deep pink
   (not "Admit one"), number in purple, "ON THE RADAR" down the stub, "SHOWS" on a purple strip turned 3°.
   Satori misplaces SVG/images inside a turned box, so the stars and waves are part of the ticket SVG.
4. **Venues — Radar**: purple radar screen with yellow ring, pink sweep and map pins, yellow 3D number,
   yellow "VENUES" ribbon turned −5°, pink pin + "23 CITIES" in white (no "in", no waves).

Captions (`milestoneCaption`), not Egypt-only (we list shows abroad too):

```
🎤 {n} comedians are now on Comedy Radar!            (Groups: 💬 {n} comedy groups and clubs are now on Comedy Radar!)
                                                      (Shows: 🎟 {n} comedy shows listed on Comedy Radar so far!)
                                                      (Venues: 📍 {n} comedy venues in {cities} cities are now on Comedy Radar!)
{one line about the type}

{question or thank-you line}
👉 {call to action}: link in bio

#standupcomedy #comedyradar {two type tags}
```

- Route `/api/admin/social/milestone?type=&n=&cities=&download=1`, super admin only. Nothing is
  saved or logged. Code: `src/lib/social/milestone.ts` (tested in `milestone.test.ts`),
  `milestone-image.tsx` (drawing, real renders in `milestone-render.test.ts`),
  `src/components/admin/social-milestone.tsx` (tab).

---

## 5. Tour announcement (`tour`)

A post that announces a tour with its dates, city and country (Dina, 2026-12-21; mockups on the
design canvas, page "[Admin] Social images"). Tab **Tour**
(`/admin/social?tab=tour&tour=…&design=a|b|c`): pick a tour, tick the dates (all are ticked at
first, **Select all** ticks or unticks them), pick a design, download the PNG, copy the caption.

All three designs are live on purpose, so Dina can compare them with real tours. Remove the ones
she does not keep.

Dates (`toTourPost`): the upcoming published and sold-out shows of a published tour, in Cairo time.
Two shows on the same day in the same city are one date. One image fits up to 24 dates
(`TOUR_MAX_DATES`); with more ticked the tab asks to untick some.

All 1080 × 1350 with the site band (116px). Photo = the comedian's or group's photo (plain plum
when there is none), framed with the Zoom / Left ↔ right / Up ↕ down sliders; it starts at 15% from
the top. Text and rows get smaller as dates are added (`layoutA`, `layoutB`, `layoutC`); names use
real Luckiest Guy letter widths, on 2 or 3 lines beside the photo (`stackName`).

- **A. Date tickets** (`a`): logo left, yellow "ON TOUR" right, a yellow-framed plum box with the
  name and the photo fading in from the right, then a small ticket per date (yellow date stub, city,
  flag + country): 1 column up to 3 dates, 2 up to 12, 3 after that.
- **B. Big ticket** (`b`): logo on top, one yellow ticket with the photo (rounded, 8px purple frame;
  `?frame=0` = rounded only) and the name, a dashed tear line with two notches, then a row per date;
  2 columns past 12 dates.
- **C. Big photo** (`c`): purple strip with the logo and an 8px yellow line, a big photo fading into
  the purple, the name over it, the tour name between two pink lines, then the dates in a centred
  grid of 2, 3 or 4 columns.

Caption (`tourPostCaption`); the Follow line is left out without an Instagram link:

```
{Name} is going on tour 📡

🎤 {Tour name}
🗓 {day} {Month} · {City}, {Country}      (one line per ticked date, "(sold out)" when it is)

🎟 All dates and ticket links: link in bio
📸 Follow {@handle}

#standupcomedy #comedyradar #comedytour {NameTag}
```

- Route `/api/admin/social/tour/[tourId]?design=&dates=id,id&frame=&zoom=&posX=&posY=&download=1`,
  super admin only. Downloads are logged as template `tour_post_a`, `_b` or `_c`.
- Code: `src/lib/social/tour-post.ts` (tested in `tour-post.test.ts`), `tour-post-image.tsx`
  (drawing, real renders in `tour-post-render.test.ts`), `src/components/admin/social-tour.tsx` (tab).

---

## 6. Highlight covers (`highlight`)

The cover of a month's Instagram highlight (Dina, 2026-12-22; mockups on the design canvas, page
"[Admin] Social images"). Tab **Highlight covers** (`/admin/social?tab=highlight`): choose the year
from a dropdown (last year to two years ahead) and the month; it opens on the current month in
Cairo. Month only: the Tour and Comedians covers are fixed PNG files, not made here.

- 1080 × 1080, no logo and no site band. Top half Spotlight Yellow with the month (JAN) in Radar
  Purple, bottom half Radar Purple with the year in Spotlight Yellow. Luckiest Guy, month up to
  350px, year up to 330px, at most 700px wide so nothing touches Instagram's circle.
- The middle of each word is 229px from the line between the halves (the visual middle of a half
  circle). Dina rejected the exact middle of the half (270px): it looks pushed to the edge.
- Route `/api/admin/social/highlight?month=1..12&year=&download=1`, super admin only. Nothing is
  saved or logged. Code: `src/lib/social/highlight.ts` and `highlight-image.tsx` (tested with real
  renders in `highlight.test.ts`), `src/components/admin/social-highlight.tsx` (tab).
