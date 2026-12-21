import { currentCityId } from "@/lib/city";
import { CITIES } from "@/lib/cities";
import { after } from "next/server";
import { warmSitePhotos } from "@/lib/sitephoto";
import Link from "next/link";
import { unsplash } from "@/lib/photos";
import Nav from "@/components/Nav";
import Img from "@/components/Img";
import PinGrid from "@/components/PinGrid";
import HeroCarousel from "@/components/HeroCarousel";
import { CAREERS } from "@/lib/careers/data";
import { requirePageUser } from "@/lib/session";
import { trustStatus } from "@/lib/trust";
import { surveyStatus } from "@/lib/survey";
import VerifyEmailBanner from "@/components/VerifyEmailBanner";
import PilotSurveyPrompt from "@/components/PilotSurvey";
import { getActivity, getFeed, listBoard, listReflections } from "@/lib/services";
import { BOARD_STATE_LABELS } from "@/lib/types";
import type { Recommendation } from "@/lib/recommend";
import { listEvents, todayInLondon, type CityEventView } from "@/lib/cityEvents";
import { dateLabel, weekendRange } from "@/components/events/format";
import Icon from "@/components/Icon";

export const dynamic = "force-dynamic";

export default async function Home() {
  const u = await requirePageUser();
  after(() => warmSitePhotos());
  const city = await currentCityId();
  const feed = await getFeed(u.id, city);
  const board = await listBoard(u.id);
  // Rotating banner: a few "something different" picks mixed with top matches.
  const surprises = feed.filter((r) => r.slot === "surprise").slice(0, 3);
  const top = feed.filter((r) => r.slot !== "surprise").slice(0, 3);
  const heroes = surprises.flatMap((s, k) => (top[k] ? [s, top[k]] : [s])).concat(top.slice(surprises.length)).slice(0, 6);
  const surprise = heroes[0];
  const notHero = feed.filter((r) => !heroes.includes(r));
  const tonight = notHero.filter((r) => /evening|night|hour|min/i.test(r.activity.timeText) && !/full day|weekend|saturday|several|week\b/i.test(r.activity.timeText)).slice(0, 8);
  const weekend = notHero.filter((r) => !tonight.includes(r) && /full day|half day|weekend|saturday|sunday|afternoon|morning/i.test(r.activity.timeText)).slice(0, 8);
  const used = new Set([...heroes, ...tonight, ...weekend].map((r) => r?.activity.id));
  const rest = feed.filter((r) => !used.has(r.activity.id));
  const plans = await Promise.all(board.filter((b) => b.state === "planning" || b.state === "want_to_try").slice(0, 8).map(async (b) => ({ ...b, activity: b.activityId ? await getActivity(b.activityId, u.id) : null })));
  const tried = (await listReflections(u.id)).length;
  // Real dated events for this weekend, from What's on.
  const [wkFrom, wkTo] = weekendRange(todayInLondon());
  const thisWeekend = (await listEvents(u.id, { city, from: wkFrom, to: wkTo, limit: 60 }).catch(() => [] as CityEventView[]))
    .filter((e) => e.kind !== "promotion")
    .slice(0, 6);
  // The server runs on UTC; greet in London time.
  const hour = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  const [trust, survey] = await Promise.all([trustStatus(u.id), surveyStatus(u.id)]);
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div style={{ margin: "8px 4px 20px" }}>
        <h1>{hello}, {u.name}</h1>
        <p className="muted" style={{ margin: 0 }}>{tried ? `${tried} first${tried > 1 ? "s" : ""} logged so far. ` : ""}What will you try for the first time this week?</p>
      </div>

      {trust.available && trust.emailConfigured && !trust.emailVerified && u.role !== "admin" && <VerifyEmailBanner email={u.email} />}
      {survey.due && <PilotSurveyPrompt />}

      {surprise && (
        <HeroCarousel
          slides={heroes.map((r) => ({
            id: r.activity.id,
            title: r.activity.title,
            label: r.slot === "surprise" ? "Try something new" : "Picked for you",
            meta: [r.activity.costText, r.activity.timeText].filter(Boolean).join(" · "),
            media: r.activity.media,
          }))}
        />
      )}

      <Link href="/guide" className="guide-cta">
        <Icon name="spark" size={22} />
        <span><b>Not sure what you want?</b><span className="muted small"> Answer a few questions and get three real things to try, or a plan for your weekend.</span></span>
      </Link>

      {thisWeekend.length > 0 && (
        <>
          <div className="row between"><h2 className="section-title">This weekend in {CITIES[city].name}</h2><Link href="/events?when=weekend" className="btn sm">See all</Link></div>
          <ul className="ev-list" style={{ marginBottom: 18 }}>
            {thisWeekend.map((e) => (
              <li key={e.id}>
                <Link href={`/events/${e.id}`} className="ev-row">
                  <div className="ev-date"><b>{new Date(`${e.startsOn}T12:00:00`).getDate()}</b><span>{new Date(`${e.startsOn}T12:00:00`).toLocaleDateString("en-CA", { month: "short" })}</span></div>
                  <div className="ev-main">
                    <b className="ellipsis">{e.title}</b>
                    <span className="muted small ellipsis">{[dateLabel(e.startsOn, e.endsOn), e.timeText, e.venue, e.priceText].filter(Boolean).join(" · ")}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="hub-row">
        {[
          { href: "/food", label: "Food guide", sub: `${city === "toronto" ? "5,000+" : "870+"} places to eat · recipes`, photo: "1517248135467-4c7edcad34c4" },
          { href: "/travel", label: "Travel", sub: "Day trips · Florida · Mexico", photo: "1665618980645-ca9cd5e68508" },
          { href: "/gym", label: "Gym & sports", sub: "Workouts · gyms · teams · fishing", photo: "1741478551868-a17b1644228d" },
          { href: "/careers", label: "Careers", sub: `${CAREERS.length} jobs · how to get in`, photo: "1505373877841-8d25f7d46678" },
          { href: "/events", label: "What's on", sub: "Concerts · comedy · markets · classes", photo: "1501281668745-f7f57925c3b4" },
          { href: "/map", label: "Map", sub: "What's near you", photo: "1517935706615-2717063c2225" },
        ].map((h) => (
          <Link key={h.href} href={h.href} className="hub-tile" style={{ backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.05),rgba(0,0,0,.65)),url(${unsplash(h.photo, 500, 0.75)})` }}>
            <b>{h.label}</b>
            <span>{h.sub}</span>
          </Link>
        ))}
      </div>

      {plans.length > 0 && (
        <>
          <div className="row between"><h2 className="section-title">Your plans</h2><Link href="/board" className="btn sm">See board</Link></div>
          <div className="shelf">
            {plans.map((b) => {
              const a = b.activity;
              return (
                <Link key={b.id} href="/board" className="shelf-card">
                  {a ? <Img media={a.media} alt={b.title} /> : <div className="fallback" style={{ background: "#f1ebe4", aspectRatio: "3 / 4", borderRadius: 16 }}></div>}
                  <div className="pin-title">{b.title}</div>
                  <div className="pin-why">{BOARD_STATE_LABELS[b.state]}{b.planDate ? ` · ${countdown(b.planDate)}` : ""}</div>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <Shelf title="Ideas for tonight" recs={tonight} />
      <Shelf title="Ideas for the weekend" recs={weekend} />

      <h2 className="section-title">More ideas for you</h2>
      <PinGrid recs={rest} />
    </main>
  );
}

function Shelf({ title, recs }: { title: string; recs: Recommendation[] }) {
  if (!recs.length) return null;
  return (
    <>
      <h2 className="section-title">{title}</h2>
      <div className="shelf">
        {recs.map((r) => (
          <Link key={r.activity.id} href={`/activity/${r.activity.id}`} className="shelf-card">
            <Img media={r.activity.media} alt={r.activity.title} />
            <div className="pin-title">{r.activity.title}</div>
            <div className="pin-why">{r.activity.costText}</div>
          </Link>
        ))}
      </div>
    </>
  );
}

function countdown(date: string) {
  const n = Math.ceil((new Date(date + "T12:00:00").getTime() - Date.now()) / 86400000);
  return n > 1 ? `in ${n} days` : n === 1 ? "tomorrow" : n === 0 ? "today!" : date;
}
