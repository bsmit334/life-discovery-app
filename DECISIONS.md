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
13. **Native iPhone app deferred.** Testers add the site to their home screen first; App Store (needs US$99/yr Apple account and a native-feeling build) after the pilot validates.

## OPEN: founder decisions needed
- **Custom domain** (optional, ~CAD 15–25/yr) instead of the free vercel.app link.
- **Video strategy**: native uploads (Mux/Cloudflare Stream cost) vs. official embeds (verify current Meta/TikTok terms) vs. photos only for pilot 1.
- **Onboarding length**: currently 3 skippable steps. Test whether more questions improve relevance.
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

## 20. Friends, gentle reminders, business dashboard and "My first" cards (Dec 20, 2026, Brenden's request)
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
