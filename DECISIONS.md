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
10. **Working name "Firsts"** from the marketing hook, used only as a placeholder in the UI title/manifest.

12. **Hosting (Dec 20, founder approved "host it online"):** private GitHub repo → Vercel Hobby (free) → Supabase free project `life-discovery-pilot` in ca-central-1 (Canada). The app connects as a limited `app_server` role; RLS on every table with no public policies. Kept our own email/password auth rather than Supabase Auth, because Supabase's built-in email sender is heavily rate-limited on the free plan (would block sign-ups during a pilot). Revisit with magic links + a real email provider later.
13. **Native iPhone app deferred.** Testers add the site to their home screen first; App Store (needs US$99/yr Apple account and a native-feeling build) after the pilot validates.

## OPEN: founder decisions needed
- **Brand name** (placeholder "Firsts").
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
