import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { allPublished } from "@/lib/services";
import { db } from "@/lib/db";
import { unsplash } from "@/lib/photos";
import { CAREERS } from "@/lib/careers/data";
import { todayInLondon } from "@/lib/cityEvents";
import { SiteFooter } from "@/components/LegalPage";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Lively · Find your next first in London, Ontario",
  description: "Lively helps adults in London, Ontario find hobbies, places, events and goals worth trying, and gives you everything you need to take the first step.",
};

async function upcomingEvents(): Promise<number> {
  try {
    const [r] = await (await db()).query("select count(*)::int n from city_events where status = 'published' and coalesce(ends_on, starts_on) >= $1", [todayInLondon()]);
    return Number(r?.n ?? 0);
  } catch {
    return 0;
  }
}

const roundDown = (n: number) => (n >= 100 ? `${Math.floor(n / 50) * 50}+` : n >= 20 ? `${Math.floor(n / 10) * 10}+` : String(n));

const STEPS = [
  { t: "Tell us what you're into", d: "Pick a few interests, your budget and how much energy you have. Two minutes, no personality test." },
  { t: "Get ideas picked for you", d: "A feed of local things to try, mostly matched to you, with a few deliberate surprises so you don't get stuck in a rut." },
  { t: "Take the first step", d: "Every idea comes with where to go, what it costs, what to bring and how to begin. Save it, plan it, then go." },
  { t: "Log your firsts", d: "Mark what you tried and how it went. Your Life Board turns into a record of everything you've done for the first time." },
];

const AREAS = [
  { label: "Hobbies and classes", sub: "Boxing, pottery, climbing, dance", photo: "1741478551868-a17b1644228d" },
  { label: "Food and nights out", sub: "Places to eat, drink and dance", photo: "1517248135467-4c7edcad34c4" },
  { label: "What's on", sub: "Concerts, markets, festivals", photo: "1415201364774-f6f0bb35f28f" },
  { label: "Trips", sub: "Day trips and bigger adventures", photo: "1665618980645-ca9cd5e68508" },
  { label: "Careers", sub: "Real routes into real jobs", photo: "1505373877841-8d25f7d46678" },
];

const PROMISES = [
  { t: "Built for doing, not scrolling", d: "We measure success by what you actually try, not how long you stay in the app. No streaks, no fear-of-missing-out nudges." },
  { t: "Your data stays yours", d: "We don't sell your information or show third-party ads. Your Life Board and goals are private. Download or delete everything any time." },
  { t: "Real places, real people", d: "Local businesses, clubs and events in London, Ontario, with links to their own sites, plus posts from people trying things." },
];

export default async function Landing() {
  const u = await currentUser();
  if (u) redirect(u.role === "admin" ? "/admin" : "/home");
  const published = await allPublished();
  // Real London places and guides first (their own photos where we have them), demo cards only to fill gaps.
  // Real photos only: map tiles of a street made the first thing visitors see look broken.
  const all = published.filter((a) => (a.media.url || a.media.site) && !a.media.mapTile);
  const seen = new Set<string>();
  const photos = [...all.filter((a) => !a.isDemo && a.placeKind !== "eatery"), ...all.filter((a) => a.isDemo)]
    .filter((a) => { const src = a.media.site?.image ?? a.media.url ?? ""; if (seen.has(src)) return false; seen.add(src); return true; })
    .slice(0, 18);
  const events = await upcomingEvents();
  const numbers = [
    { v: roundDown(published.length), l: "things to try" },
    ...(events ? [{ v: roundDown(events), l: "upcoming events" }] : []),
    { v: String(CAREERS.length), l: "careers explained" },
    { v: "Free", l: "during the pilot" },
  ];

  return (
    <>
      <main className="landing">
        <nav className="landing-nav" aria-label="Account">
          <Link href="/login" className="btn sm white">Log in</Link>
        </nav>
        <div className="collage" aria-hidden>
          {photos.map((a) => <img key={a.id} src={a.media.site?.image ?? a.media.url} alt="" />)}
        </div>
        <div className="landing-copy">
          <img src="/brand/lively-logo.png" alt="Lively" className="landing-logo" />
          <h1>When was the last time you did something for the first time?</h1>
          <p className="muted" style={{ fontSize: 18 }}>
            Lively finds hobbies, places, events and goals in London, Ontario that fit you, and gives you everything you need to take the first step.
          </p>
          <div className="row" style={{ marginTop: 16 }}>
            <Link href="/signup" className="btn primary">Get started, it's free</Link>
            <Link href="/login" className="btn">Log in</Link>
          </div>
          <p style={{ marginTop: 12 }}><Link href="/discover" className="linkish">Look around first: ideas, places and what's on in London →</Link></p>
          <p className="muted small" style={{ marginTop: 28 }}>Pilot in London, Ontario, and now Toronto too · for adults 18 and over</p>
        </div>
      </main>

      <section className="lp-section soft">
        <div className="lp-inner">
          <p className="lp-kicker">How it works</p>
          <h2>From "I should try that" to actually doing it</h2>
          <div className="lp-grid">
            {STEPS.map((s, i) => (
              <div key={s.t} className="lp-card">
                <span className="lp-step">{i + 1}</span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section">
        <div className="lp-inner">
          <p className="lp-kicker">What you'll find</p>
          <h2>Something new for every kind of week</h2>
          <div className="lp-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(46%, 180px), 1fr))" }}>
            {AREAS.map((a) => (
              <div key={a.label} className="lp-photo" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,0) 40%,rgba(0,0,0,.7)),url(${unsplash(a.photo, 500, 1.25)})` }}>
                <div>
                  {a.label}
                  <div style={{ fontWeight: 500, fontSize: 13, marginTop: 2 }}>{a.sub}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="lp-numbers" style={{ background: "var(--soft)", borderRadius: 28, padding: 12 }}>
            {numbers.map((n) => (
              <div key={n.l}><b>{n.v}</b><span>{n.l}</span></div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section soft">
        <div className="lp-inner">
          <p className="lp-kicker">Why Lively</p>
          <h2>A different kind of app</h2>
          <div className="lp-grid">
            {PROMISES.map((p) => (
              <div key={p.t} className="lp-card">
                <h3>{p.t}</h3>
                <p>{p.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section lp-cta">
        <div className="lp-inner">
          <h2>Find your next first</h2>
          <p className="muted" style={{ maxWidth: 520, margin: "0 auto 20px" }}>
            Lively is in a small pilot in London, Ontario. Join now, try a few things, and tell us what you think. It's free.
          </p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link href="/signup" className="btn primary">Create your account</Link>
            <Link href="/discover" className="btn">Look around first</Link>
          </div>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
