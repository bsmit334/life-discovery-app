# Lively: life discovery app, pilot MVP

**Brand: Lively** (forest green #164A3A + lime #C5DC58; logo files in `public/brand/`).
*Discover what makes you excited to live.*

A mobile-first web app (installable as a PWA). It runs on your own computer with one click, and online for pilot testers (see **DEPLOY.md**). It implements the core loop from the founding brief:

**onboarding → personalized feed → Interested / Want to try / Not for me → Life Board → "I tried it" reflection → updated recommendations**

plus a basic admin curation screen and a business submission path. All 40 activities and 5 businesses are **fictional demo content**, clearly labelled in the app. Photos are free Unsplash images (internet needed to see them). No paid services, no scraping. The online version uses free tiers (Vercel + Supabase).

---

## Launch it

### Windows (easiest)
1. Install **Node.js LTS** from https://nodejs.org (one time, ~2 minutes). Skip if you already have it.
2. Double-click **`start.bat`** in this folder.
   - First run installs and builds (1–3 minutes). Later runs start in seconds.
3. Your browser opens **http://localhost:3000**. Keep the black window open while you use the app; close it to stop.

### Mac / Linux
```bash
./start.sh
```

### By hand
```bash
npm install
npm run build
npm start          # production mode at http://localhost:3000
# or: npm run dev  # development mode with live reload
```

### Try it on your phone
With the app running, connect your phone to the same Wi-Fi and open `http://<your-computer's-IP>:3000` (find the IP with `ipconfig` on Windows). Then use "Add to Home Screen" to get an app icon. Windows may ask to allow Node through the firewall; allow it on **private** networks only.

## Accounts

| Who | How |
|---|---|
| You / test users | Click **Get started** and sign up with any email + 8-char password. |
| Admin (curation) | `admin@demo.local` / `change-me-admin` (change it: see below) |

Locally, the admin password is `change-me-admin` unless you set `ADMIN_PASSWORD` in `.env.local` before first start. Online, it's whatever you set as `ADMIN_PASSWORD` in Vercel.

## What's in it

| Screen | What it does |
|---|---|
| **Onboarding** | Quick start: tap a few interests, get a filled Life Board (tap to swap, pick a look), make one plan. Skippable. Energy, solo/social and the free-text questions are in Settings. |
| **Home** | Ideas for tonight, this weekend, a "try something new" pick, and upcoming plans. |
| **Explore** | Pinterest-style masonry photo grid with search and topic pills. Hover (desktop) or the row under each card (phone) for Not for me / Interested / Want to try / Save. Tap a card for the full page: why you're seeing it, cost / time / energy / location, how to begin, booking link, report, and "More like this". |
| **Life Board** | Private boards with photo-collage covers, grouped by theme with Curious → Want to try → Planning → Tried → Ongoing states, plan dates, notes, links, and your own custom ideas/trips/goals. |
| **Journey** | Reflections on what you tried (rating, would-do-again, notes). No streaks. |
| **You** | Edit preferences, reset what the feed learned, download your data, delete your account. |
| **Business submission** | A founding partner submits an activity with a rights confirmation. It stays hidden until approved. |
| **Admin** | Pilot metrics (saves→plans, plans→tried, etc.), review queue, reports, tag/quality tuning, publish/hide. |

## Useful commands

```bash
npm test           # 21 tests: feedback persistence, recommendation changes, board privacy, authorization
npm run typecheck
npm run reset-local-data   # wipe local data; demo content is re-created next start
```

## Where data lives
- **On your computer:** a real Postgres database running inside the app (PGlite), stored in `data/pg`. Nothing to install. `npm run reset-local-data` starts fresh.
- **Online:** Supabase Postgres, via the `DATABASE_URL` environment variable. Same SQL code path, so tests on your laptop cover the online version too.

Passwords are hashed (scrypt); sessions are http-only cookies, Secure over https. Tables have row-level security on, so Supabase's public API can't read them; only the website's server can.

## Project layout
```
app/            pages (Next.js App Router) and app/api/* JSON endpoints
components/     UI pieces (Feed, Board, PreferencesForm, AdminPanel…)
lib/types.ts    data model
lib/recommend.ts ranking + learning (pure functions, easy to test/tune)
lib/services.ts all reads/writes, with ownership checks
lib/db.ts       Postgres connection (PGlite locally, Supabase online)
lib/schema.ts   table definitions
lib/repo.ts     row ↔ object mapping
lib/seed.ts     fictional demo content
tests/          Vitest tests
docs/PLAN.md    build plan, acceptance criteria, data model, page flows
DECISIONS.md    decision log + open questions for the founder
DEPLOY.md       how the online version is hosted
supabase/       one-time database setup SQL
```
