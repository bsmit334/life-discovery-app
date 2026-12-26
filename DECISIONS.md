# Decision log

Format: date · decision · why · reversible? Items marked **OPEN** need the founder.

## Made in this build (Dec 20, 2026)
1. **Stack: Next.js (App Router) + TypeScript + Postgres.** Locally the database is PGlite (Postgres in WASM, nothing to install); online it's Supabase Postgres. One SQL code path for both. *(Updated Dec 20: replaced the original local JSON file when moving online.)*
2. **Auth: email + password, scrypt hashes, http-only session cookie.** Minimal personal data (name, email). Hosted pilot should switch to Supabase Auth or magic links. Reversible.
3. **Authorization lives in the service layer**, not in pages/routes: every user-data function takes the acting user's id and checks ownership. Board items owned by someone else return "not found" (no existence leak). Mirrors future Postgres row-level security.
4. **Media: free Unsplash photos for demo listings** (Unsplash License allows free use without permission; loaded from images.unsplash.com, so an internet connection is needed; offline, cards fall back to a coloured tile). Photos illustrate the *kind* of activity and do not show the fictional businesses. No video yet: vendor costs and Instagram/Facebook embed terms are unverified. Business submissions may include a photo URL they own.
11. **Visual design (Dec 20, after founder feedback): Pinterest-inspired, not copied.** White canvas, masonry photo grid, rounded image cards, search bar + topic pills, hover actions on desktop and a small action row on mobile, boards with photo-collage covers. Own accent colour (orange) and placeholder logo; no Pinterest branding.
5. **Exploration: 1 in 4 feed cards is a "surprise".** This is a starting hypothesis from the brief, not a founder decision; constant `EXPLORATION_EVERY` in `lib/recommend.ts`.
6. **Want to try auto-adds to the Life Board; Interested does not** (it's a signal; Save is separate). Interpretation of the brief; easy to change.
7. **No feed limit**; the feed ends naturally when content runs out with a prompt to the board.
8. **Business submissions require a rights checkbox and stay `pending` until an admin approves.** No general user posting.
9. **Distress safeguard:** a keyword check on reflections shows Canadian crisis resources (9-8-8, 911). Not diagnostic; reviewed copy needed before a real pilot.
10. **Brand name: Lively** (founder decision, Dec 20). Replaced the placeholder "Firsts". Logo from the founder's artwork, cut to transparent PNGs in `public/brand/`; app icons in `app/icon.png`, `app/apple-icon.png`. Accent colour forest green #164A3A, lime #C5DC58.

12. **Hosting (Dec 20, founder approved "host it online"):** private GitHub repo → Vercel Hobby (free) → Supabase free project `life-discovery-pilot` in ca-central-1 (Canada). The app connects as a limited `app_server` role; RLS on every table with no public policies. Kept our own email/password auth rather than Supabase Auth, because Supabase's built-in email sender is heavily rate-limited on the free plan (would block sign-ups during a pilot). Revisit with magic links + a real email provider later.
13. **Native iPhone app deferred.** Testers add the site to their home screen first (installable web app since Dec 21: manifest, Apple tags, launch screens in public/splash, notch-safe bars, install tip on phones, offline page via public/sw.js which only handles page loads that fail); App Store (needs US$99/yr Apple account and a native-feeling build) after the pilot validates.

## OPEN: founder decisions needed
- **Custom domain** (optional, ~CAD 15–25/yr) instead of the free vercel.app link.
- **Video strategy**: native uploads (Mux/Cloudflare Stream cost) vs. official embeds (verify current Meta/TikTok terms) vs. photos only for pilot 1.
- **Onboarding length**: interests, a ready-made board, one plan (see #26). Test whether more questions improve relevance.
- **Ranking mix**: relevance vs. novelty ratio; whether price fit should be a hard filter.
- **Age policy**: app assumes 18+. Minors need separate privacy/safety design.
- **Crisis resources copy**: confirm wording and local London/Western resources.
- **Employment/IP**: brief notes reviewing outside-business and IP provisions; keep this project on personal devices/accounts.
- **Competitive research** before any uniqueness claims (Meetup, etc.).

## 14. Social layer: public profiles, Reels, follows (Dec 20, 2026, Brenden's request)
Instagram-style profiles, photo/video posts, follows, likes and an archive. Posts go live immediately
(like Instagram); anyone can report a post and curators can hide it from the admin page. Life Boards,
journeys and reflections stay private. Saving a post puts it on your own board.
**Open question:** should posts by new accounts be reviewed before they appear, given the 18–30 audience?

## 15. Real London places replace most fictional demo content (Dec 20, 2026, Brenden's request)
61 real places (courts, gyms, markets, venues, clubs, day trips) in lib/london.ts, researched from
OpenStreetMap (ODbL, attributed) and each venue's own site or London Tourism. No scraping of social media.
Seven fictional activities that duplicated a real place are hidden. Photos on real places are
illustrative Unsplash stock, labelled as such. Prices/hours are general; the app links to the venue.

## 16. Map and "near me"
Leaflet with free OpenStreetMap tiles (CARTO now needs an API key). Fine for a small pilot; move to a
hosted tile provider before a wide launch. "Near me" uses the browser's location, which never leaves the
device; if it's off, we fall back to downtown London.

## 17. Analytics and a recommender that learns from behaviour (Dec 20, 2026, Brenden's request)
**Analytics** are first-party only: an `events` table in our own database (supabase/004_events.sql). Recorded:
cards shown in the feed, details opened, interested / want to try / not for me, saved, planned, tried,
reflections, and taps on website/booking/directions links, plus which kind of pick (familiar, adjacent,
surprise) the card was. **Not** recorded: IP address, device/browser, location, search text. Events are
deleted with the account and by "Reset my recommendations", included in "Download my data", and purged
after 180 days. The admin page shows the brief's measures: active and returning testers, week-to-week
return, shown → opened → saved → planned → tried, whether surprises/adjacent picks land, how many people
tried something outside their sign-up interests, and results by area. Demo and admin accounts are excluded.

**Recommendations** (lib/recommend.ts), still explainable, every card says why:
- Learns from what people *do*, not just taps: first open of a page (small), save, plan, link taps, reflections.
- Three kinds of picks: familiar; **adjacent** (every 3rd card: "Because you tried X", "Goes with X, which you're
  doing now", or shares a theme with an interest); **surprise** (an area not explored yet).
- Surprise rate **adapts per person**: default 1 in 4; after 8+ surprises shown it moves between 1 in 3 (they
  engage with new things) and 1 in 6 (they keep skipping them).
- Cards shown 3+ times without any reaction ease back so the feed stays fresh; no more than two of the same
  area in a row near the top.
**Deliberately not done (brief: no exploitative engagement):** no streaks, infinite feed, push notifications,
fear-of-missing-out prompts or optimising for time-in-app. Success = people actually trying things.
**OPEN:** the weights and rates are starting guesses; review them with the admin numbers after 2–4 weeks.

## 18. London master list and What's on (Dec 20, 2026, Brenden's request)
- The researched master list (project files `research/london-master-list.xlsx`) is in the app: 76 more real places
  (`mst_*`, each with its source and a verification label; unconfirmed ones say so on the card), 189 OpenStreetMap
  listings (`osm_*`, a few a day in the feed), 426 hobby, collecting, craft, skill and nightlife ideas (`idea_*`),
  30 annual festivals (`fest_*`) and a new **Nights out** category. The careers tab was left to the Careers hub.
- **What's on** (`/events`): dated events and promotions from three sources: the researched list (136 events),
  official feeds fetched daily (Ticketmaster Discovery API, Eventbrite organizers, .ics calendars, RSS, and schema.org
  event data on an organizer's own page only where robots.txt allows) and member posts.
- **Member posts go live right away** (Brenden chose this over admin approval). Anyone can report an event or a note;
  admins hide it from Admin → What's on. Limits: 10 posts a day and 20 notes an hour per person.
- Members can RSVP (going / maybe) and add their own touches to any event: tips, "go together" meetups, deals and links.
- Same show from two sources (same day, same title) is listed once.
- **Not done:** no scraping of social media or of sites without a published feed; no paid data services.

## 19. Career types, roadmaps and "design your life" on the Life Board (Dec 20, 2026, Brenden's request)
50 careers, 30 of them with specific types (19 kinds of doctor, 14 of lawyer, 14 investment banking groups,
nursing, engineering disciplines and more), Ontario schools and ways to break in (co-op, internships, entry jobs).
Content stays static in lib/careers (no wages or fees stated; official links). A plan is a roadmap of phases:
explore, get qualified, break in, your chosen type, level up. Plans and goals are saved to the account
(supabase/007_plans_goals.sql: career_plans, life_goals), private to the user, included in data export and
deleted with the account. Until 007 is applied online, plans stay on the device and goals show a "switching on
soon" note instead of failing. Plans made on a device before this move to the account automatically.

## 20. Trust basics, landing page and pilot survey (Dec 20, 2026, Brenden's request)
- **18+ only.** Signup asks for date of birth plus a checkbox for the Terms and Privacy Policy. The date is checked on
  the server and never stored; we keep only "confirmed 18+ at" and which terms version was accepted (user_trust).
- **Privacy Policy (/privacy) and Terms (/terms)** are plain-language drafts marked "not yet reviewed by a lawyer".
  Written for PIPEDA and Ontario law. Contact email and operator name come from CONTACT_EMAIL / OPERATOR_NAME.
- **Email confirmation is a nudge, not a wall:** a banner on Home until confirmed (only once email is switched on), so
  nobody is locked out during the pilot. Accounts that existed before migration 009 count as confirmed.
- **Password reset:** one-time link, 60 minutes, only a SHA-256 hash stored, max 3 links an hour, same answer whether
  or not the email has an account, signs out all other sessions. Links use APP_URL / the Vercel production address,
  never the request Host header.
- **Email provider:** free tier only. Brevo (300/day, no domain needed) recommended; Resend supported if a domain is
  bought later. Without a key, the app works and simply doesn't send. One module, lib/email.ts, shared with reminders.
- **Pilot survey:** "How would you feel if you could no longer use Lively?" (the standard product/market fit question,
  40% "very disappointed" is the usual bar), usefulness 1-5, and "has it helped you try something new?", plus two
  optional comments. Asked on Home after 3 days or a first logged first, then monthly; "Later" snoozes it a week;
  always available at /feedback (linked from Settings). Admin Analytics shows totals per tester's latest answer and
  comments without names. Included in data export and deleted with the account.
- **Landing page** at / for logged-out visitors: how it works, what you'll find (live counts), privacy promises, footer.

## 21. The Life Board as the centerpiece (Dec 20, 2026, Brenden's request)
The board is the place people come back to, so it leads with a big cover (a photo you pick, or a collage of
your board), your board's name, and progress (saved, planning, tried). Three layouts (mood board collage,
pinned prints, even grid) and six themes (Lively, Paper, Sage, Cork, Forest, Night). You can drag tiles to
reorder, change tile sizes, and pick any tile's photo from Lively's photo library, a link, or your own upload.
Collections group saves by theme with Pinterest-style covers; "Up next" counts down to planned dates; tried
items get a lime "Tried" stamp and land in Tried moments with your rating and note. The look is one private
row per user (supabase/010_board_styles.sql: board_styles, a cleaned JSON style), included in data export and
deleted with the account. Until 010 is applied online, the look is kept on the device instead of failing.
Boards stay private; sharing lives in the separate friends work.
## 22. Friends, gentle reminders, business dashboard and "My first" cards (Dec 20, 2026, Brenden's request)
- **Friends = people who follow each other.** Only friends (or members of the same shared board) can invite you,
  so nobody gets invites from strangers. Everyone else joins with a plan's or board's private invite link
  (logged-out people log in or sign up and land back on the plan).
- **Plans with friends** (`/plan/[id]`): from any idea ("Invite friends") or from scratch on `/friends`. Who's in,
  maybe, can't make it. Only the person who made it can change the day; a new day notifies everyone.
- **Shared boards** (`/shared/[id]`): a board a few friends fill together, "I'm keen" votes, "Make it a plan"
  (invites whoever is keen). People with the link see the name and members, not the ideas, until they join.
  These are separate from the private Life Board, which stays private.
- **Reminders, gentle by design:** one reminder the day before a plan (personal or with friends, one per plan
  date), and "your weekend picks" once a week (Thursday to Saturday, from your own feed plus What's on). No
  streaks, no "we miss you". Each kind can be switched off in Settings; **email is opt-in** (off by default, every
  email links to the switch). Daily Vercel Cron `/api/cron/reminders` (9 a.m. London in winter) plus a fallback
  that creates anything due when someone opens the app. Email uses the shared `lib/email.ts` (Brevo or Resend
  free tier) and silently stays in-app until a key is set. Web push was left out for now (iPhone only supports it
  for home-screen apps); it can be added later with free self-generated VAPID keys.
- **Business dashboard** (`/business`): claim an existing listing, which an admin approves (Admin > Business
  claims shows whether the email matches the place's website domain). Then post up to 5 live deals (shown at the
  top of the listing) and upload clips (posts tagged to the listing, so they show there and in Reels). Stats are
  totals only (views, saves, plans, link taps, likes), never who.
- **"My first ___" card:** after a reflection rated 3+ (or from Journey), offer an editable card. Nothing is
  stored or public until the person taps Make my card. The card shows the label, date and city, and their first
  name only if they tick the box. Public page `/f/[id]` and a 1080 x 1350 image for sharing; the owner can delete it.
- All new tables are in `supabase/008_friends_reminders_business.sql`, included in data export and deleted with the
  account. Until 008 is applied online, each feature says it isn't switched on yet instead of failing.


## 23. Toronto, the second city (Dec 20, 2026, Brenden's request)
- **One app, a city switcher.** The top bar has a London / Toronto picker. The choice is a browsing cookie
  (`lively_city`), not an account setting, so it needs no database change and works before sign-in.
- **City comes from the id.** Every Toronto listing and event id starts with `tor_`. London content keeps its old
  prefixes. Recipes, workouts, career and big-trip guides and most demo ideas show in both cities
  (`lib/cities.ts`). No migration was needed.
- **Data source.** OpenStreetMap's bulk API (Overpass) was down and Nominatim rate-limited bulk lookups, so Toronto's
  places to eat, gyms and venues come from **Overture Maps Foundation open data** (free, CDLA-Permissive-2.0 /
  Apache-2.0, release 2026-12-16), filtered to City of Toronto addresses with high confidence and a website or
  phone. Chains are left out of the food list. Each listing keeps its Overture id (`src`). Neighbourhood names are
  Overture's neighbourhood points that have a Wikidata entry.
- **Hand-picked places** (`lib/data/toronto/places.json`) were checked against each venue's own site and matched to
  Overture for coordinates. Day trips from Toronto are in `lib/toronto/trips.ts` and include GO and VIA options.
- **Events:** member posts made while browsing Toronto are Toronto events. A Toronto Ticketmaster source
  (`src_tor_ticketmaster`) runs when TICKETMASTER_API_KEY is set.

## 24. Instagram-style posting (Dec 21, 2026, Brenden's request)
Brenden asked for posting to work more like Instagram. The create flow at /new (the "+" in the top bar) now goes:
choose Post or Reel, pick files (drag and drop works on desktop), Crop, Filters / Edit, then the caption screen with
Add location, Paid partnership and the rights checkbox, and Share.
- A post is up to 10 photos (a swipeable carousel) or one video, in Portrait 4:5, Square 1:1 or Landscape 16:9.
  A reel is one video, always 9:16. Mixing a video with photos is refused, as before only your own uploads count.
- Photos: the crop, zoom and filter are baked into a 1080 px JPEG in the browser before upload, so every screen
  shows the same thing. Browsers without canvas filters (older Safari) save the filter as a setting instead.
- Videos keep the original file (no re-encoding in the browser, which is slow and unreliable on phones). The framing,
  filter and trim are saved with the post (posts.slides, supabase/013) and applied when it plays. The full file can
  still be downloaded by someone determined; trim is for presentation, not for hiding footage.
- Filters have our own names (Bright, Warm, Golden, Forest, Mono...), not Instagram's.
- Guardrails unchanged: rights confirmation required, Paid partnership label, report and takedown.

## 22. Vision-board looks, your own words, and more than one board

Brenden (Dec 22) wanted the Life Board to feel like a real vision board, with your own stuff on it, and separate boards such as a personal one and one the public can see. He picked "all of it" from the mockups.
- Four one-tap looks (Vision collage, Scrapbook, Magazine cover, After dark) are presets of theme + layout + font, so people can still mix their own.
- Your own words and photos are "cards" stored in the board's style JSON (no new table), max 60 per board, cleaned server-side.
- Extra boards live in `life_boards` (migration 020). Your personal board is unchanged and keeps its own sharing setting (private by default). Extra boards are private when created. A board only lists ids of your own saves; visitors see titles, photos and your words, never notes, dates, goals or Journey. Private boards are never shown on profiles, and guests never see any board.

## 25. Opt-in phone alerts (Dec 22, 2026, Brenden's request)
Replaces "no push notifications" in #17 and "web push was left out" in #22. The rules from those sections still hold.
- **Off until someone taps Turn on** (Settings, or a one-time offer on Notifications and plan pages). The browser's
  permission box only ever appears from that tap. On iPhone it works only from the Home Screen app, so Safari shows
  the install steps instead.
- **Three kinds, each with a switch:** messages; plans and friends going out; the Friday picks. Reactions, comments,
  stories, matches, message requests and recaps never buzz a phone.
- **Limits:** quiet 11 p.m. to 8 a.m. except messages; one alert per chat per 10 minutes until it's opened; at most two
  "friend is going" alerts a day. Everything still shows in the app.
- **Privacy:** an alert names the sender but never shows the message. "I'm going" tells friends only, 20 seconds
  after the tap, and only if the plan still exists and isn't "Only me". Each device is tied to its login, so logging out or
  resetting the password stops alerts there.
- **Free, no account or key to set up:** `web-push` signs alerts with a key pair the app makes on first use (app_state,
  supabase/022_push.sql). Deleting that row disconnects every device until its owner turns alerts on again.
- **Daily run:** `/api/cron/reminders` still needs CRON_SECRET, so nobody outside can call it. As a backup, the first
  signed-in member to open the app after 9 a.m. starts the day's run for everyone, at most once a day.

## 26. Quick start (Dec 22, 2026, Brenden's request)
New people should pick a few interests, have a good-looking board and make one plan within two minutes.
- **One question instead of three screens.** Interests, plus city and budget. Energy, solo/social, timing and the
  free-text questions stay in Settings. On sign-up, the optional school field opens on a tap (campus links still open it).
- **We suggest, they keep.** The six picks are only saved when they tap "Keep this board", and any can be swapped first.
  Suggested saves don't teach the recommender or count as save events, because we chose them. Making a plan does.
- **What gets picked** (lib/quickstart.ts): something from each interest and one surprise, real photos and no map tiles,
  within budget, in season, and at least three things you could do this week. Certificates, side hustles and week-long
  trips can be on the board but are never offered as the first plan.

## 27. Security and legal audit (Dec 22, 2026, Brenden's request)
Brenden asked for a full audit so the site is hard to sue over, with the fixes made rather than listed.
- **No site is lawsuit-proof.** The aim is fewer reasons for a claim, quick ways to put things right, and terms that hold up in Ontario.
- **Terms keep people's rights.** No forced arbitration, class action waiver or limits on reviews: Ontario's consumer law doesn't
  allow them, and clauses like that can weaken the rest. Members agree again when the terms change (`TERMS_VERSION`).
- **Photos.** Showing a photo from someone else's site can infringe copyright even when it isn't copied (Trader v. CarGurus,
  Ontario, 2017). One switch hides every business and venue website photo. Brenden chose to keep
  them on (Dec 22), with a credit and a "Request removal" link on each photo. Admins can remove an event photo for good. Share cards never use photos that need a credit.
- **Takedowns.** Anyone can use /contact without an account. Hide first, then decide. Repeat offenders are suspended.
- **Sessions are stored as hashes**, and older ones keep working until they expire within 30 days.
- **Rate limits live in Postgres**, keyed by an HMAC of the address or email, so no paid service and no stored IP addresses.
- **Photo location data is removed on the phone** before upload, by redrawing the photo. Videos keep theirs, and the Privacy Policy says so.
- **Not done, on purpose:** identity checks, automatic image scanning (both need paid services), and pinning the database's TLS
  certificate (the connection is encrypted, but the pooler's certificate isn't checked against a known one).

## 28. Profiles people design themselves (Dec 22, 2026, Brenden's request)
- **Banner.** A wide picture behind the profile photo, like LinkedIn: your own photo (moved and zoomed in the frame) or a
  ready-made one. One shape (7:2) on phones and computers, so the crop is what people see. No banner means the old layout.
- **Your grid.** Up to three pinned posts and your own order. New posts still show first, after the pins.
- **Highlights** keep posts and stories in named circles. A friends-only story stays friends only. Posts are looked up live,
  so an archived, deleted or taken down post disappears from highlights too. Deleting a story removes it everywhere.
- **Pronouns** for anyone, and a "what you're about" line for creators and businesses, from a fixed list.
- **Curators** can take down a banner, profile photo or highlight, and the person is told about a banner or photo.
- Stored in `users.profile_style` and `highlights` (supabase/028). The app works as before until that runs.

## 29. Moderated comments and real accounts (Dec 22, 2026, Brenden's request)
Brenden wants Instagram-style comments that are monitored, and only real people and real businesses: no brainrot, clippers or meme pages.
- **Checked before posting, for free.** `checkText` (lib/moderation.ts) runs on our server. Threats, slurs, sexual harassment and
  wishing or joking about sexual violence are refused. Doubtful comments, links and phone numbers wait for a curator. It undoes
  common tricks (r4pe, r.a.p.e). A word list misses things, so reports sit behind it: two members reporting a comment hides it.
- **Survivors aren't abusers.** "I was raped" goes up and the writer is offered support lines. Someone who may be in crisis sees 9-8-8,
  and their comment waits at the top of the curator queue. That is not an emergency service, and nobody watches it round the clock.
- **No comment-like counts**, in keeping with the earlier decision. A heart tells the writer, and "Liked by the poster" shows.
- **New accounts get one look.** They can post at once and followers see it. Reels, the map and suggestions wait until a curator
  says they're real (users.review_status). The `open_reels` switch in Admin turns this off. Accounts from before 027 count as checked.
- **Hints, not penalties.** Words like "clips daily" only flag an account or post for a person to judge.
- **Limits:** 10 posts a day, 3 refused attempts in a week pauses commenting for a day, refused text is deleted after 90 days.
- **Not covered:** photos and videos aren't scanned (that needs a paid service), and direct messages rely on reports and blocking.

**Words on profiles** (added after the comments filter, #28 follow-up): names, usernames, bios, pronouns and highlight names use
the same word check. There's no waiting state on a profile, so doubtful words are refused with a chance to reword. Contact details
and links are allowed because businesses need them. Only changed fields are checked. Sign-up names are checked too.

## 30. Official accounts on locations (Dec 22, 2026, Brenden's request)
A business can claim its location. Once approved, its account and posts show there, and its profile links back.
- **Proof uses details Lively already had, never ones the claimant typed.** A code on the listing's own website, a code sent to an
  email at that website's domain (needs an email provider), or a call to the business's public number. All free.
- **An admin still approves every claim.** Approving without a passed check needs a note on how it was confirmed.
- **Nothing counts when the claimant wrote the listing**, since its website and phone are theirs to choose. The admin sees a warning
  when another member added it, and when several locations share one website.
- **No ID or licence uploads.** They're easy to fake, and storing them is a privacy risk.
- **It can be undone.** An admin can remove an official account, and a business can step down. Its deals come down with it.
- Adding a place as a member no longer lets you post deals on it as the business.

## 31. Instagram-style bars on phones (Dec 22, 2026, Brenden's request)
- **The bottom bar floats.** A glass capsule with icons only: Home, Reels, Life Board, Explore, and your profile photo. Life Board takes
  the middle spot where Instagram has messages, because it is the centre of the app. Signed-out visitors keep names under the icons.
- **The top bar follows your thumb.** It slides away going down and floats back over the page going up, as round buttons: create on the
  left, the Lively name in the middle, messages and notifications on the right. The rules are in lib/scrollBar.ts.
- **The Lively name is a menu.** Map, Following, Friends and plans, Admin and the city picker live there, since they have no tab on phones.
  Explore also has a Map button.
- **A chat hides the bottom bar**, so the message box sits at the bottom of the screen. Computers keep the bar they had.
- In CSS, write `-webkit-backdrop-filter` before `backdrop-filter`: the minifier keeps only the last one when they are the other way round.

## Plans on the Life Board (Dec 22, 2026)

- **A section opens as its own board** with its own address (`/board?s=travel`), so the back button works and pages can link to it.
- **Plan pieces** sit in a section: flow chart, booking, link, checklist, budget, progress goal, note, or another of your boards.
  Shapes and cleaning are in lib/boardPieces.ts and lib/flow.ts; saving and access in lib/boardBlocks.ts.
- **They have their own table** (`supabase/030_board_blocks.sql`), never the board's style, because the style is sent to visitors.
  A piece is private to its maker. On a board edited with friends, the maker can share one with the editors. Viewers never get any.
- Deleting or leaving a board moves your pieces to your personal board, private again.
- **Files are links, not uploads.** Uploads sit at public addresses, which is wrong for tickets and spreadsheets.
- `flowFromPhases` turns any step-by-step roadmap into a flow chart. It is a copy: ticking it doesn't tick the original.

## 32. Friends tab and filters in Reels (Dec 22, 2026, Brenden's request)
Instagram's layout (Reels and Friends tabs, choose what your feed shows), but the cards are about doing things, not watching.
- **Friends shows more than videos:** posts, nights out and Life Board picks from people you follow who follow you back. Only what
  they already chose to share: the same rules as Following (private boards and "Only me" plans never appear). Two friends with the
  same pick make one card with both names.
- **A pick looks like a pick.** It's a photo pinned to a board or a night with its date, not a fake reel.
- **Every reel about a real place or idea says what it costs, how long and where**, with "Plan it" (a day, friends, and onto your board).
- **Filters:** topics, like my Life Board, things I can do, in my city, free, people I follow; among friends, which kind of update.
  They stay on until cleared, are always shown under the tabs, and live in a cookie on the device, not on the account.
- **Paid posts don't run in a filtered feed,** because they'd ignore what the person asked for.
- **The feed ends** with a nudge to the Life Board. No endless scroll.

## The Life Board is a surface you move around (Dec 22, 2026, Brenden's request)
- **It fills the page.** No banner or lists above it. Drag in any direction, pinch or use the buttons to zoom, scroll with a mouse or
  trackpad. The rules are in lib/canvas.ts, the moving part in components/board/Canvas.tsx.
- **A section is a photo with its name on it.** Tap it and its own board opens, laid out like the main one, with its own look if you
  give it one. It wears a photo that fits (SECTION_PHOTOS in lib/photos.ts) until you choose one.
- **Saves live inside their section.** The main board shows sections plus saves that are the only one of their kind. "Also show the
  saves inside each section" (More) brings them all back. You make a section, or planning one does. Past eight saves, kinds with two or
  more gather into sections by themselves; a smaller board just shows everything.
- **Going into a section is a zoom, not a page.** You pass through its photo onto its board. Zooming out past it, the back button on the
  phone or the button at the top takes you back to where you were. A separate board linked on yours works the same way.
- **One board for everything is a choice.** A separate board can be moved into your Life Board (`foldBoard`), and separate boards stay.
- **Any board but the main one can be deleted,** after asking. Keeping what's in it is the first choice. Deleting the saves too is only
  offered on your own Life Board. Only the owner deletes a board shared with friends.
- **Tools are folded away** behind a small Customize button: Add, Plan, Style, Arrange, More. Plan, Journey and Design your life are pages.
- **Section photos aren't saves.** They're built when the board is drawn (`sectionTileId`), so only their place, size and shape are stored.
- **Reels layout and nearly empty boards scroll normally**, since there is nothing to move around.
## 35. Planning a night out with friends (Dec 22, 2026, Brenden's request)
- **It's the group plan we already had, with stops.** One page, /plan/[id], for who's in, the vote and the final route. A plan made
  from one place or game can grow into a night ("Make it a night"), and /plan/new builds a whole one.
- **Lively does the first draft.** Pick a night and a mood, and each stop (food, something to do, drinks, late night, dessert) comes
  with up to three real spots close together. That night's shows and games come first for "Something to do". Nothing is invented.
- **Vote for every spot you'd be happy with,** not just one favourite: it settles faster. The same goes for which night. The person who
  made the plan can pick over the vote, then locks it in, and everyone hears the final plan once.
- **No opening hours are claimed,** because we don't have them for most places. The plan says to check hours and book ahead.
- **Not everyone drinks.** "Skip the bars" swaps drinks for dessert, and bar stops carry a 19+ and ride-home reminder.
- **Private spots stay private.** A place a friend types in ("Sam's place") shows only to people in the plan, never on a shared link.


## Sections and schedules on business pages (Dec 22, 2026, Brenden's request)
- **Four kinds, kept apart from posts:** schedule, events, products, featured. The business names and orders them. "Featured" is
  what the business puts first on its own page, not a paid spot. Business accounts only.
- **A whole season goes in at once.** Paste lines from a website or email; we show what we read, and lines we can't read are
  skipped, never guessed.
- **Inviting friends to a game makes an ordinary plan** (`group_plans.page_item_id`), so who's in, the invite link and the plan's
  chat all work. Sharing uses the same message card as everything else. No second kind of invite.
- **A date that moves is the real risk.** Anyone with a plan is always told. Followers are told about the next two weeks. A date
  people have plans for has to be cancelled, not deleted, so they hear about it.
- **Buying and tickets happen on the business's own site.** Lively only links there.
- A business sees how many people follow a schedule, never who.

## 33. Training programs by goal and sport (Dec 22, 2026, Brenden's request)
- **34 multi-week programs in `lib/programs`:** 13 by goal, 9 for running, swimming, cycling and racing, 12 by sport. Six old one-page
  workouts became programs and kept their ids, so saved ones still open.
- **Suggestions are rules, not AI:** goal, sport, level, days and equipment. Each match says why it fits, or what it asks for that you don't have.
- **Every program cites what it's based on,** read in December 2026, limits included. The exact sessions are our own.
- **Tracking reuses the roadmap table** (`program-<id>` in `career_plans`), so no database change. No streaks: miss a day and carry on.
- **Long runs stay within about 10% of the past month's longest,** checked by a test, because that's what the injury research points to.
- **"Where to train" never lists teams to watch or shops.**

## 34. Group chats (Dec 22, 2026, Brenden's request)
- **Same rule as one-to-one messages for getting in.** People who follow you go straight in. Anyone else is asked first, and sees who's in
  the group but no messages until they join. Saying no is final for that group, and someone who left has to agree to come back.
- **Blocking works inside a group.** Two people who blocked each other never see each other's messages or names there. Only the one who
  blocked is told the other is present. Adding someone into that situation always asks them first, without saying why.
- **You see messages from when you joined**, not before.
- **One person runs it** (whoever started it, then the longest-standing member) and can remove people. Anyone can add people or rename it.
- **A plan's chat follows the plan.** Everyone in, maybe or invited is in it. "Can't make it" leaves it. Inviting happens on the plan.
- **The worst abuse is refused** by the word check, and unlike comments nothing is recorded, because these are private. Curators still only
  see a message someone reported. Group names are held to the profile bar, since people see them before joining.
- **Alerts** say who and which group, never what was said. Groups can be muted, which also takes them off the unread number.
- Messages share one table with one-to-one chats (supabase/032), so unsend, reports and account deletion are the same code.

## Speed (Dec 22)
- The server runs in Montréal (`regions` in `vercel.json`), next to the database. It used to run in Washington, so every question to the database crossed the border and back.
- Published listings are kept in server memory (`allPublished`): changes show at once on the same server, within about two minutes on others. Never edit an item from it in place. Any write to `activities` through `lib/db.ts` clears it.
- Built-in content is checked once per released version, not on every server start (mark: `app_flags` key `seeded:<version>`).
- No `loading.tsx` files (since section 117): React holds a finished page back about 300 ms once a loading screen has been shown, and they were shown on every tap. The tapped tab lights up at once, the old page stays, and grey shapes only cover it after 350 ms (`components/PageChrome.tsx`, `PageLoading.tsx`).
- Links in long lists use `prefetch={false}`: each visible link was asking the server for its page.
- Card grids load in separate blocks of 36, so cards already on screen never move. Photos have their space set before they load.
- The map fetches small pins from `/api/map/pins` and draws only what's on screen. Never put a whole city's places in a page.
## 35. Stories like Instagram's (Dec 22, 2026, Brenden's request)
- **Text and stickers are kept as data, not painted into the photo** (lib/storyStickers.ts). The word check can read them, polls and links
  work, and screen readers can speak them. Positions are percentages of a 9:16 frame, sized in cqw. Filters, framing and drawings are painted in.
- **Who can see a story is one SQL rule** (lib/storyAccess.ts), used by stories, likes, highlights and messages. Hiding and blocking win.
  A mention lets that person see the story. Sending a story never widens who sees it.
- **Likes are private.** The heart is the old "Love this" reaction. Only the person who posted sees who liked; nobody sees a count.
- **Replies are ordinary messages** with a small card. The picture leaves the chat after 24 hours.
- **Photo stories stay in a private archive** (can be turned off). Videos don't, because storage is limited; a highlight keeps them.
- **You can share your own posts, and creators' and businesses', to a story.** Not someone's personal photos.
- **Left out:** music (needs a licence), face filters, GIFs (needs an outside service) and live video.

## 37. Filters inside each map section (Dec 22, 2026, Brenden's request)
- **The map looks the same until you open a section.** Then a second row shows the kinds of places in it, and "Search and filter" opens
  a panel with search, cuisine or activity style, area, distance, free, hide chains and has a website.
- **A filter is only offered when places have it**, with the number it would leave. Lists are in lib/mapFilters.ts; tests fail if a section has
  more than one place in ten with no type. New kinds of places need adding there.
- **Two picks in one group mean either; picks in different groups must all fit.**
- **Areas**: places whose data names no neighbourhood take the nearest one's, within 1.5 km (lib/mapKinds.ts).
- **Left out on purpose:** price (we only guess it from the type of place), ratings, and "open now" (about one in five London food places
  has hours, and none in Toronto). Dietary options say "where listed" because most places don't record them.
- Filters stay in the page's address, so Back and shared links keep them. Location never leaves the browser.

## 36. Plan pieces sit on the board (Dec 22, 2026, Brenden's request)
- **Flow charts, bookings, links, lists, budgets, goals and notes are tiles on the board**, in every layout, and each has its own button
  under Customize, Add. Tapping one opens the full version. "Show this on the board" takes one off without deleting it (`style.off`, ids only).
- **Still private.** They come from board_blocks, never from the look that visitors get. A booking's confirmation number isn't on its tile.
- **On overlapping collages they are pieces of the collage** (Brenden, Dec 22: not "completely separate"). A flow chart takes a place among the photos in each spread, on top of their edges so its words are never covered, and everything is drawn on the collage's paper in the board's own colours and lettering. Charts and notes are dealt out among the photos, one chart per spread at most, so they never end up in a group of their own while there are photos to go around.
- **The small chart is a drawing** (`drawFlow`): the first 14 steps, and plans with no branches snake down in two columns.

## 38. Photo albums on the Life Board (Dec 22, 2026)

- **Albums are sections**, so they zoom open, take any layout and can sit inside another section. Ready-made ones: Memories, next year's trip, Progress photos, Bucket list, this year, Places I've been, Friends and family, Pets, Before and after.
- **Album photos are private.** They live in a private storage bucket and are served only through our own address, which checks who is asking. A public or shared board never shows them unless the owner ticks sharing with the friends editing it.
- **Photos are redrawn smaller in the browser before upload**, which also drops the location and camera details. The date taken is read first and kept.
- **Limits protect the free storage plan:** 300 photos a person and 600 MB in total.
- **Progress and before-and-after albums** put the first and latest photo side by side.
- Needs supabase/038_board_photos.sql. Until it's applied, albums stay hidden.

## 37. Watch parties (Dec 22, 2026, Brenden's request)
- **A watch party is an ordinary plan with friends**, so posters, answers without an account, group chats and alerts all work. `/watch` lists
  games on TV, new movies and games to go to; `/watch/new` makes the plan at your place, a sports bar or the cinema.
- **Games and movies are a researched list** (`lib/data/watch.json`) with the day it was checked shown on the page. No scraping and no paid
  data. It needs refreshing: playoffs, late channel changes and moved release dates won't appear by themselves.
- **A home address is never part of the plan.** It has its own table (037) and one reader (`lib/planHome.ts`). The host and the friends the host
  invited see it. Anyone who came from the link, or was invited by a guest, waits for the host's yes. Deleted 7 days after the day.
- **We don't know what a bar is showing or when a cinema has shows**, so those plans say to call ahead or check showtimes.
- **Posters are drawn.** Movie posters and team logos belong to their owners.

## 38. Videos for each skill (Dec 22, 2026, Brenden's request)
- **A video can be tagged with up to 5 skills** ("Gym, then Bench press", "Music, then Guitar") and what it does: teaches it, teaches a
  song (music only), or shows someone doing it. Lessons come first everywhere, then the best liked.
- **One list, lib/skills.ts.** Gym skills are the exercise guide's own moves, so a video lands beside the written how-to and in every program
  that uses the move. The rest map to ideas, classes and side hustle guides that already exist, and those pages show the videos too.
- **Nothing is faked.** A skill with no videos says so and links to a YouTube search until a member shares one.
- **Same rules as Reels** for who appears: new accounts wait for a curator, and visitors only see creators and businesses.
- **Unsafe how-tos:** a report reason of their own. Two different people using it takes the video off every skill page until a curator
  decides. The curator can leave the post up and only take it off the skill pages.
- Photos can't be tagged with a skill. Tags are in post_skills (supabase/040); until that runs, tagging is hidden.

## 39. Your own recipes and fitness plans, and a food diary (Dec 22, 2026, Brenden's request)
- **Recipes and plans you write are private until you share one** (own_guides). Shared ones are word-checked, reportable, can be hidden by a
  curator, and follow blocks and the real-account rule. Starting from one of Lively's makes a copy that's yours.
- **They sit on the Life Board as pieces** (`recipe`, `program`). The piece only points at the recipe, and the server fills in its name and photo.
- **The food diary is off until someone starts it, and only they ever see it.** It never feeds recommendations, boards or profiles.
- **Built with eating disorders in mind.** No suggested calorie number, no goal under 1,200, no red or green, streaks, reminders or weight
  predictions, a "Just the food" mode without numbers, and NEDIC's support line on the page. If under-18s join, keep numbers off for them.
- **Food numbers are the USDA's Standard Reference** (public domain, free), kept in `lib/data/foods.json` and built by `scripts/build-foods.mjs`.
- Needs `supabase/039_own_guides_food_diary.sql`. Until it runs, these pages say they aren't switched on yet.

## 41. Finding friends (Dec 22, 2026, Brenden's request)
- **One page, `/people`**, linked from the Lively menu, Explore, the Friends pages, Reels, your own profile and empty friend lists.
- **People are found by name or username only.** Never by email, phone, school, location or bio (a bio is searched only for creators and
  businesses). Reading someone's contacts isn't built: it would need its own yes from Brenden.
- **Suggestions need a real link:** they follow you, one of you invited the other, or you have friends in common. No strangers.
- **Anyone can turn off "Show me in search and friend suggestions"** (`profile_style.unlisted`, no migration). People they follow still find them.
- **Blocks hide both people from each other, and signed-out visitors only find public pages** (this was open in Explore before).
- **A follow now sends a notification**, once per person, so friends know to follow back. Creators and businesses only hear about friends.

## 40. Kinds of boards, and videos on boards (Dec 22, 2026, Brenden's request)

- **New board asks what it's for:** Couple, Friends, Gym, Trip, Home, Big goal or Blank (`lib/boardTypes.ts`). Each comes with sections, a look and a few pieces, all of which can be renamed, moved or deleted. The kind isn't stored: it only decides how the board starts.
- **Couple, Friends and Home boards are for editing together.** They open on inviting people, their pieces are shared with the people invited, and they start private to that group.
- **The gym board starts with a personal records piece** holding the lifts you name, and never makes up numbers. A lift without a number waits for its first result.
- **Videos are links, not uploads.** Uploaded video would fill the free storage plan quickly. YouTube videos play on the board through YouTube's no-cookie player, which loads only after you press play. It's the only outside address pages may embed. TikTok and Instagram links open in their own app.

## 41. Designing your own board (Dec 22, 2026, Brenden's request)

- **The layout called "Your own" (`free`) now holds everything:** photos, sections, plan pieces, words, shapes and the title. Each has a place, size, turn, layer and shape (`FreePos` in `lib/boardTheme.ts`, maths in `lib/freeBoard.ts`), in percent of the board's width, so a phone and a computer show the same composition.
- **Arrange starts from what's on screen.** A template is measured (`components/board/measure.ts`) and turned into places, so nothing jumps. If nothing is changed, the template stays, because a template keeps finding room for new saves. Reordering tiles inside a template moved to More.
- **An arrangement survives trying a template.** Arrange then asks whether to go back to it or start from the template.
- **Sections don't inherit a hand-made layout.** They start as a collage until arranged themselves.
- **Removing something never deletes a save, photo, section or plan.** Its id goes in `style.off` and Add offers to put it back. Your own words and shapes are deleted, and Undo brings them back while arranging.
- **24 colour combinations, plus your own** background, text, accent and paper. Every built-in one keeps text at 4.5 to 1 or better (tested). A mix that's hard to read gets a warning and a one-tap fix, not a block.
- **Visitors see a hand-made board as arranged.** They're sent places only for what they can see, never the ids of plans or private photos. A section with nothing visible inside isn't shown.
- No database change: it all lives in the saved look.

## 41. Personal records on the Life Board (Dec 22, 2026, Brenden's request)
- **One piece holds any number of records** (`records`, lib/records.ts): heaviest weight, most reps, fastest or longest time, longest distance.
  Each keeps its dated results, so the best is always worked out, never typed in.
- **No bodyweight type and no estimated one-rep max.** Private like every other piece. Units are labels: a record's unit is fixed once it has results.
- Allowed by `supabase/039_own_guides_food_diary.sql`; until then adding one says it isn't switched on yet.

## 42. Files never import each other in a circle (Dec 22, 2026, after an outage)
- For about six minutes most pages returned an error. 26 files in `lib/` imported each other in a circle through `lib/db.ts` and `lib/seed.ts`.
  Whether that works depends on which page a fresh server opens first: `/food` first broke that server until the next deploy.
- `lib/db.ts` now loads the starter content only when it's needed, and `lib/services.ts` loads friends, messages, social and placements where it uses them.
- **`tests/importCircles.test.ts` fails if a circle comes back** and names it. Run it before every publish: it takes two seconds.

## 46. Music (Dec 22, 2026, Brenden's request)
- **`/music`: new releases in 14 genres, artists to try, and concerts nearby.** Artists to try are picked by hand (`lib/musicArtists.ts`), with
  London and Canadian artists in every mix they fit. Suggestions change daily and always end with one from a genre you didn't pick.
- **Releases update by themselves** from Apple Music's free public charts and catalogue, no account or key. Kept for 6 hours, because Apple
  only answers about 20 questions a minute. If it doesn't answer, the artists still show.
- **Covers are shown, never copied,** always link to Apple Music, and Apple's badge is on the page, as its terms ask. Songs play in Apple's own player.
  Deezer's terms rule out anything that earns money, and Spotify only lets new apps have five users, so Spotify is a search link.
- **What you like stays on the device.** Saving puts a private link on the Life Board under Music, without the cover.
- New artists: add a line, then run `scripts/match-artists.mjs` and check the ones it marks CHECK by their albums.

## 43. Story templates (Dec 22, 2026, Brenden's request)

- **Optional.** Picking photos, the camera and "Just write something" work as before. Templates are one more choice, and any photo already open can be put in one.
- **21 to start:** plain collages for 2 to 9 photos, taped and polaroid collages, three each for progress, birthdays and trips, plus a night out and a week. They're data in `lib/storyTemplates.ts`; a new one is a list of spaces and words.
- **Suggested words are never shared.** "Where you went" shows faintly while you make the story and is dropped if nobody writes there. A story with an empty space can't be shared.
- **Words stay text**, so the word check still reads them. Photos, shapes and filters are painted into one picture on the phone, so there's no new table and stories look the same to everyone.
- **Life Board albums can fill a template.** Only photos you added yourself are offered, never a friend's from a shared board, and an album photo stays private unless you share the story. "Then and now" puts them in date order and works out the time between.
- **Photos only.** A video in a template would have to be re-made on the phone, which is slow and often fails.

## 44. Designing your own profile (Dec 22, 2026, Brenden's request)
- **The standard grid stays the default.** Nobody has to design anything, and "Standard" goes back to it in one tap.
- **A profile is a stack of sections**: named ones people fill with their own posts ("Trip 2027"), all videos, and all posts. Each has a layout
  (grid, collage, scrapbook, row, large) and a photo shape. Free placing of single pieces stays on the Life Board.
- **All posts can be moved but not removed**, so a new post can never go missing from someone's profile.
- **Words stay readable.** Any background colour is allowed; the text colour is worked out from it (`coloursOf`, tested at 4.5 to 1).
- **The page itself is the preview.** Nobody else sees a change until Save.
- Sections only point at posts, so hidden, archived and deleted posts disappear from them by themselves. Section names get the same word check
  as bios, and a curator can reset a layout. Saved in `users.profile_style.design`, so there is no database update.

## 45. Any address on a night out, and your own list of stops (Dec 22, 2026, Brenden's request)
- **Any address works as a spot,** with a unit number and how to get in. The person says whether it's a public place or someone's home,
  because that decides who sees it.
- **A home's address follows the watch party rule** (`plan_homes`): whoever added it, whoever made the plan, friends that person invited,
  and anyone they say yes to. It's never on the link, the poster or an alert, it isn't looked up on a map, and it's deleted a week later.
  If someone types the street as the name, we call it "Sam's place" instead.
- **The quick way stays the default.** "Choose the stops myself" opens the list; until then it's still a night, a mood and who's coming.
- **Names and notes can change after the night is locked in** ("booked for 8 under Sam"). Times and order can't until it's opened up again.

## 55. One search for the whole app (Dec 22, 2026, Brenden's request)

- Every main search box (top bar, Explore, and the menu under the Lively name on phones) searches everything: Lively's own pages and settings, people, places and ideas, events, skills, careers, side hustles and programs, posts, boards, guides and recipes, plus your own saves, boards, plans and chats. Matches show while you type.
- `lib/searchAll.ts` does the searching, `lib/appPages.ts` lists the app's own pages with the words people use for them. **A new page or setting belongs in that list**; a test checks that every link opens.
- A search never shows more than the page it links to. Private boards, plans and chats are only found by the people in them. Posts, boards and guides by someone you've blocked, someone who left search, or a new account a curator hasn't looked at stay out. Chat messages are not searched. What people type is never stored.
- Boxes that search one section (Food, What's on, Skills, exercises, Find friends) still do only that, and offer matches from the rest of Lively when they come up short.
- An exact name beats a name that starts with the words, which beats words in a description. There's no spelling correction yet.

## 46. Type your own, anywhere (Dec 23, 2026, Brenden's request)

- **Every "where" takes any answer.** `components/PlaceField.tsx` suggests our places while someone types, keeps whatever they write, and always has an address and a unit box. It's on Life Board saves, events and watch parties. Pick-only lists got an own answer: kind of place, type of activity, school, sports bar or cinema, and first interests.
- **A place on a Life Board save is private,** like notes: only the owner's board and data export read it (`board_items.place`, `supabase/042`). Until 042 runs, the box doesn't show.
- **Public forms say so.** Events, added places and a watch party "somewhere else" are seen by others, so they tell people not to put a home address there. "My place" on a watch party still goes to `plan_homes` only.
- **What you post, you can fix.** Events, places, activities, skills and Journey entries can be edited and removed. Moving an event tells the people going.
- **Undo instead of "are you sure?"** for taking a save off the board: the server puts the same save back, id and all.

## 47. Changing who can see a board (Dec 23, 2026, Brenden's request)
- **One switch on every board**, the main Life Board included: Only me, People I pick (separate boards), Friends, Everyone, in any direction. It sits first in the row of board names, and in More and Style. `components/board/WhoSees.tsx`.
- **It says what others will see before anything opens.** Notes, dates, plans, bookings, albums, records, goals and Journey never show, whatever you pick.
- **The main Life Board opens as a simple grid of saves**, without its design or your own words. People already sharing it were promised that, so showing more needs its own yes.
- **"Only me" means only you.** On the main board it also turns off the public link. On a board made together, the people invited come off it with their saves, after a warning.
- **Taking something off the board hides it from everyone else too**, in every place the board shows (profile, feed, share link, friend matches).
- **People who added to a board hear about it** when its owner opens it wider, because their saves show too.
- **No picked people on the main board yet:** that needs a new table. A separate board with invites does it today.

## 48. More detail in flow charts (Dec 23, 2026, Brenden's request)
- **Three kinds of steps:** a step, a decision (a question with a path for each answer) and a milestone. Picking an answer fades the other paths and stops counting them; it can be undone.
- **A step can hold** notes, up to 8 named links, up to 6 saves from the board (the first one is its photo), a cost, how long it takes, a start date, who with, where, a status, a colour, and other steps it waits for.
- **Detail stays out of the way.** The form shows the basics, and each extra appears when you tap it. "Show details" writes everything out on the chart. "Dates" puts the steps in order of time.
- **The next step respects it all:** it skips paths you didn't pick, waits for what a step needs, and prefers something you can do now over something you're waiting on.
- **No database change.** It's optional fields in the same JSON, so older charts are untouched. The lines still make a tree; "waits for" shows as words, because crossing lines get hard to read on a phone.

## 49. Saving to the boards you pick (Dec 23, 2026, Brenden's request)
- **One tap still saves,** to the Life Board. The message that follows has "Choose boards", and tapping a saved bookmark opens the same list. `components/SaveSheet.tsx`, `lib/savePlaces.ts`.
- **Tick as many as you like:** the Life Board, a board inside it, your separate boards, and boards you were invited to. Each line says who can see that board.
- **Make a new board right there,** on its own or inside the Life Board. It's ticked straight away.
- **It's one save, shown in several places,** so notes and dates stay together. No database change.
- **Unticking the Life Board** takes it off there and hides it from others there. It stays on the other boards. Unticking everything removes the save, after saying what goes with it.
- **A plan, a program or a roadmap you start still goes on the Life Board,** because that's where tracking lives. You can add it to other boards from its message.
- **On an activity page, "Choose boards" sits beside Save before anything is saved** (Brenden's screenshot of the Hiking page). Send, and later inviting friends, go on the row below.

## 50. Ranges in budgets and plans (Dec 23, 2026, Brenden's request)
- **Any amount can be a range:** budget lines, what you want to spend, the cost of a flow chart step, and a progress goal like 150 to 155 lb. The second box is optional, so one number still works. Typing "50-100" in the first box works too. `lib/ranges.ts`.
- **Totals show both ends,** and a budget says when it could go over before it does.
- **Paying for something with a range asks what it came to,** and the total uses that from then on.
- **Times stay in your own words,** and ones like "1 to 2 months" add up. Steps side by side run at the same time, so the total follows the longest way through.
- **No database change.** The low end keeps the old field, so older budgets and charts read the same.

## 51. Shared albums (Dec 23, 2026, Brenden's request)
- **An album friends add to together,** made empty or from one of your own albums. It's a separate board with `style.album` set, so inviting and leaving work like any board made together. `lib/sharedAlbums.ts`. No database change.
- **Only the people in it see it.** It can't be opened to friends or everyone, by anyone. Your own albums stay private until you share them, and your photos only go in when that box is ticked.
- **A normal board can't be turned into an album,** because every photo in an album is seen by everyone in it.
- **Your photos stay yours.** You can delete them any time, and they leave with you. The person who made the album can hand someone's photo back to them, but not delete it.
- **Reporting a photo lets a curator open that one photo** until the report is closed. Nothing else in private storage opens for curators.
- **Blocking someone takes each of you off the other's boards.** In a third person's album you both stay, but don't see each other's photos.
- **New photos are announced once a day per person,** not once per photo.
- **Room:** 300 photos a person and 600 MB in total, the same as before.

## 52. Friend requests and messages you can't miss (Dec 23, 2026, Brenden's request)
Before this, a message or follow only changed a number in the top bar the next time you moved to another page, and
friend requests and first messages from new people never reached a phone.
- **In the app:** a banner slides in within about 20 seconds, on any signed-in page, for messages and every kind
  of notification. Three or more at once become one ("5 new notifications"). Comments and story answers show who, not their words. Tap it to open. `/api/live` gives the two unread numbers and what's new in one request (components/live.ts).
  In Reels on a phone, which has no top bar, the number sits on the Home tab.
- **On phones with alerts on:** friend requests and the first message of a message request now buzz too, under the
  "Messages and friend requests" switch. This replaces "message requests never buzz" in #25. Limits: at most 5 a day from people you don't
  know yet, none from 11 p.m. to 8 a.m. The words of a message stay out of phone alerts; a request's words stay out of the banner too.
- **Following a person is the friend request.** They see "Sam sent you a friend request" with a Follow back button on Notifications.
  Creators and businesses still don't get one per follower.
- **For the sender:** "Friend request sent to Sam" (only when it really was), and "Sent" under your latest message until it's seen.

## 53. Inviting friends in one go (Dec 23, 2026, Brenden's request)

- **One button, one sheet.** "Invite friends" sits under Save at the top of every place and idea. The sheet asks when (or decide later) and who, and never leaves the page. Tapping it again adds people to the same plan. Events, business pages, the night planner, watch parties and the plan page use the same list (`components/invite/WhoPicker.tsx`).
- **A whole group chat counts as one pick.** Everyone who has joined it goes on the plan and the plan is posted in the chat (`lib/planInvites.ts`). They needn't all be your friends, because you already share a chat. People only asked to join aren't added.
- **Friends still means you follow each other.** Anyone else can be picked too, but gets the plan as a message under the usual message request rules, not a place on it.
- **Blocks hold.** Two people who blocked each other never end up on the same plan through an invite, and nobody is told why.
- **A home address still waits** for the host's yes when someone came in through a chat and isn't the host's friend.
- **There's always a link.** "Text a link instead" works with no friends on Lively at all, and people answer with just a first name.

## 54. Share inside Lively first (Dec 23, 2026, Brenden's request)

- **Share opens "Send to"**: friends and group chats, and it arrives as a message with a card. "Copy link" and "Text or other apps" are underneath. Events, places, reels, profiles, creators' guides and your Life Board all work this way. Visitors who aren't signed in still get the phone's own share sheet.
- **A card never opens more than its page does.** Your Life Board goes by its public link, so turning the link off closes the card too. An event photo that needs a credit stays on the event's page.
- **Left as they were:** the poster invite and "Join me on Lively", which are for people who aren't here yet, and saving a picture (recap, first-time card, post kit).
- **Events have two ways to go,** on your own or with friends or a group. The link for clubs and teams is now "Text a link instead" in the same list.
- **Price says Free** when our own written description says so (`saysFree`). Imported events only say it when the source gives a price.

## 82. Chats can carry what Instagram's can, and plan (Dec 23, 2026, Brenden's request)

- **Same in groups and one-to-one:** photos, videos, voice messages, polls, stickers, reactions, replies, pins (3) and edits (15 minutes), next to the shared cards from before. `lib/chatExtras.ts` holds the rules, `lib/chatFiles.ts` the files, `components/messages/{Composer,MessageBody,ChatKit,sheets,Voice}.tsx` the screens. Needs `supabase/044`; until then chats keep working with text and cards.
- **Files are private.** A separate storage bucket with no public addresses. The app checks you can see the message each time, then hands out a link that lasts an hour. Photos are redrawn on the phone first, which removes where they were taken.
- **Room is tight, so there are limits:** 250 MB for all chats together, 80 MB a person, 25 MB a video, 2 minutes of voice, and videos leave after 30 days. The free storage is 1 GB for the whole app. Raise `CHAT_ROOM`, `PER_PERSON` and `VIDEO_DAYS` if the storage plan grows.
- **Videos are made smaller on the phone first,** with the same code as posts (`lib/videoFile.ts`), so bigger originals and up to 3 minutes fit, and the location comes out. Cancel works while that runs.
- **No photos from strangers.** Photos, videos and voice wait until a message request is accepted.
- **Blocks hold inside everything:** reactions, votes and quoted words of someone blocked either way aren't shown or counted. A reply never shows a newcomer what was said before they joined.
- **A reported message keeps its files for the curator only,** even if it's unsent, until the report is dealt with.
- **Reactions and votes don't alert anyone** or mark a chat unread.
- **Reactions are a heart and plain words,** like the rest of Lively, plus any emoji from someone's own keyboard. Stickers are our own lettering. GIF search needs an outside account, so for now people can only send GIF files they have.
- **Planning stays in the chat.** A day or place poll turns into a plan with one tap, everyone in the chat is on it, and the card takes In, Maybe or Can't right there (it uses `respondToPlan`, the same answer as the plan's own page).
- **Left out:** calls, disappearing messages, live location, themes and scheduled messages.

## 83. Saved places, usual spots and who's going (Dec 23, 2026, Brenden's request)
- **Saved places (`/saved`) is the Life Board as a list of places,** with who's going soon on each. Nothing new is stored. `lib/saved.ts`.
- **A number never points at one person.** People whose names you can't see are counted only once 3 of them are going on the same night, on places,
  events, Going out and the map. Before this, a stranger could read "1 going". Lively-hosted events show their real count, because spots run out. `lib/nameRules.ts`.
- **"Most popular" needs 3 people too.** With fewer, the page says nobody has shared a plan yet. No made-up or padded numbers.
- **The map has Saved, Going tonight and Going this weekend.** They work together with the sections and filters. Pins get a friend's face or a number.
  This layer is fetched per person and never kept by the hosting network; the big list of pins still is.
- **Your usual spots come from your own plans, never from location:** places you said you'd be on 2 or more past nights, shown only to you. `lib/usual.ts`.
  Plans are still deleted after the night. Only a tally per place is kept (`supabase/045_usual_spots.sql`), and removing a spot wipes it and stops the count.

## 79. Home is one feed: stories, a video or photo, then a mix (Dec 23, 2026, Brenden's request)

- **A video or photo first, then things to do, taking turns.** People looked at the old Home for two seconds. Stories and the round section buttons stay at the top, where people know them. Then a full-width video or photo, This weekend, the swipe card, and plans and ideas with a video or photo between each.
- **Members' posts come first and replace everything else.** Home holds 8 videos and photos. Each member's post takes a place an official video had, so those thin out and disappear by themselves (`lib/homeMix.ts`). Same rules as Reels for who may appear; demo posts never do.
- **Until then: official videos only** (`lib/officialVideos.ts`): the artist's, studio's, league's or team's own upload, in YouTube's own player, each leading to a dated event, movie or game, and gone once that's over. No re-uploads, no stock people pretending to be members. To retire them, empty the list.
- **YouTube's player rules:** nothing over the player (so the install tip no longer floats on Home), one playing at a time, only while it's on screen, and it's told which site it's on.
- **It keeps going (changed Dec 23, 2026, Brenden's request; it used to end after about 12 ideas).** As you scroll, more loads a piece at a time: a video or photo, eight cards (two of them places nearby), and every other time a row of events (`lib/homeMore.ts`). Nothing shows twice. It stops only when there's nothing left with a real photo.
- **Photo cards sit in real columns** (`components/PinGrid.tsx`, `lib/cardColumns.ts`), not CSS columns. Safari keeps the old height when a card changes size, which left blank spaces as tall as a card. On Home the photos are all one shape, in straight rows: short sets in uneven columns ended up to a card apart.
- **Light on phones:** one still loads first. The player starts only after a video has been on screen for a moment, without sound, and never by itself with Reduce Motion or Data Saver on.

## 80. Swiping through things to do (Dec 23, 2026, Brenden's request)
- **Right saves, left skips, up and down reads more.** Buttons, a mouse and the arrow keys do the same, and the last swipe can be taken back.
- **Ten cards a day, then it ends** with one thing to do this week. No streaks and no endless pile.
- **A skip counts a little** when we pick what to show, much less than a save. Taking it back undoes that too.
- **A right swipe saves to the Life Board at once.** "Choose boards" is on the message, in the card's details and in the list at the end, so swiping stays quick.
- **On Home it's one section, a little way down,** after the first video and This weekend. Brenden likes Home as it is and wants swiping as one part of it, like the sections in Facebook's feed. A drag up or down that starts on the card scrolls the page. A tap opens it full screen. Reels keeps its up and down scroll.
- **With friends, only matches show.** Nobody sees what someone else skipped, and the page never says who hasn't said yes. Friends can join from a link with just a first name.
- **A match becomes a plan** with the people who said yes. The first person to pick a night makes it; everyone else gets the link.
- **Certificates, careers, promotions and paid spots are never cards,** and neither is anything without a real photo or out of season.
- **Database: `supabase/043_swipe.sql`.** Until it runs, swiping alone works and the device remembers today's cards; swiping with friends stays hidden.

## 81. Ordering by taste (Dec 23, 2026, Brenden's request)
- **One taste score for everything:** ideas, places, events, members' posts and swipe cards. `lib/taste.ts` (the maths), `lib/topics.ts` (what things are about), `lib/recommend.ts` (the mix).
- **Topics, not just areas.** Saving a boxing gym used to lift all of Movement. Now it lifts boxing and martial arts a lot, and Movement a little. Topics also join up tags that name one hobby differently, and events, which have few tags.
- **What counts, most to least:** did it (more if they enjoyed it, less if they didn't), planned it or going, saved or swiped right, liked a post, opened it. Skips count a little against, "Not for me" more. Taking something back takes back what it taught.
- **Old tastes halve every 120 days.** Interests someone picked never fade.
- **Also in the score:** budget, energy, solo or social, season, and a small lift for what a friend openly shares.
- **Words people type are read as phrases** (`lib/phrases.ts`): "live music" is about music, so a bait shop called Live Bait no longer matches it.
- **Variety stays:** about 1 in 4 is from an area they haven't explored, and one topic can't fill the screen.
- **Friends' plans:** same rules as the Friends tab. Private boards and plans, and anyone blocked, never count. The reason says "a friend", never who.
- **Not used:** gender, age, the food diary, private notes, location (we don't store it). Paid posts are added afterwards, labelled, and can't change the order.
- **People can see it and change it:** "Why this?" on a card's menu, and "What Lively has learned" in Settings, where each thing can be removed.
- **What's on keeps its date order.** A short "Picked for you" row sits on top.
- **Measured** on 7 made-up people with one hobby and 4 saves each: 3.9 of the first 12 ideas were about their hobby, up from 2.1. The weights are still guesses until real people use it.
- **No database change.**

## 56. Opening a video never waits forever (Dec 23, 2026, Brenden's report)
Picking a video on an iPhone stayed on "Opening..." with no way out. The page waited for the phone's video player to hand
over a still picture, which iPhones don't always do, and there was no time limit.
- **We read the file ourselves** (the mediabunny library, only downloaded when someone picks a video) at the same time as
  asking the player. The first answer wins. `lib/videoFile.ts`, used by posts and stories.
- **A still is optional.** Without one, the video still opens.
- **Everything has a limit:** 20 seconds to open, then "Try again". Cancel works at any point, while uploading too.
- **An upload that stops moving for 30 seconds starts over,** up to three tries.

## 84. Any day, big nights, and new in town (Dec 23, 2026, Brenden's request)
- **Going out and the map show any of the next 14 days,** then big nights further out: finals on our watch list and New Year's Eve, St. Patrick's Day, Canada Day and Halloween, up to 120 days ahead. `lib/bigNights.ts`.
- **A big game lists sports bars** with "I'm going" on each, and says we don't know what a bar is showing.
- **People you follow come first, then "Sharing with everyone".** Following someone doesn't show you their plans: they're friends with you, or they chose Everyone. Signed-out visitors still see no names.
- **Numbers are people on Lively who said they're going,** and the page says so. We never say how busy a place is.
- **`/new-here` keeps members' choices and our picks apart:** plans, ratings and posts first, then places picked by Lively, labelled that way. Usual spots are private and never feed into it.

## 57. Videos are made smaller before they upload (Dec 23, 2026, Brenden's request)
Why videos were slow: phones sent the original file, and nothing showed until enough of it had arrived.
- **The phone makes a 720p H.264 copy while you write the caption,** so it's often done by the time you tap Share. A 46 MB
  4K test clip became 3 MB. No paid video service. `lib/videoFile.ts`, with the rules in `lib/videoPlan.ts`.
- **Bigger originals are fine now:** up to 5 minutes, where the browser can do this. What gets stored still has to be under 50 MB.
- **The copy leaves out the location** phones write inside videos. Any video sent as it was filmed (Journey, reflections, business posts, or when a copy can't be made)
  has it blanked out first: `lib/videoPrivacy.ts`, inside `uploadFile`, so no page can forget. The picture and sound aren't touched.
  A video we can't read isn't uploaded.
- **If a copy stalls, comes out without its picture or would lose the sound, the original goes up instead,** if it's under 50 MB.
- **Each new video has a still** (`poster` on the slide, no database change). Tiles show the still instead of loading the video.
- **Reels loads the next video ahead,** and shows a play button when a phone in low power mode won't start one by itself.
- **Phones may keep a photo or video for an hour.** Not longer, so something deleted or taken down doesn't linger.

## 70. Several accounts on one device (Dec 23, 2026, Brenden's request)
Brenden asked to log out or have multiple accounts. Log out was at the bottom of Settings; now it's also at the top, and under
your username on your own profile, next to the accounts you can switch to.
- **Like Instagram:** up to 5 accounts stay signed in and switching needs no password. Logging out of one moves to the next.
  "Log out of all accounts" ends every one.
- **No link between accounts is stored.** The waiting logins sit in a second http-only cookie, so there's no migration.
- **Phone alerts follow the account in use.** A phone has one address, so the others stay quiet and reconnect when you switch back.
- **What the browser keeps is kept per account** (`PERSONAL` in `components/accounts.ts`: add a key there when a page stores
  personal choices), and every other open tab reloads after a switch, so nobody posts from the wrong account.

## 58. Your real Life Board on your profile (Dec 23, 2026, Brenden's request)
The board tab on profiles showed a plain grid of saves. Brenden expected the Life Board itself, and other boards by choice.
- **The board as designed.** When someone shares their Life Board, visitors get its layout, colours, sections (tap one to look
  inside) and the words on it. Other boards someone opens sit beside it, and now fold into sections like they do for the owner.
- **A fresh choice, never automatic.** Boards already open were shared as "titles and photos only", so they stay a simple grid
  until the owner picks "The way I designed it". Opening a private board starts on the designed look. Going private forgets both choices.
- **Goals and plans are a second switch, off by default.** Flow charts, checklists and progress goals show names and what's
  ticked off. Notes, dates, costs, people, places and links inside them are removed on the server (`pieceForVisitors`).
  Bookings, links, budgets, records, notes and photo albums never show.
- **"See what they'll see"** opens the exact thing visitors would get, before anything is shared.
- **Choose boards to show** on your own profile lists every board and who sees it.
- A section taken off the board, or one with nothing others can see in it, isn't sent or named. Its saves leave the grid,
  the share link and the feed too.
- `lib/boardView.ts` holds the rules both the board and the visitor's view use, so they can't drift apart. The choices are kept
  in the board's style (`look`, `plans`) and can only be set along with who can see it. No migration.

## 59. Invite anyone, by name or by phone number (Dec 23, 2026, Brenden's request)

- **"Make it happen" has the same invite list as everywhere else:** friends, group chats, and a search for anyone on Lively. Someone you don't follow each other with gets the plan as a message, under the usual message request rules and blocks.
- **A phone number opens your own Messages app** with the plan's name, day, time and link written out. You press send, so the text comes from you, it costs Lively nothing, and it isn't us texting someone who never agreed to it. They answer with a first name.
- **The number never reaches Lively.** It isn't sent, saved, or matched to an account (`lib/textInvite.ts`, `forServer`). It's only held in the open page, so a reload forgets it.
- **One text per number, not one group text,** so people's numbers aren't shown to each other.
- **Date and time boxes** drop the iPhone's own drawing, which adds padding on top of the width and ran off the screen. One rule in `globals.css` covers all of them.

## 60. Every screen checked on a phone (Dec 23, 2026, Brenden's request)

- Words must stay readable whatever colours someone picks: `tests/readable.test.ts` checks every theme, every colour rule, and that no scrolling row has `pointer-events: none` (iPhones won't slide it, Chrome will).
- White surfaces on a board (pop-ups, Journey cards, Design your life) use Lively's words, not the board's. Add a new white surface to the `.lboard :is(...)` reset in `app/globals.css`.
- A dark profile or board page gives the phone top bar its own colour (`components/BarTint.tsx`).
- `color-scheme: only light`: Lively has no dark mode of its own, so phones in dark mode don't repaint it.
- On touch screens small controls keep their size but take touches 8px around them.

## 61. Friends while making a board, and short names on tiles (Dec 23, 2026, Brenden's request)

- **Friends:** the New board screen lists your friends, and the ones you pick can add to the board as soon as it's made. The rules are the same as inviting later: only people who follow each other, up to 20, and they get a notification. Someone who can't be added is left out and the board is still made.
- **Short names:** a tile shows the start of a long title and stops where the phrase does ("Old Squat PR"), never with dots. The rules are in `lib/shortName.ts`. No paid AI.
- **Your own name for a tile:** "Name on the board" in a save's sheet. It's kept in the board's look (`style.labels`), so the save and the post keep their own words. Visitors get it only for tiles they can see.
- **Flow chart steps** use smaller letters when a step is long, so all of it shows.

## 62. Videos and hidden pieces on shared boards (Dec 23, 2026, Brenden's request)

- **Saved videos show as videos for visitors too,** with the picture from the video while it loads (phones in low power mode don't play by themselves). Before, only photos were passed along, so a video turned into its title. The simple grid and the public link show it as well.
- **Not for everyone:** a post that was archived or taken down, or whose author and the viewer blocked each other, shows its title only.
- **No gaps:** on a board arranged by hand, the lowest photo takes the place of anything visitors can't see (`lib/closeGaps.ts`), or the empty strip closes. It happens on the server, so nothing sent to visitors says something was there. The owner's own board doesn't change.

## 71. Set your own range (Dec 23, 2026, Brenden's request)

- **Every fixed choice of budget, time or distance also takes your own range.** `components/RangePick.tsx` keeps the quick answers and adds From and To boxes; either can stay empty. `RangeParam.tsx` is the same thing kept in the page address, for lists the server filters.
- **No database change.** A budget of your own is saved in the same column as "20-60" or "20+" (`lib/ownRange.ts` reads both kinds; `lib/ranges.ts` is the board's own, for amounts on plans).
- **We never suggest prices we don't have.** Most places only have a price level guessed from their type, so a range moves suggestions up or down and hides nothing. Lists that do name a price (big trips, side hustle startup costs) filter on it. A night out's budget is shown to friends as what the host said, with a reminder to check prices.
- **What doesn't say, we say.** Events without a start time and hustles without a startup cost are named or offered beside the results instead of quietly vanishing.
- The map and restaurants still have no price filter, for the reason in 37.

## 72. What the site says has to match (Dec 23, 2026, Brenden's request for a full audit)

- **A listing's price, text and first steps come from one place.** `lib/price.ts` (parks and libraries are free, conservation areas aren't), `lib/festivalCosts.ts` (each festival's cost, only after reading it on a listing). What we can't confirm says "Check the price". "Free" is never a guess.
- **Our own events are read from the code, not the database,** so a corrected price, time or description shows without re-seeding (`corrected()` in `lib/cityEvents.ts`).
- **One place, one card.** A place that came in from two sources shows once (`lib/samePlace.ts`). The hidden page still opens, so saved links keep working.
- **Research notes never show to members.** "Details not fully confirmed" is written as what to check before going.
- **Both cities are named** wherever the app describes itself. Friday picks follow the city most of someone's latest saves and events are in (`homeCity`): they were London for everyone.
- **"Private" says until when.** Boards can be shared now, so the front page, profile settings and privacy policy say "unless you share it". The policy also names board photo albums, Apple Music and YouTube. That counts as a real change, so members are asked to agree again.
- **"Download my data" includes everything a member made:** events, event notes and answers, creator guides, saved guides and offer codes were missing.

## 73. Rec leagues (Dec 23, 2026, from Aaron's feedback)

- **One page for leagues, `/leagues`,** by sport, by area and "I don't have a team", because the question is "which one can I join near me". Linked from Gym & sports, the rec league communities, and the idea pages for team sports. Not a new circle at the top: there are already eleven.
- **`lib/leagues.ts` is the source of truth.** Rows are seeded so a league can be saved, planned and searched, and `refineLeague` lays the file over them when they're read. Editing the file updates the live site with no database change.
- **No fees or deadlines.** They change every season and a wrong one costs someone money. "Sign up" goes straight to the league's page, and we say the date we checked it.
- **"Join on your own" only where the league says so.** Everywhere else we say to ask.
- **Photos show the sport and were each looked at.** A league's own preview picture is not used: it's often a logo, and nobody has checked it.
- **Toronto Sport & Social Club is now JAM Sports,** and tssc.ca belongs to an IT company, so the old listing was corrected in place (people's saves are kept).

## 74. The Guide: Surprise me does something (Dec 23, 2026, Brenden's report)

- **"Surprise me" is a button, not an answer.** It was the "any" choice under energy, so tapping it looked broken. That choice now says "Any". The button shows one real listing straight away, mostly from an area the person didn't pick, and never repeats one until they've all been shown. It keeps to their budget, company and energy.
- **What someone types is read as a phrase** (`fits()` in `lib/guide.ts`). "Live music" used to match a bait shop with "Live" in its name.

## 85. Accuracy of the new Home, swiping and ranking (Dec 23, 2026)

- **What the privacy policy says we delete is deleted even without `CRON_SECRET`.** `lib/upkeep.ts` does the clean-up first, then the events refresh. Vercel's schedule runs it; when that hasn't happened for 12 hours, the next member to open the app starts it.
- **"Your first of the week" stays put from Monday to Sunday** (`lib/weeklyPick.ts`). It was picked from the feed's first twelve, which change every day.
- **One month on a listing is a season too.** "Late July" counted as all year, so summer festivals were suggested in December.
- **Sold-out shows stay on What's on but are never suggested** (`isSoldOut`): not in "Picked for you", swiping or Friday picks.
- **"Ideas for tonight" and "for the weekend" are things you can finish then:** no 30-day programs, no bread that rests overnight.
- **At most six rec leagues in the mix.** They all live on `/leagues`; as new listings they were filling "Picked for you".
- **With friends, "You only see what you agree on"** replaces "what you both said yes to", because a stack can hold more than two people.

## 86. "Learn a skill" leads with photos (Dec 23, 2026, Brenden's request)

- **Photos first, lists folded away.** Members' newest videos, then a wall of picks, then one photo per kind of skill. The long lists live one tap in (`/skills?area=music`), and gym moves are folded by group.
- **The picks are ours and say so.** "Good ones to start with", not "Popular": nobody has used enough skills yet to know what's popular.
- **A photo has to show that skill.** `lib/skillPhotos.ts` is hand-checked. A skill without a good match is listed by name; it never borrows a photo of something near it.

## 87. Trips you shape yourself (Dec 23, 2026)

- **"Plan it" on a trip opens a planner, `/trip/[id]`,** instead of only a date. It starts from our guide, taken apart into stops you can move, swap, change or remove, or it starts empty. Any place at all works, not just our trips.
- **Extras stay out of the way.** Days first; Ideas, Lists and Budget are one tap away, and link, notes and address sit inside a stop.
- **Nothing gets lost.** Taking off a day, swapping a stop or picking fewer days than our guide puts what's left in Ideas.
- **Extra options are real places with their own page** (`lib/tripExtras.ts`, every link opened and read on Dec 23) or our own listings within 40 km. We never show their prices or hours.
- **One change at a time.** The browser and the server run the same small steps (`lib/tripPlan.ts`), so friends can edit together without undoing each other.
- **Private to the people on it.** A link shows only the name, place and dates until someone joins. Taking someone off or blocking them changes the link.
- **Costs are what people type.** We add them up and compare with their own range, and never guess a price.

## 88. The search page is for when you have something in mind (Dec 23, 2026, Brenden's request)

- **Home brings things to you, Explore is where you go looking.** Explore used to open on the same circles and "for you" cards as Home. It now opens on ways to start: tonight, this weekend, free, near me, with friends, then "find something near", sections and kinds of places by photo, the map, and people. The old cards are one tap away (`/discover?all=1`), which is also where Sponsored and Lively Pick cards for Explore show.
- **"Coffee near Wortley" works.** `lib/spotKinds.ts` splits what from where, and `lib/searchSpots.ts` knows neighbourhoods, landmarks (checked on OpenStreetMap) and every place on Lively. "In" and "around" only count with the start of a neighbourhood or landmark name, because titles are full of them.
- **The list uses the map's own places and filters** (`components/search/FindPlaces.tsx`), so the two always agree, and every count on the page is exactly what its button opens (tested).
- **Your location never leaves the browser,** and recent searches are kept only on the device, one list per account.
- **Left out on purpose:** "open now" (we know opening hours for about 1 in 5 London food places and none in Toronto) and trending or popular lists (nothing real behind them yet).

## 89. Search understands "tonight" and "this weekend" (Dec 23, 2026)

- **"Live music tonight" and "concerts this weekend" found nothing useful,** because every word had to appear in the listing. `lib/searchWhen.ts` now reads the day, drops phrases like "things to do", and searches for what's left.
- **Events on those days lead.** With none, the next ones show with their real dates and the first row says nothing is listed for then, so nobody turns up on the wrong night.
- **Events also match by type** ("concert", "comedy", "game"), and something already running says "On now until" instead of the day it began.

## 90. Sample accounts are hidden (Dec 23, 2026)

- **31 of the 34 posts people could see were made up,** from 8 sample accounts, and outside the profile page nothing said so. Some offered things that don't exist ("Friday class has 4 spots left"). Lively is for real people and businesses, so they're hidden from every list, search, count, suggestion and direct link.
- **Nothing is deleted.** `lib/demo.ts` holds the rule. Set `SHOW_DEMO_ACCOUNTS` to `1` in Vercel and redeploy to bring them back.
- **Hidden works like a block** (`lib/nameRules.ts`), so new features that respect blocks leave them out too.
- **Reels is short for now,** so while it has fewer than eight cards it ends by inviting people to post first or swipe through ideas.

## 91. Pins, chains and things that aren't things to do (Dec 23, 2026)

- **Pins match addresses.** Every pin was compared with other listings on the same street. 16 of about 10,000 were kilometres off: 13 moved to their address (`PLACE_FIXES`), 3 lost their pin because the address isn't on the map (`NO_PIN`, both in `lib/placeInfo.ts`).
- **A repeated name is usually a chain.** 16 brands were described as "independent" and are now in `lib/chains.ts`.
- **15 more businesses are hidden** (`lib/notListed.ts`). Do the pin, chain and name checks before adding a city: the scripts are in project files, overnight-checks.

## 92. Trips, skills and search say what's true (Dec 23, 2026, Brenden's request)

- **The privacy policy covers trips and recent searches.** It says who can see a trip, what an invite link shows, that a trip goes for everyone when its maker deletes it or their account, and that map buttons open Google Maps.
- **"Free" means always free.** The map and "Free places" used the price level alone, so places marked "Usually free", "By donation" or "Low-cost or free" counted. They now use `isFree` in `lib/price.ts`.
- **No promise of videos until there are some.** The skills page mentions members' videos only when at least one skill has them.
- **Trips start in the right place** (Montreal was "QC, Ontario"), and a guide with ideas but no day-by-day plan says so.

## 93. Ask someone out (Dec 23, 2026, Brenden's request)

- **It's for someone you already know or are talking to.** You pick up to four ideas and five days, send one link, and they pick one of each and say yes without an account. There's no browsing or matching with people.
- **It stays quiet.** The way in is one line on "Plan a night out", plus search. It has no tab and no place on Home. Brenden: "don't make it the focus of the app".
- **It sits on an ordinary plan** with a row in `date_asks` (supabase/047), so calendars, reminders and the plans list work. `lib/dateAsk.ts` has the rules, `lib/dateAskStore.ts` the small reads other files need.
- **One link takes one yes.** After that, anyone else who opens it sees only that it's been answered. The link's preview picture never shows the ideas, the day or the answer.
- **A no is easy.** It needs no name, never buzzes the sender's phone, and can't be answered with new days. "Another day" can.
- **No typed addresses.** The link can reach anyone, so your own ideas and notes can't hold street addresses, phone numbers or links.

## 94. Home and Reels look new when you come back (Dec 23, 2026, Brenden's choice)

- **Why.** Home's top 24 ideas were the same all day, and Reels ran out after three posts. The study behind this: "How feed algorithms work, and how to improve Lively's".
- **Refresh on arrival or on request, never while someone is looking.** A visit ends after half an hour away (`lib/visits.ts`). Ideas shown on an earlier visit lose up to 1.5 points, half of that after four days, so good ones come round again. Within a visit the order holds still.
- **Pull down for a fresh feed** (`components/PullRefresh.tsx`), or tap the tab you're already on. Coming back to an open app after three hours does it too, unless something is open or being typed. The time comes from the server (`/api/refresh`), because shown ideas are stamped with its clock.
- **Rows on Home count as seen too** (`IdeaShelf`), but only the cards that were really on screen.
- **Reels goes on:** new posts, then events, places, ideas and official videos, then posts you've watched and your own older ones, then more things to do. This replaces "the feed ends" in 32 for the unfiltered Reels tab. Filters, Friends and skill videos still end, because they show only what was asked for.
- **Lively's cards never pass for a person's post.** They look pinned and say "From Lively". Nothing sits on top of YouTube's player.
- **Watching orders your feed but doesn't teach taste yet.** That waits until there are a few hundred posts.

## 95. Planning big days (Dec 23, 2026, Brenden's request)

- **One place for every occasion.** `/occasions` takes a sentence ("birthday dinner for 8, she loves sushi, under $50") or a tap. Details are always optional. `lib/occasions.ts` has the days, the words and the reading of a sentence, with no AI service and no database.
- **Big days come up by themselves.** From 31 days before (`LEAD_DAYS`) each one shows on Home, soonest first, and anyone can hide one. It's never a notification. Brenden: "That's not a good thing to send notifications about."
- **Dates are worked out or looked up, never guessed.** The Super Bowl and Lunar New Year have a small table by year. A year that isn't in it doesn't come up.
- **Offers are only ones somebody posted:** promotions in What's on and deals on a business's own listing. When there are none, the section isn't there.
- **Opening hours for a holiday** come from a named source in `lib/data/holiday-hours.json`, matched by hand, and the page says to call.
- **What you type about someone stays with you.** Tastes are in the page address, not saved, and never go into the plan: the birthday person can open the plan too.
- **A plan is an ordinary plan** with stops and votes (`planOccasion` uses `createPlan` and `addNight`), so invites, reminders and texting a link all work.

## 96. "See more" on reels and posts (Dec 23, 2026, Brenden's request)

- **Notes, a recipe, and products or links, in a sheet you pull up** from the button on the side of a reel. It's also on the post's page and on Home. Everyone can add one, when posting or later; businesses can fill it from the products on their page.
- **One table** (`post_more`, supabase/049) with the content as one piece. `lib/moreKinds.ts` has the rules, `lib/postMore.ts` saves and reads. Until the update runs, nothing about it shows.
- **Links open exactly as pasted.** They don't go through `/go`, so Lively's referral IDs are never added to someone else's link. The site's address always shows beside it, and only https links are allowed.
- **"I earn from these links" is shown to everyone.** It's separate from Paid partnership, because someone can earn from links without being paid for the post.
- **Businesses see totals, never people:** how often it was opened and each link tapped, once per person a day.
- **A recipe can be saved** to someone's own recipes, privately, with credit and a link back.
- **Not here:** selling inside Lively, and checking other shops' prices or stock.

## 97. Section cards as you scroll Home (Dec 23, 2026, Brenden's request)

- **What.** "Explore new hobbies", "Try a new place to eat" and five more (`lib/homeSections.ts`). Each opens a section from the round buttons at the top, because people scroll past those without finding what's inside.
- **In the feed, not a pop-up.** Nothing covers the page and there's nothing to close.
- **One real example each,** picked by the same taste rules as everything else, with the reason. The photo and button open the section; the line below opens the example. "Explore new hobbies" opens the kind of hobby in the example, so the first tap already fits.
- **Hobbies and food come first for everyone;** the rest follow by interest. Side hustles only show for people into work and money ideas.
- **No example with a real photo, no card.** Places to eat need a photo from their own website, and chains are left out.
- **Spacing:** three on the page, then every other batch as you scroll, taking turns with events. Big days (New Year's Eve, birthdays) have their own spot higher up.
- **Fixed on the way:** `hasRealPhoto` called every mapped place photo-less, even with a photo from its own website, so local places hardly showed on Home, in swiping or in Reels. Its own photo now counts.

## 98. Renaming a board (Dec 23, 2026, Brenden's request)

- **Tap the name to change it.** It was a box partway down Customize, then Style. Now the name of the board you're on (top row, with a pencil), its title on the board, and the pencil in More all open one small sheet (`components/board/RenameBoard.tsx`). Boards inside a board work the same way from their title and More.
- **One name.** A separate board's title is always its name (`toBoard` in `lib/boards.ts`), so the two can't drift apart. Your Life Board's own name now shows in the top row too, and leaving it empty brings back the usual one.
- **Only the owner renames a separate board**, as before. Friends who can edit it don't see the pencil.

## 99. Connect your calendar (Dec 23, 2026, Brenden's request)

- **Connect once, and your calendar follows.** `/calendar` gives each person one private address that Apple, Google and Outlook keep reading (`supabase/050`). It needs no developer account, app review or sign-in with those companies, so it worked the day it was built.
- **What it can't do.** The calendar app decides how often it looks, and Google can take a day. Google's phone apps can't add one, only a computer can, and the page says so. Instant changes, and seeing when someone is free, need Google's and Microsoft's own sign-in and review.
- **The link works for whoever has it, and calendars get shared,** so entries hold what, when and a public place. Never a home address, a booking code, a note somebody wrote, or who's coming. A date shows the place, not that it's a date.
- **The feed sits at `/calendar/feed/`, not under `/api`,** because Google obeys robots.txt. Business schedules under `/api/page-sections/` are now let through for the same reason.
- **Every "Add to calendar" button is one component** (`components/calendar/AddToCalendar.tsx`) with Apple, Google and Outlook. A connected person is told when it would show twice.
- **A time only counts when it can't be read two ways** (`timesIn`). "7:30" alone stays an all-day entry with the time in its notes. Booked travel and trips are all-day, because they may be in another time zone.
- **Taking back "I'm going" also clears the day it put on your Life Board,** or your calendar would still show it.

## 100. Reels is only members' posts (Dec 23, 2026, Brenden's request)

- **Posts from Lively accounts, nothing from outside.** No YouTube and no long run of suggestions after the posts. This replaces "Reels goes on" in 94. Home keeps its official videos.
- **Every tenth place is one thing to plan** (`lib/reelSuggestions.ts`): an event, a place, a hobby. It's picked by the topics of the posts just above it, then likes, saves and what they've watched, and says "From Lively". Every third asks if they'd like to make it a date.
- **Fewer than nine posts, no card.** A short feed ends with an invitation to post and "Watch again". Filling the gap with something else would hide that Reels is people's own.
- **Filters, Friends and skill videos have no cards,** because they only show what was asked for.
- **Home has two official videos at most** (`MAX_OFFICIAL`), only while there are fewer than eight posts, and none further down. Any member's post opens the page before an official video does. Brenden: "a couple of things of YouTube is fine temporarily", but Lively's own content leads.
- **A refresh has to be seen to work.** What was at the top moves down, reels they've watched come in a new order, and a line says what happened, including "No new reels yet". It also takes a shorter pull: 120 points of finger, down from 180.

## 101. Posts look right wherever they show up (Dec 23, 2026, getting ready for launch)

- **Reels shows a post in the shape its owner chose.** Only full-screen (9:16) posts fill the screen. Wide, square and portrait ones used to lose their sides; now they're whole, over a soft copy of themselves (`fillsScreen` in `lib/postMedia.ts`). On Home, wide and square videos keep their shape too.
- **A video always has a picture.** Search, chat cards, link previews, the studio and the curators' lists use the video's still (`pictureOf`, `pictureSql`). A new place that shows a post as a picture should use one of these, never `media_url` alone.
- **Businesses post through the same screens as everyone.** The dashboard had its own quick upload that skipped cropping, the smaller video copy and the still. "Share a post or reel" now opens `/new?place=<listing>`, already tagged to their listing.

## 102. Customizing a board in place (Dec 23, 2026, Brenden's request)

- **You see the change as you make it.** Customize was a menu, then Style, then a sheet more than three screens long that covered the board. Now it opens one low panel (beside the board on a computer) with the whole board in view: Look, Colours, Layout, Words, Photos (`components/board/CustomizePanel.tsx`).
- **Undo on every step,** and "Surprise me" mixes a look, colours and a font. Trying things is safe.
- **Hold any piece to change just that one,** or tap it while customizing: photo, name, size, shape, order, take it off. A right click does the same on a computer. On a board you arranged yourself, it opens the arranging tools with that piece picked.
- **Boards inside a board use the same panel,** and can have a ready-made look too, or "Same as board".
- **Three buttons on the board:** add, Customize, and More. Plan, Move things around, who can edit it and what it sits inside are in More.
- **The panel's tools open under your finger while holding,** so the lift that ends a hold is ignored (`quietLift` in `components/Board.tsx`).

## 103. Journals on the board (Dec 23, 2026, Brenden's request)

- **A journal is a piece of the board** (`journal` in `lib/boardPieces.ts`), added like a list or a note. Its pages have their own table (`supabase/051_journals.sql`), so years of writing never travel with the board. Until it runs, journals stay hidden.
- **Daily or weekly, and yours to design:** six ready-made ones, then the name, page colour (or the board's own), paper, writing, and up to eight questions of your own. Switching between daily and weekly keeps every page; older ones are under Look back.
- **A diary and a goal tracker in one, and goals are optional** (Brenden, Dec 24). A goal is either so many times a week, ticked off on each page, or a number to reach that each page adds to. They're set in the journal and marked on its pages, so there's no second database update. Writing can be turned off to keep only the goals. Goals like a body weight or a bench press, where the latest number counts, stay with the board's Progress goal.
- **Always private.** It can't be shared, even on a board edited with friends, and the server refuses. The tile shows which days have a page and how they felt, never the words. Nothing in it feeds recommendations.
- **It sits beside Journey, not instead of it.** Journey is the list of firsts. A page offers what you tried or planned that day to write about, and the Journey tab lists your journals.
- **Writing is never lost quietly.** Pages save as you type. If the same page changed on another device, you choose which to keep (`savePage`). Deleting a board with a journal in it moves the journal up; only deleting the journal itself deletes its pages.
- **Page photos use the private album storage,** filed under `jr:<page>`, which no section can be named, so they never appear on the board or in the story picker.
- **No streaks and no reminders.** Reminders could come later through phone alerts, if people ask.

## 104. Find friends on Home (Dec 24, 2026, Brenden's request)

- **A row of people you probably know, to slide through and follow without leaving Home** (`components/home/FriendFinder.tsx`), right after this weekend's events. It replaces the "Lively is better with your people" box, so inviting is its last card.
- **Still no strangers.** People already in a group chat or going to a plan with you now count as a real link too, beside followers, invites and friends in common. A date invite never does.
- **With nobody to suggest, it's a search and an invite.** Most new members start there, and random members in that space would be neither useful nor private.
- Suggestions start from the people near you instead of looking at every member, because Home asks each time it opens.

## 105. Faster refreshes (Dec 24, 2026, Brenden's request)

- **Pull to refresh is one trip to the server, not three** (`lib/refreshFeed.ts`, a server action). It saves what they just saw, marks the feed as fresh, and the new page comes back in the same answer. If a new version went live while the app was open, the action no longer exists, so `PullRefresh` falls back to the old way through `/api/refresh`.
- **A pull that starts on a video counts in the iPhone Home Screen app.** A YouTube player keeps its touches to itself and nothing may be drawn over it, so pulling on the video Home opens with did nothing. There, Home now watches for the page stretching past its top. In Safari, start the pull above the video.
- **The first page after a quiet spell answers from memory.** Listings and photos up to 6 hours old are shown at once and a newer copy is read after the page is sent (`lib/afterPage.ts`). With few visitors, nearly every visit used to wait for all of them. A hidden listing can appear on one more page this way; its own page always checks.
- **What someone saw is saved in one trip**, not one per card, and the login check brings `onboarded` with it, so no page asks for that separately.
- Date formatters are slow to make: make one and reuse it, never one per item.

## 106. Share your board in other apps (Dec 24, 2026, Brenden's request)

- **A Share button on the board itself** opens a picture of it, made in the board's own colours and layout, with the Lively logo, "Make your own board" and our address along the bottom. Story (9:16) or Post (4:5). `lib/boardPicture.ts` picks and places, `app/api/board/picture` draws, `components/board/ShareBoard.tsx` is the sheet.
- **It goes through the phone's own share menu,** where Instagram, TikTok, Snapchat and the rest appear. A website can't open Instagram's story maker directly with a picture; only an app from the App Store can. Only the picture is passed on, because adding a link or words can make Instagram disappear from that menu. The link is a separate button, for Instagram's link sticker.
- **The picture is ready before you tap Share,** since phones only open the menu straight from a tap.
- **Built from what visitors would see** (`forVisitors`), so notes, dates, places, plans, journals and albums can't be in it, and what friends added to a shared board stays out. You can leave anything else out before posting. Works on private boards too, because you're the one posting it.
- **Photos: your own uploads and free stock photos only** (`mayPost`). A business's photo or someone else's post would need a credit or their yes, so those show as words. It also means the server never fetches an address someone pasted.
- **Copying the link** turns on the public page for your Life Board, as before, and the sheet says so and can turn it off. Other boards have no public page, so their link invites people to Lively.

## 107. Workout plans, cookbooks and your own lists on the board (Dec 24, 2026, Brenden's request)

- **Three "books" that live on a board:** a workout plan, a cookbook, and a list of your own (books, movies, wish list, gifts, plants, or from scratch with your own details). Each is one piece (`lib/bookKinds.ts`), opens over the board, and has its own page colour, writing and cover. Screens inside one are steps in the phone's history, so Back goes up a screen (`useScreens` in `components/board/books/shared.tsx`).
- **What the research said.** People leave workout apps over limits on how many routines they can make, programs that can't be bent, and clutter; recipe apps over paywalled scaling, meal plans and shopping lists. So nothing here is capped in a way someone would meet, everything ready-made can be changed, and extras stay folded away until wanted. Much of what's written on this is by app makers, so it was used for what people ask for, not for numbers.
- **Workouts are forgiving.** A plan is by set days or simply in order. A missed day still counts any other day that week. Training in a flexible order gave similar strength gains to a fixed one in a small 2017 trial (Colquhoun). There are no streaks.
- **A weight goes up only after every set reached the top of its reps,** by an amount you set or turn off. The workout you're in the middle of is kept on the phone, and saving it twice never adds it twice.
- **What you did is yours alone.** `workout_logs` (`supabase/052_board_books.sql`) is only read by the person who did it, even when friends share the plan, and it outlives the plan. Until that file runs, all three stay hidden.
- **Cookbooks point at recipes instead of copying them:** your own (shared with /food), Lively's, or a member's shared one. An unshared recipe opens only for friends on a cookbook its writer put it in (`by`, set by the server).
- **No importing from a web address.** It would mean reading other sites' pages, which needs approval first. Pasting a whole recipe or plan sorts it into parts, and a link can be kept as a link.
- **Scaling leaves cooking times and amounts inside the steps alone,** and says so. Timers only ring while Lively is open, and the page says that too.
- **Deleting a board moves these up** instead of deleting them, like journals. Visitors to a board never see them.

## 108. Your 2026 in Lively (Dec 25, 2026, Brenden said yes to the idea)

- **A year as up to eight pages at Instagram's story size,** at `/recap/2026`: cover, numbers, firsts, favourites, nights out, month by month, photos, and one page for the whole year. A page with too little to say is left out (`yearPages` in `lib/yearKinds.ts`).
- **Made for people who joined last week.** Pick up to 20 photos at once and each becomes a Journey entry on the day it was taken, read from the photo before those details are removed. Someone says whether it was a first, a new place, a night out, a trip or just a memory. Only firsts count as firsts, here, on Home, in the Journey and in the monthly recap.
- **No database change.** What kind of moment it was is the opening line of the entry's note ("A night out."), which also reads well in the Journey.
- **Drawn on the phone** (`components/year/paint.ts`), so what plays is exactly the picture that's shared, and the server does nothing. Every page is drawn before Share can be tapped, because phones only open their menu straight from a tap.
- **What never goes in:** notes, journals, albums, dates with someone, friends' names (only a count), and photos of businesses or other people's posts (`mayPost`). Anything else can be left out by hand.
- **Home shows it from Dec 24 to Jan 14** and it can be hidden. In January the "recap is ready" notice points to the whole year.

## 109. A 2027 board with friends (Dec 25, 2026, Brenden's request)

- **One page for a group of friends** (`/2027`): everyone's own list of goals and things to try, a shared list of things to do together, and cheers. `lib/yearBoards.ts` and `components/year/`, tables in `supabase/053_year_boards.sql`. Until that runs, it stays hidden.
- **Its own page, not another collage.** A Life Board shows saves and photos. This one is about people, progress and cheering, so it has its own layout and a link beside your boards.
- **Nobody is put on a board.** Friends are asked and say yes or no, and a no is quiet. The invite link opens to anyone and shows the board's name and who's on it, never goals. The person who made it can turn the link off, and turning it on again makes a new one.
- **Inviting is the usual list** (friends, group chats, anyone by name, a phone number, a link). A new person who signs up from the link lands straight back on the board, before the set-up questions, like plan invites.
- **Cheers are set phrases,** so there's nothing to moderate, and they show names, not a score. No streaks, no ranking of who's done most.
- **Few alerts.** An invite can buzz a phone. Everything else waits in the app: finishing things and cheering at most once a day for each friend, and one check-in a month if something's still open.
- **It outlives its maker.** If they leave or delete their account, whoever has been on it longest looks after it. Your own list leaves with you.
- **The picture for Instagram has only your own list,** never a friend's name or goal.
- The suggestion on Home ends January 31. After that Home only shows it to people on a board.

## 110. Macros in the food diary (Dec 25, 2026, Brenden's request)

- **Protein, carbs and fat are part of the food diary,** not a separate tracker: each food, each meal, the day, and the last 7 days. The diary now starts on "Calories and macros", with "Just calories" and "Just the food" one tap away.
- **Your own daily targets in grams** (`supabase/054_macro_targets.sql`). Until that file runs, everything else works and the target boxes stay hidden.
- **The rules from section 39 still hold.** We never suggest a target, being over looks the same as being under, and three targets that add up to under 1,200 calories aren't accepted.
- **Calories left blank are worked out from the grams** (4 for protein and carbs, 9 for fat), only for food typed in by hand.
- **The 7-day average leaves out today and days with no macros,** so an unfinished day doesn't pull it down. Things without macros are counted out loud under the day's totals.

## Boards without edges (Dec 25, 2026, Brenden's request)

- **You can keep going in every direction,** on every board. Dragging has no edges, a flick stops before the last of the board leaves the screen, and "Back to your board" shows when nothing is in view.
- **On a board you arrange yourself, pieces can go anywhere,** also left of and above where it started. A piece held at the side of the screen keeps going, and something new lands in the middle of what you're looking at. Ready-made layouts still place their own pieces; "Move things around" turns one into your own.
- **There is a last point, 2,000,000 pixels each way** (`FAR`), about 5,000 phone screens. Past that, phones draw blurry and shaky. The counts that remain (2,000 words and shapes, 5,000 saves on a separate board, 2,000 plan pieces) only stop a broken page from filling the database. The old limit of 60 words and shapes dropped the 61st without saying so.
- **Photo storage limits stay** (300 photos a person), because those cost money.
- **A spread-out board opens on the part around its name** (`layOf`), so it never opens as specks. "See the whole board" still shows all of it. Pictures for sharing use that same part.
- **Only what's near the screen is drawn** once a board has more than 40 pieces. The rest keeps its place, name and button, so keyboards and screen readers still reach it.
- **On profiles and shared links** a board shows that main part, with "See the whole board" opening the rest over the full screen.

## 111. Activities for all ages (Dec 25, 2026, Brenden's request)

- **54 new ideas in both cities,** such as jigsaw puzzles, euchre, tai chi, lawn bowling, rug hooking, family histories, cookie decorating, skincare and repair cafés. Each has its own description, photo, and places or links.
- **No "for seniors" or "for girls" labels.** Everything is suggested by interest and open to everyone. The one exception is a club that sets an age itself, such as the City's 55+ centres, where we say so.
- **Learn a skill has a new area, "Beauty and style",** plus card games, puzzles, band instruments, preserving and more. The first skills shown are a wider mix.
- **Three real London places added:** Kiwanis Seniors' Community Centre, Hamilton Road Seniors' Centre and London Bridge Centre.
- No database change. The ideas and places add themselves after a deploy.

## 112. "Who can see" says when it's already on (Dec 25, 2026, Brenden thought it was broken)

- **The setting was saving; the sheet didn't look like it.** Opened on a board already set to Everyone, it ended in a greyed-out "It's set to everyone", which read as "it won't let me".
- **No greyed-out button when there's nothing to change.** The choice that's on is marked "On now", and the sheet ends with "Everyone on Lively can see it now." and a Done button that closes it.

## 113. More colour combinations (Dec 25, 2026, Brenden's request)

- **60 instead of 24,** in four groups (Soft, Bright, Earthy, Dark) so the longer list stays quick to look through. `THEME_MOODS` in `lib/boardTheme.ts` holds the groups, and "Surprise me" under Colours picks from the group that's open. Profiles use the same ones.
- **A new combination is six colours, not three:** background, words, accent, and three more (`popsOf`) for the shapes behind photos, so the Shapes layout matches the board.
- **The first 24 are unchanged,** including the shared set behind their shapes, so nobody's board looks different.

## 114. An age range you can choose to share (Dec 25, 2026, Brenden's request)

- **Brenden asked for age to help pick what appeals, without discriminating.** This changes one line of section 81, where age wasn't used at all. Gender still isn't.
- **Optional, three broad ranges** (18 to 34, 35 to 54, 55 and over), asked at set-up and in Settings. Off until someone picks one, and "Rather not say" clears it. We still never store a date of birth.
- **It can only lift ideas, never lower or hide one.** The most it adds is 0.4. Picking an interest adds 2, and the lift shrinks with everything Lively learns. If someone passes on a topic, it stops for that topic.
- **Never for jobs, courses, prices, paid spots, events, posts or people.** Nobody else sees it.
- **"Why this?" says so** when the age range is the only reason.
- **Where the leanings come from:** `lib/ageRange.ts` names the surveys. The differences they show are small, which is why the lift is. Crafts and card games are our own judgment.
- **Database: `supabase/057_age_range.sql`.** Until it runs, the question stays hidden and nothing changes.

## 115. The New Year's goal tracker (Dec 25, 2026, Brenden's request)

- **The same page as the 2027 board, not a second one.** "Just me" and "With friends" both start a board. With nobody else asked, it shows only your goals, and friends can be invited any time. Tables: `supabase/055_goal_tracker.sql`, which has to run before this version is published, because without it `/2027` hides itself.
- **Four ways to track:** tick it off, count up, so many times a week, or get a number from where it is now to where you want it. The words usually say which ("Work out 3 times a week", "Save $2,000"), and it can be changed later.
- **Progress is a list of entries** with a day and a note, so a missed day can be added and a mistake taken back. Goals that go up by one get a +1, on Home too. Notes on your own goals are never sent to friends.
- **"On track" or what this month needs,** worked out to the end of the month. It never says someone is behind. No streaks, and a weekly goal simply starts over on Monday.
- **Any goal can be private.** Friends don't see it, its count, or that it exists, and it stays out of the shared picture. A number like body weight is up to the person to add, so Lively doesn't suggest one.

## 116. The AI helper, built and switched off (Dec 25, 2026, Brenden's request)

Brenden wants an AI in the app that can "adjust the boards, update things like my fitness programs, calories or recipes", and asked for the framework first. No AI account, key or paid call was made.

- **The AI never writes anything.** It can read, and it can suggest. A suggestion is a card with before and after, kept in `helper_changes` until someone presses Save. Saving goes through the same functions as a change made by hand, so every check and limit still applies, and each step gives back the step that undoes it.
- **What isn't on the card can't be saved.** The card is worked out from the data itself (`lib/helper/outline.ts`), not from what the AI says it did. `tests/helper.test.ts` changes every detail and checks a line shows.
- **Nothing is written over.** If the thing changed after the suggestion, saving or undoing stops and says so.
- **Off means off.** Members see no page, link or mention until `HELPER_MODEL`, `ANTHROPIC_API_KEY` and `HELPER_FOR=everyone` are all set. Admins get a practice version with a few fixed phrases that never contacts an AI.
- **Each person turns it on, and the food diary is a second, separate yes.** Without that yes the AI isn't even given the diary's tools. It never opens journals, messages, bookings, photos, logged workouts, or what a friend made.
- **It can't make up calories.** A number has to come from Lively's food list or the person's own words, checked in code. It never proposes a calorie target, and the 1,200 lowest still holds.
- **It can't delete** boards, plans or recipes. It can take something off a board, which only hides it.
- **Two spending limits:** dollars a month for the whole app, checked before every call, and messages a day for each person. Ready for three Claude sizes, so the choice is one setting.
- **The conversation isn't kept.** It lives in the browser until the page closes. Suggested changes are kept 30 days so they can be undone.
- **Someone who sounds in crisis gets the support card,** and their words aren't sent to an AI.

## 117. Taps between pages are nearly instant (Dec 25, 2026, Brenden's request)
- Measured first: every tap took 350 to 450 ms, longer than loading the page from scratch, because of the loading screens (see "Speed"). They're gone; `tests/keptPages.test.ts` keeps them out.
- The other bottom tabs are fetched about a second after a page settles, code included (`components/going.ts`), at most once a minute, and not for people who asked their phone to save data. Tapping one then needs no trip at all.
- The main browsing pages stay in the browser for 5 minutes after a visit (Life Board 1 minute), so going back is instant. The list is `lib/keptPages.ts`. Messages, notifications and plans with friends are never kept.
- Kept pages must never hide something you just did. Everything that saves goes through `call()` in `lib/client.ts`, which marks kept pages as old (`lib/ownChange.ts`); the next tap on one drops them and loads fresh. Code that saves with plain `fetch` must call `changedSomething()`. Buttons that open a page use `useGo()` instead of `router.push`.
- What friends change can be up to 5 minutes old on a kept page. Pulling down, or tapping the lit tab, is always fresh.
- Profiles and Life Boards ask the database for everything at once instead of one after another (profile 122 to 76 ms on our test server, board 99 to 76). Saved posts' pictures come in one query (`postCovers`).
- `/api/cron/warm` runs every five minutes so the server stays awake. It never reads the listings itself, only checks copies already in memory, so it can't use up the database allowance. It costs next to nothing on Vercel Pro and needs no secret.
- Listings are about 5 MB a city, and Supabase counts every byte sent (its free plan includes 5 GB a month; reading them again every two minutes had used roughly that in five days). A server now asks for one short mark first (`lib/sameRows.ts`) and reads the rows again only when something changed. Do the same for any other big table that's kept in memory.

## 118. Others see the board its owner made (Dec 25, 2026, Brenden: "It won't let me display it the way I designed it")

- **The setting was on, but the picture was wrong.** Visitors got the same pieces laid out for a web page, so in six of the eleven layouts they landed in different places, and the line under the name was missing. The public link ignored the design completely.
- **One layout for everyone.** `components/board/Fitted.tsx` lays the board out exactly as the owner's canvas does (`layBoard`) and shrinks it to the width of the page. "Look closer" opens it over the full screen, to drag and zoom. Don't write separate visitor styles for a layout.
- **The public link shows the design** when the board is open to everyone "The way I designed it" (`linkedBoard`). A friends-only board stays a simple grid on its link, because a link can reach anyone.
- **What stays private hasn't changed:** notes, dates, addresses and "Curious" or "Planning" tags are still the owner's only.

## 119. Lively picks up a new version by itself (Dec 25, 2026)

- **An app on the Home Screen can stay open for days,** still running the version it was opened with, so fixes seemed not to arrive.
- **It loads the new one as you come back** after 30 seconds or more away, if nothing has been touched or typed, nothing is open or playing, and the page is only for looking (`mayReload` in `components/newVersion.ts`). Otherwise your next tap on a tab loads it, unless you've typed something on the page or a sound is playing. It asks nothing extra of the server: `/api/live` already ran, and now also says which version is live.

## 120. More layout features (Dec 25, 2026, Brenden's request)

- **Six more ready-made layouts:** Columns, Checkerboard, Bubbles, Arches, Banners and Film strip. They're the same tiles in new CSS (`app/board-layouts.css`), so photos, dates and names work as on the others, on shared boards too.
- **Fine-tuning** (space, corners, frame, hide names) sits under Layout in Customize, only where it applies (`finePartsFor`). Tapping a choice again goes back to how the layout comes. A section adds its own on top of the board's.
- **Headings and dividers** are two more kinds of card. On tile layouts each takes a row of its own, and tiles never slip past it (`rowsOf`). They use the board's text colour unless one is picked.
- **Four more text styles:** Poster, Elegant, Tall and Handwritten, as open-licence font files we host, so they look the same on every phone. A font only downloads when a board uses it.
- **On the 36 newer colour combinations, saves without a photo take the board's accent colour** instead of Lively green.
- No database change: it all lives in the board's saved style.

## 121. Lighter photos and first opens (Dec 25, 2026, Brenden's request)
- **Unsplash photos are asked for at quality 50, not 70** (`lib/photos.ts`, and `smallPhoto` for older addresses). Side by side they look the same, and they're about 30% lighter. Small pictures use `smallPhoto(url, 300)`: What's on went from 2.3 MB of photos to 0.6, Music from 1.9 to 0.5.
- **Wide photos at the top of a section use `heroPhoto()`** (`lib/hero.ts`), which gives phones their own size and asks for it first.
- **New uploads are at most 1600 pixels a side** (was 2560), about a third of the size and sharp on any phone. Older posts are unchanged.
- **Photos further down a page wait** until they're near (`wait` on `Img`). A plain `<img>` without `loading="lazy"` is fetched first, even on the "not found" page, whose three photos came along with every page of the app.
- **Food sends its first 60 places with the page** and the rest right after (`/api/food/places`). Toronto went from 281 KB to 22.
- **Bars and circles no longer fetch ahead by themselves.** Those 20-odd small requests per page made taps no quicker in testing. The tabs still get ready (section on taps above).

## 122. A simpler start (Dec 25, 2026, Brenden: "It needs to be really easy to use and get started. Especially with the boards")

- **"Get started" is on the first screen of every phone.** On a phone the front page is exactly one screen tall, and the drifting photos take whatever height the words and buttons leave.
- **The board's plus shows four choices:** photos, an idea of your own (or something you saved, on other boards), a note and a checklist. Everything else is behind "More to add", in the same order as before. Shapes stay in view on "Your own" boards.
- **"New board" stays at the right edge of the row of boards,** however many there are.
- **First plans can really happen on the day.** Day trips follow the seasons in `lib/trips.ts` (`readiness`), festivals and home games are never suggested as a first plan because they run on their own dates, and tonight leaves out day trips and things named for another day (`forTonight`). The day starts on Saturday, or tomorrow, rather than tonight.
- Not done yet, waiting on Brenden: making a board before signing up, asking new boards a question and filling them in, counting who finishes a first board.

## 126. First boards start with your own photos (Dec 26, 2026, Brenden: "encouraged to make their first board with their own photos not random events", "allow them to skip any of the steps")

- **Set-up is photos, interests, ideas, plan, and each step can be skipped.** Photos come first and become the board straight away, in one of four looks. They're filed like any other "My photos" (`board_photos`), so only their owner sees them unless they turn on showing them (123).
- **Ideas are never put on a board for someone.** Five at a time are offered after the interests, and only the ones they tap are added. Skipping the interests skips the ideas too, because without them the ideas would be random.
- **The plan step only appears if they picked something that can be planned.**
- **Leaving halfway loses nothing:** photos are saved as they're added and show again next time.
- **An empty board asks for photos first** and offers ideas underneath.
- **Sign-up asks for the password twice,** says when they match, and can show them. The reset page already asked twice.
- **A board with fewer than five things on it opens showing all of them,** instead of zooming in to fill the screen and past the photos.
- **A team's games run on their own dates,** so they join festivals as things we never suggest as a first plan.

## 123. Your own photos on a shared board (Dec 26, 2026)

- **Why:** Brenden's Life Board is made of their own photos, open to everyone, and looked empty on their profile. Photos added with "My photos" were never shown to visitors.
- **"Show my own photos too"** sits in "Who can see it", for each board. It's off until the owner turns it on, only changes there, and is forgotten on "Only me" (`style.pics`, beside `look` and `plans`).
- **What shows:** the owner's own photos that are still on the board, with captions. Never the day they were taken, one taken off the board or in a hidden section, a journal's, a shared album's, or a friend's on a board made together. On the Life Board they need "The way I designed it".
- **Every photo is checked each time it's opened** (`openPhoto` in `lib/boardPhotos.ts`), by the same rules. Without an account, only while the board is open to everyone and its public link is on. A visitor's browser keeps a photo for five minutes, so turning it off works.
- **Your profile says so** when a shared board has photos others can't see, with a button to show them. Members can report a photo they're shown.

## 124. Saving photos from a board (Dec 26, 2026, Brenden: "Make it so you can save a photo or multiple photos from the life board especially for shared boards")

- **Pick one or many and save them to the phone or computer** (`components/board/SavePhotos.tsx`). It has its own button on boards and albums made with friends, and is under More on every board. Holding a photo, or opening one, saves just that one.
- **An iPhone only puts pictures in Photos from its own share menu,** so there the photos go through that, 25 at a time. Android downloads them one by one. A computer gets one zip file when there's more than one.
- **What can be saved:** photos added by the people on the board, and free stock photos. A business's photo, or a post by someone who isn't on the board, can't (`savablePhotos` in `lib/savePhotos.ts`).
- **Only people on the board can save.** Visitors to a board that's open to friends or everyone get no save button. The words next to "share this photo" now say friends can save it too.
- Saved photos are the size Lively keeps, at most 1600 pixels a side. No database change.

## 125. What a post is about is optional (Dec 26, 2026, Brenden's request)

- **You can share without a category, place or skill.** "What's it about?" is marked optional, and "Other" is there for anything that doesn't fit. Only the "I made this" tick is still needed.
- **"Other" isn't a Reels filter,** because it says nothing about a post. Posts with "Other" or nothing show in the feeds as usual, just not when someone filters by topic.


## 129. Who sees a board is on its own name (Dec 26, 2026, Brenden's design)

- **The separate "Everyone" button is gone.** Every board's name shows a lock, people or globe. Tap the board you're on for who can see it, Rename and Invite. Any other board's name opens it, and the arrow beside the name opens the same choices without leaving (`components/board/BoardAccess.tsx`).
- **"New board" sits beside the names, never over them.** It's just the plus on phones once you have another board.
- **Any number of boards can be open to everyone.** That already worked, but nothing said so. The list on your profile and in Settings now changes each board on the spot.
- **Every board can have its own public link**, only while it's open to everyone. Closing or deleting the board ends its link, and opening it again doesn't bring the link back until you copy it. The Life Board's link works as before.
- **Pictures for other apps include your own photos** on a board where you chose to show them.

## 126. Notes on single photos (Dec 26, 2026, Brenden: "Make it so you can add notes to individual photos on the board")

- **Every photo on a board can carry a note:** your own photos, photos you placed as a card, and saves. Tap the photo and write; it saves by itself. Holding a photo has a Note button too. A small yellow mark on the tile shows which ones have one.
- **Who reads them:** only you, or everyone who edits the board when it's shared. Visitors, profiles and public links never get them. A photo you keep to yourself on a shared board keeps its note to yourself too.
- **A save already had private notes,** so on your own boards that is its note, now at the top of its sheet. On a board made with friends its photo gets a note everyone there can read, and "Your private notes" stays separate.
- **No database change.** Notes sit under "notes" in the board's style row, but `cleanStyle` never reads them, so nothing that shows a board can pass them on. Only `lib/photoNotes.ts` reads and writes them. Any new query that saves a style must use `keepNotes`, or it wipes them.
- A photo that goes back to its owner takes its note along. Photos moved into a shared album leave theirs behind, because friends would see them.


## 127. Home shows Lively's own videos only (Dec 26, 2026, Brenden: "Don't have YouTube videos on the home, have a focus on the videos from Lively")

- **No YouTube on Home,** not even while there are few posts. This replaces the official videos in 79 and the "two at most" in 100.
- **Videos lead.** Home opens with somebody else's video, a new one if there is one, then goes two videos to a photo (`videosLead`, `mixMedia` in `lib/homeMix.ts`). A video they've already watched steps behind anything new.
- **With few posts there are few videos.** The gaps are filled by things to do, never by outside or sample videos. With no posts at all, Home opens with a photo of the week's pick.
- **Official videos remain only on some event cards in Swipe,** opened full screen, and only after pressing play. The trailers and the hockey clip were for Home, so they're gone.
- **The round buttons at the top slide along by themselves** (Brenden: "Have the items at the top moving"), slowly, to the end and back, so people see there's more (`components/home/Drift.tsx`). A touch stops them for good, a mouse resting there pauses them, and they stay still with Reduce Motion on. Only on Home.

## 128. How many messages are unread, on Lively's icon (Dec 26, 2026, Brenden's request)

- **The number is unread messages,** not chats and not other notifications, so one message shows 1 and two show 2. Muted groups and blocked people don't count (`lib/unread.ts`). The numbers inside the app still count chats.
- **Phone alerts carry it.** While Lively is closed, only an alert can change the icon, so it needs "Turn on phone alerts". Nothing is asked for anew.
- **More messages in the same chat update the alert that's there** ("Bo sent you 3 messages") without a sound, where they used to send nothing for 10 minutes. The phone still buzzes once per chat until you look. A stranger's request still alerts once.
- **It goes down as you read,** and alerts for chats you've read leave the lock screen. Logging out or switching accounts clears it.
- **iPhones (iOS 16.4 and later, from the Home Screen) and computers show the number.** Android decides for itself: most phones show a dot while an alert is waiting.

## 130. Changing your username (Dec 26, 2026, Brenden's request)

- **Any free username, any time,** in Edit profile or from the sheet behind your username. The form says whether a name is free as you type; the database's unique index has the last word.
- **Old links keep working.** Earlier names are kept in `profile_style.formerNames` (no database change). `/u/`, `/messages/` and `/stories/` send an old name to the new one (`movedTo`), unless someone else has taken it since. Someone you blocked isn't told the new name. Links in alerts people already have are rewritten.
- An old name is free for others right away.

## 131. A swipe card on Home opens what it shows (Dec 26, 2026, Brenden: "When I click on this it brings me to a different event")

- **Why it happened:** a tap opened /swipe, which put its own ten cards together. Home orders its feed by what was shown before the last refresh and /swipe did not, so that stack could begin with something else.
- **A tap on the card now opens that place's, event's or idea's own page.** The expand button opens the full-screen stack, starting with the same card (`/swipe?card=`).

## 132. Bug pass across the app (Dec 26, 2026, Brenden: "Please fix all bugs")

- **How:** about 100 pages opened as a member on a phone set to Canadian English and Toronto time, in the evening; about 1,000 links followed; 484 different buttons tapped.
- **A wrong password says so.** `call()` sent every 401 to Sign up, so people who mistyped their password landed there with no message. `/api/auth/` is left out of that now.
- **Evenings count as today.** The servers and the database run on UTC, so from 7 PM deals and Lively Picks on their last day vanished, and "My Journey" showed tomorrow's date. Use `cityToday()` in code and `TODAY_SQL` in queries, never `current_date` or `toISOString().slice(0, 10)` for "today".
- **The server and the phone must write the same words.** Always name the language (`"en-CA"`) when formatting a date, and show a time of day with `components/When.tsx`. Otherwise the page is thrown away and drawn again as it opens.
- **Log in brings you back** to the board, chat or page you opened. A new page passes `next` to `requirePageUser`.
- **Smaller:** pressing Publish on a guide without stops no longer makes another draft each time, copy buttons say so when a browser blocks copying, a failed follow puts the count back, Undo on a trip list keeps the tick, and "See a page" is gone from the creators page because that account is hidden.
