# Build plan, acceptance criteria, data model and flows

Source of truth: *Life Discovery Platform — Founding Brief* (Dec 20, 2026). **[R]** = founder requirement from the brief, **[H]** = hypothesis / proposal to test.

## Build plan
| Phase | Scope | Status |
|---|---|---|
| 0. Vertical slice (this build) | Onboarding → feed → feedback → Life Board → reflection → re-ranking; admin curation; business submission; privacy controls; tests | ✅ Done, local only |
| 1. Founder dogfood (1 week) | Founder + 3–5 friends use it locally; tune seed content, copy, ranking weights | Next |
| 2. Hosted private pilot | Move `lib/db.ts` to Supabase/Postgres with row-level security; hosted auth; deploy behind invite codes. **Needs approval: paid services + deployment.** | Not started |
| 3. Real content | Replace demo data with 20–50 London partner activities (owned/licensed media); native video upload or verified embeds | Not started |
| 4. 20–30 user test (4 weeks) | Weekly retention, saves→plans→tried, "would you miss it?" survey | Not started |

## MVP acceptance criteria
- [x] **[R]** A new user can sign up, skip or complete onboarding in < 1 minute, and land in a personalized feed.
- [x] **[R]** Every feed card shows what it is, why it fits (plain language), cost, time, energy, social, location when relevant, and how to begin.
- [x] **[R]** Interested / Want to try / Not for me persist and change subsequent ranking (tested).
- [x] **[R]** Want to try and Save put the item on a Life Board; Not for me removes it from the feed.
- [x] **[R]** Life Board is private by default: no other user can read, edit or delete items (tested).
- [x] **[R]** Board items move through Curious → Want to try → Planning → Tried (→ Ongoing) with notes, links and plan dates; custom ideas/trips/goals can be added.
- [x] **[R]** "I tried it" captures a reflection; reflections update recommendations (tested); no streaks.
- [x] **[R]** Feed mixes familiar, adjacent and surprise picks; users can edit preferences and reset learning.
- [x] **[R]** Admin can approve/reject submissions, hide content, resolve reports, tune tags/quality.
- [x] **[R]** Business can submit an activity with a rights confirmation; it is hidden until approved (tested).
- [x] **[R]** Users can export and delete their data.
- [x] **[R]** Distress language in reflections shows support resources (not a diagnosis).
- [x] **[R]** Demo content is fictional and labelled; no scraping; no paid services.
- [ ] Video media (deferred: vendor/embeds need policy + cost validation).
- [ ] Hosted deployment (deferred: needs founder approval).

## Data model (lib/types.ts)
| Entity | Key fields |
|---|---|
| users | id, email, name, passwordHash, role (user/admin) |
| sessions | token, userId, expiresAt |
| preferences | userId, onboarded, interests[], curiousAbout, typicalDay, budget, energy, social, time, learned{cat:*, tag:* → weight} |
| activities | title, summary, category, tags[], costTier/costText, timeText, energy, social, location, howToBegin[], bookingUrl, media, sourceUrl, **permission** (demo/owned/licensed/embed-permitted), businessId, submittedBy, **status** (published/pending/rejected/hidden), isDemo, accessibility, quality |
| businesses | name, contactEmail, website, ownerUserId |
| feedback | userId, activityId, action (interested/want_to_try/not_for_me) |
| board | userId, activityId?, title, state, theme, notes, links[], planDate, isPrivate |
| reflections | userId, boardItemId?, activityId?, enjoyment 1–5, wouldDoAgain, text |
| reports | userId, activityId, reason, status |

Not yet modelled: events (dated instances of an activity), media table separate from activities, consent records. Add when moving to Postgres.

## Page flows (mobile-first)
```
/ (landing) ─► /signup ─► /onboarding (3 skippable steps) ─► /discover
                                                              │
  /home ◄── bottom nav ──► /discover ──► /activity/:id (how to begin, booking link)
    │                          │  Interested ─► learn (+)
    │                          │  Want to try ─► learn (++) + board "Want to try"
    │                          │  Not for me ─► learn (−) + hidden
    │                          │  Save ─► board "Curious";  Report ─► admin queue
    ▼                          ▼
  /board  ── move state / notes / date ──► "I tried it" ─► reflection ─► learn (±) ─► /journey
  /profile ── edit prefs · reset learning · export · delete · submit a business (/business)
  /admin (admin only) ── metrics · review queue · reports · tune tags/quality
```

## Recommendation logic (lib/recommend.ts) [H]
`score = interests(+2) + learned category weight + 1.5 × avg learned tag weight + free-text match(+1.2) − budget/energy/social/time mismatch + 0.5 × quality + freshness + small daily jitter`
- Feedback weights: Interested +0.5 cat / +0.3 tags; Want to try +1 / +0.5; Not for me −0.6 / −0.4. Reflections: (stars − 3) × 0.4 ± 0.3 for would-do-again. All clamped to ±3.
- Every 4th card is a **surprise** from a category the user hasn't signalled. "Adjacent" cards share tags with things they liked in other categories (e.g. car show → model car build, bike restoration).
- Already-reacted items drop down; board items and Not-for-me items leave the feed.
