# Putting the app online (free tiers)

**Setup:** GitHub (code) → Vercel (website, free Hobby plan) → Supabase (Postgres database, free plan, Canada region).

The database is already set up: Supabase project **life-discovery-pilot** (region ca-central-1), with tables, row-level security and a limited `app_server` login the website uses. Demo content loads automatically the first time the site starts.

## One-time Vercel setup (about 5 minutes)
1. Go to https://vercel.com/signup and choose **Continue with GitHub** (Hobby plan, free).
2. Click **Add New… → Project**, find **life-discovery-app** and click **Import**. If it isn't listed, click "Adjust GitHub App Permissions" and give Vercel access to that repo.
3. Open **Environment Variables** and add two:
   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the connection string Claude gave you (keep it private) |
   | `ADMIN_PASSWORD` | a password you choose for the admin login `admin@demo.local` |
4. Click **Deploy**. About 1 minute later you get a link like `life-discovery-app.vercel.app`.

From then on, every change pushed to the `main` branch on GitHub goes live automatically.

## Turning on photo and video uploads (Reels, profile pictures)

Uploads go to a free Supabase Storage bucket called `media` (already created).
The app needs two more environment variables in Vercel (Settings → Environment Variables):

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | `https://idypjvkiwcppnftsvgap.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → **Secret keys** → copy (starts `sb_secret_`) |

Then redeploy (Deployments → ⋯ → Redeploy). The secret key is server-only: never put it in
code or share it. Until both are set, the app works but the New post page says uploads are
not switched on yet. Free plan limits: 1 GB of files, 50 MB per file.

## What's on: automatic event updates
Run `supabase/006_city_events.sql` once in the Supabase SQL editor (creates the What's on tables).
The researched events load by themselves. To keep the list filling up automatically, add these in
Vercel (Settings → Environment Variables), then redeploy:

| Name | Value |
| --- | --- |
| `CRON_SECRET` | any long random text. Vercel sends it with each refresh (5 a.m. and 5 p.m. London time) so nobody else can trigger it |
| `TICKETMASTER_API_KEY` | free: sign up at developer.ticketmaster.com → My Apps → copy the **Consumer Key** |
| `EVENTBRITE_TOKEN` | optional, free: eventbrite.com → Account settings → Developer links → API keys → **Private token**. Then add organizers in Admin → What's on → Add a source |

**Every 12 hours.** Vercel Cron (Pro plan) runs the refresh at 5 a.m. and 5 p.m. London time
(`vercel.json`). Each refresh also looks for a photo on each event's own page
(`supabase/012_event_images.sql` adds the columns).

Admins can add calendar (.ics), RSS and other official feeds, and run any source right away, in
Admin → What's on. Only add feeds an organization publishes for others to use: no social media and
nothing behind a login.

## Trust basics: email confirmation, password reset, pilot survey
1. Run `supabase/009_trust_survey.sql` once in the Supabase SQL editor. Until then signup and login work as before,
   and password reset, email confirmation and the pilot survey say they aren't switched on yet.
2. Email (free): sign up at https://www.brevo.com (free plan, 300 emails/day). Go to **Senders, Domains & Dedicated IPs → Senders → Add a sender**
   and verify the address emails should come from. Then **SMTP & API → API Keys → Generate a new API key**.
3. In Vercel (Settings → Environment Variables) add, then redeploy:

| Name | Value |
| --- | --- |
| `BREVO_API_KEY` | the key from step 2 (starts `xkeysib-`) |
| `EMAIL_FROM` | the sender address you verified |
| `EMAIL_FROM_NAME` | `Lively` |
| `CONTACT_EMAIL` | optional: shown on the Contact page and legal pages, and gets a copy of every contact form request |
| `OPERATOR_NAME` | the legal name of the person or company that runs Lively. The Terms are weaker without it (default "the Lively pilot team") |
| `MAILING_ADDRESS` | a postal address (a PO box is fine) for the bottom of every email. Weekend picks and recaps are not emailed until it is set |

If you later buy a domain, Resend also works: use `RESEND_API_KEY` instead of `BREVO_API_KEY`.

## Friends, reminders, business dashboard and first cards
Run `supabase/008_friends_reminders_business.sql` once in the Supabase SQL editor. Until then these features say
they aren't switched on yet and everything else keeps working.

Reminders show in the app with no setup. The daily reminder job uses the same `CRON_SECRET` as What's on.
To also send reminders by email (only to people who turn email on in Settings), add the email settings from the
email section (`BREVO_API_KEY` or `RESEND_API_KEY`, plus `EMAIL_FROM`) and redeploy.

## Sharing with pilot testers
Send them the link. On iPhone: open it in Safari → Share → **Add to Home Screen**. On Android: Chrome menu → **Add to Home screen** / **Install app**.

## Notes and limits
- Free Supabase projects **pause after about a week with no visits**. Restore it from the Supabase dashboard if that happens.
- Vercel's Hobby plan is meant for personal, non-commercial projects. A free pilot is fine to start; move to Pro (US$20/month) if it turns into a business.
- Photos come from images.unsplash.com.
- The database password is stored only in Vercel's environment variables. If it leaks, rotate it in Supabase (SQL: `alter role app_server password '…'`) and update `DATABASE_URL` in Vercel.
- Schema reference: `supabase/setup.sql`.

## Revenue: referral links, Featured placements, business Pro
Run `supabase/014_monetization.sql` once in the Supabase SQL editor.

**Referral links (live).** Links to ticket, tour, stay, course and shopping sites go through `/go`,
which adds Lively's referral ID and counts the tap (day, site, page; never who). Until an ID is set,
`/go` forwards to the plain link. After you're approved by a program, add its variable in Vercel
(Settings → Environment Variables) and redeploy. Admin → Revenue shows which are live, taps, a rough
estimate, and payouts you record. "Book it" search links (Booking.com, GetYourGuide, Viator,
Coursera, Udemy, Indigo) and "Starter kit" gear picks on hobby, class, sport and side-hustle pages
(Amazon.ca, LEGO.com, Indigo; see lib/kits.ts) only appear once that store's variable is set.

| Name | Program | Value |
| --- | --- | --- |
| `AFFILIATE_TICKETMASTER` | Ticketmaster via Impact | tracking link with `{url}` where the page goes, e.g. `https://ticketmaster.evyy.net/c/1234567/264167/4272?u={url}` |
| `AFFILIATE_GETYOURGUIDE` | GetYourGuide Partner Program | `partner_id=ABC123` |
| `AFFILIATE_VIATOR` | Viator Partner Program | `pid=P00123456&mcid=42383&medium=link` |
| `AFFILIATE_BOOKING` | Booking.com (direct or Awin) | `aid=1234567`, or an Awin deep link with `{url}` |
| `AFFILIATE_AMAZON` | Amazon.ca Associates | `tag=yourstore-20` |
| `AFFILIATE_LEGO` | LEGO.com Canada via Rakuten | Rakuten deep link with `{url}` where the page address goes |
| `AFFILIATE_INDIGO` | Indigo via CJ | CJ deep link with `{url}` |
| `AFFILIATE_UDEMY` | Udemy via Impact | tracking link with `{url}` |
| `AFFILIATE_COURSERA` | Coursera via Impact | tracking link with `{url}` |

**Sponsored placements, Pro, Lively Picks, first-timer offers and the Promote page (built, switched off).**
Run `supabase/026_business_ads.sql` once in the Supabase SQL editor. Then each part has its own switch in
Admin → Revenue → Switches. While off, nobody sees Sponsored cards or Lively Picks and businesses see "coming soon".
Prices live in `lib/adProducts.ts`. The advertiser agreement is at `/advertisers`.

**Card payments (Stripe), optional.** Without these the Promote page still works: businesses send a
request, you take payment another way (for example a Stripe Payment Link), then press Approve in Admin → Revenue → Ad orders.
1. Create a Stripe account at https://dashboard.stripe.com/register (Canada, CAD).
2. Developers → API keys: copy the Secret key into Vercel as `STRIPE_SECRET_KEY`.
3. Developers → Webhooks → Add endpoint: `https://<your site>/api/stripe/webhook`, events
   `checkout.session.completed` and `customer.subscription.deleted`. Copy its Signing secret into Vercel as `STRIPE_WEBHOOK_SECRET`.
4. Settings → Billing → Customer portal: turn it on and allow cancelling (this is the "Receipts and billing" button).
5. Redeploy. Paid orders show in Admin → Revenue → Ad orders as "in_review"; Approve puts them live. Rejecting does not refund: refund in Stripe.

## Growth and sharing (invites, share links, partner events, campus pages)
Run `supabase/018_growth.sql` once in the Supabase SQL editor. It adds invite codes and who invited
whom, the optional school or community picked at signup, public share links for Life Boards and
plans, growth counts for Admin > Growth, and partner / hosted-by-Lively event labels. Until it runs,
the rest of the app works as before and those panels say they need the update.

- Invite links: `/join/<code>` (each member's is on `/invite`). Campus pages: `/c/western`, `/c/fanshawe`, ... (list at `/c`).
- Public share pages: `/s/<token>`, made only when a member taps Share on their Life Board or a plan; they can turn it off.
- Link previews (og:image) use the site address. Vercel provides it automatically; to use a custom domain
  set `SITE_URL` (for example `https://lively.example`) in Vercel and redeploy.
- Partner events: Admin > Partner and hosted events. Paste an event id, the partner's name and an end date.

## Security and legal safeguards
- Run `supabase/024_missing_policies.sql` and `supabase/025_safety.sql` once. 024 makes messages, blocking, reports, comments,
  stories and night plans work online. 025 adds login limits, suspensions and the contact form inbox.
- Requests from the public contact form (`/contact`) wait in Admin > Requests and complaints. For a copyright claim, hide
  the item first and sort out the details after. Answer privacy requests within 30 days.
- Admin > Reported accounts can suspend an account. Admin > Revenue > Switches has "Hide photos from businesses' own websites".
- When the Terms or Privacy Policy change in a way that matters, change `TERMS_VERSION` in `lib/trust.ts`. Members are then
  asked to agree again.
- The Terms and Privacy Policy are plain-language drafts. Have an Ontario lawyer review them before a wider launch.

## Profile banner, pinned posts and highlights
Run `supabase/028_profile_banner.sql` once. Until it runs, profiles look as before and saving a banner, pin or highlight
says it isn't switched on yet.

## Sections and schedules on business pages
Run `supabase/034_business_pages.sql` once. Until it runs, business pages look as before and adding a section says it isn't
switched on yet.

## Videos for each skill
Run `supabase/040_post_skills.sql` once. Until it runs, videos post as before, the skill picker stays hidden, and skill pages only link to lessons elsewhere.

## The AI helper

Members ask for a change in their own words ("make Friday's workout shorter"), see it before and after, then save or undo it. It covers Life Boards, workout and fitness plans, recipes, cookbooks, lists, and the food diary for people who allow it. The page is `/helper`. How it works: `lib/helper/`, and DECISIONS 114.

**It is off.** Until the steps below are done, members see nothing, and admins get a free practice version that knows a few phrases and never contacts an AI.

1. In the Supabase SQL editor, run `supabase/056_helper.sql`. It is safe to run twice.
2. Try it at `/helper` as an admin, or add `HELPER_FOR` in Vercel with usernames (`sam,alex`) and redeploy.
3. To use a real AI (this costs money): make an account at https://platform.claude.com, buy credits, leave automatic reload off, and make a key.
4. In Vercel, Settings, Environment Variables, add `ANTHROPIC_API_KEY` (the key) and `HELPER_MODEL` (`haiku`, `sonnet` or `opus`), then redeploy. Only admins and `HELPER_FOR` get it so far.
5. When you're happy with it, set `HELPER_FOR` to `everyone` and redeploy. The privacy policy then names Anthropic by itself. Raise `TERMS_VERSION` to that day in the same update, so everyone is shown the change and asked to agree.

Limits: `HELPER_MONTHLY_LIMIT` is in US dollars for the whole app (10 if you leave it out). Once it's reached the helper stops until the 1st. A few answers already under way can go slightly over. `HELPER_DAILY_MESSAGES` is for each person (20 if you leave it out). To switch it off, delete `ANTHROPIC_API_KEY` and redeploy.
