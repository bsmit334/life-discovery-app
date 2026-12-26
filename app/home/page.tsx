import YearCard from "@/components/year/YearCard";
import { isFirst, onHome, recapYear } from "@/lib/yearKinds";
import { currentCityId } from "@/lib/city";
import { CITIES } from "@/lib/cities";
import { after } from "next/server";
import { warmSitePhotos } from "@/lib/sitephoto";
import Link from "next/link";
import Nav from "@/components/Nav";
import Img from "@/components/Img";
import PinGrid from "@/components/PinGrid";
import PlanButton from "@/components/PlanButton";
import Drift from "@/components/home/Drift";
import EventCards from "@/components/home/EventCards";
import HomeFeed from "@/components/home/HomeFeed";
import FriendFinder from "@/components/home/FriendFinder";
import SectionCard from "@/components/home/SectionCard";
import IdeaShelf from "@/components/home/IdeaShelf";
import SwipeHome from "@/components/swipe/SwipeHome";
import StoryRow, { SectionCircles } from "@/components/StoryRow";
import { requirePageUser } from "@/lib/session";
import { trustStatus } from "@/lib/trust";
import { surveyStatus } from "@/lib/survey";
import VerifyEmailBanner from "@/components/VerifyEmailBanner";
import PilotSurveyPrompt from "@/components/PilotSurvey";
import { allPublished, getActivity, getFeed, getPreferences, listBoard, listReflections } from "@/lib/services";
import { BOARD_STATE_LABELS } from "@/lib/types";
import { refreshed as lastRefresh } from "@/lib/freshness";
import { friendPicks } from "@/lib/sharing";
import { FITS, rankEvents } from "@/lib/taste";
import { hasRealPhoto, toCard, type Recommendation } from "@/lib/recommend";
import { cityToday, daysUntil } from "@/lib/dates";
import { listEvents, todayInLondon, type CityEventView } from "@/lib/cityEvents";
import { weekendRange } from "@/components/events/format";
import { eventPhoto } from "@/lib/eventPhoto";
import { withFeatured } from "@/lib/placements";
import { withPicks } from "@/lib/picks";
import StoriesBar from "@/components/StoriesBar";
import FriendMatches from "@/components/FriendMatches";
import { storyRings } from "@/lib/stories";
import { friendMatches } from "@/lib/matches";
import { suggestPeople } from "@/lib/people";
import { getOwnProfile } from "@/lib/social";
import { storageMode } from "@/lib/storage";
import type { HomeMedia } from "@/lib/homeMix";
import { homeMedia } from "@/lib/homeFeed";
import { FIRST_SECTIONS, setAside } from "@/lib/homeMore";
import { sectionPicks } from "@/lib/homeSections";
import { shownBefore } from "@/lib/analytics";
import { readiness } from "@/lib/quickstart";
import { weeklyPick } from "@/lib/weeklyPick";
import { partnerEventsFor } from "@/lib/eventPromo";
import HomeDays from "@/components/occasions/HomeDays";
import HomeYear from "@/components/year/HomeYear";
import { myYear } from "@/lib/yearBoards";
import { comingUp, LEAD_DAYS } from "@/lib/occasions";
import PartnerShelf from "@/components/events/PartnerShelf";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

/** Ideas on the page to begin with. More load as you scroll (lib/homeMore.ts). */
const IDEAS = 12;
/** People in Find friends. The rest are on /people. */
const PEOPLE = 15;

/** The website check that runs after the page is sent (warmSitePhotos) takes up to 3 minutes. */
export const maxDuration = 300;

export default async function Home() {
  const u = await requirePageUser();
  after(() => warmSitePhotos());
  const [city, { at: refreshed, from }] = await Promise.all([currentCityId(), lastRefresh()]);
  // Real dated events for this weekend, from What's on.
  const [wkFrom, wkTo] = weekendRange(todayInLondon());
  // Everything that doesn't depend on something else is asked for together, so nobody waits for one after another.
  const [feed, board, reflections, weekendEvents, partners, trust, survey, stories, matches, me, prefs, friends, media, all, off, seenBefore, people, year] = await Promise.all([
    getFeed(u.id, city, refreshed), listBoard(u.id), listReflections(u.id),
    listEvents(u.id, { city, from: wkFrom, to: wkTo, limit: 60 }).catch(() => [] as CityEventView[]),
    partnerEventsFor(u.id, city), // Lively partners' events (labelled), only for people whose interests match them.
    trustStatus(u.id), surveyStatus(u.id), storyRings(u.id), friendMatches(u.id, 8), getOwnProfile(u.id), getPreferences(u.id), friendPicks(u.id),
    // Videos and photos: members' posts, never anything from outside Lively.
    homeMedia(u.id, refreshed, from).catch((e) => { console.warn("home videos:", (e as Error).message); return [] as HomeMedia[]; }),
    allPublished(city), setAside(u.id), shownBefore(u.id, refreshed),
    suggestPeople(u.id).then((s) => [...s.followsYou, ...s.mayKnow].slice(0, PEOPLE)).catch((e) => { console.warn("home friends:", (e as Error).message); return []; }),
    myYear(u.id),
  ]);
  // Certificates and side businesses are better found in Careers than on Home.
  const paperwork = (r: Recommendation) => /^gd_(cert|biz|skill|hustle)-/.test(r.activity.id);
  const goodPhoto = (r: Recommendation) => hasRealPhoto(r.activity.media) && !paperwork(r);
  // Bread that rests overnight, or a recipe named for Sunday, isn't for tonight.
  const month = Number(cityToday().slice(5, 7)) - 1;
  const now = (r: Recommendation) => readiness(r.activity, month) > 0 && !/overnight|\bh (?:rest|slow)/i.test(r.activity.timeText) && !/\b(?:sun|satur|fri)day\b/i.test(r.activity.title);
  const tonight = feed.filter((r) => now(r) && /evening|night|hour|min/i.test(r.activity.timeText) && !/full day|weekend|saturday|several|week\b/i.test(r.activity.timeText) && goodPhoto(r)).slice(0, 8);
  const weekend = feed.filter((r) => !tonight.includes(r) && readiness(r.activity, month) > 0 && /full day|half day|weekend|saturday|sunday|afternoon|morning/i.test(r.activity.timeText) && hasRealPhoto(r.activity.media)).slice(0, 8);
  // "Your first of the week": one pick that stays the same all week, so there's time to plan it.
  const onBoard = new Set(board.map((b) => b.activityId));
  const weekly = weeklyPick(feed.filter((r) => !onBoard.has(r.activity.id) && goodPhoto(r)), prefs, weekKey());
  // "Try this next": after you've tried something, ideas that build on it.
  const lastTried = board.filter((b) => (b.state === "tried" || b.state === "ongoing") && b.activityId).sort((x, y) => (y.updatedAt ?? "").localeCompare(x.updatedAt ?? ""))[0];
  const triedActivity = lastTried?.activityId ? await getActivity(lastTried.activityId, u.id) : null;
  const next = triedActivity
    ? feed.filter((r) => r.activity.id !== triedActivity.id && !onBoard.has(r.activity.id) && r !== weekly && (r.activity.category === triedActivity.category || r.activity.tags.some((t) => triedActivity.tags.includes(t)))).slice(0, 8)
    : [];
  const used = new Set([...tonight, ...weekend, ...next, weekly].map((r) => r?.activity.id));
  // Things to do, not ways to earn (those have Careers and Side hustles), and only ones with a real photo.
  // Free "Lively Pick" cards, then paid "Sponsored" cards (about 1 in 10, interest-matched), each only when switched on.
  const rest = await withFeatured(await withPicks(feed.filter((r) => !used.has(r.activity.id) && r.activity.category !== "career" && goodPhoto(r)).slice(0, IDEAS), u.id, city), u.id, "home", city);
  const plans = await Promise.all(board.filter((b) => b.state === "planning" || b.state === "want_to_try").slice(0, 8).map(async (b) => ({ ...b, activity: b.activityId ? await getActivity(b.activityId, u.id) : null })));
  const tried = reflections.filter(isFirst).length;
  const looking = onHome(cityToday()) ? recapYear(cityToday()) : null;
  // The eight that fit them best, not the first eight by date.
  const thisWeekend = rankEvents(weekendEvents.filter((e) => e.kind !== "promotion"), prefs, { today: todayInLondon(), friends: friends.events }).slice(0, 8);
  const places = thisWeekend.length || partners.length ? await allPublished() : [];
  // What clearly fits them first, then events with their own or their venue's photo; general category photos last.
  const shown = new Set<string>();
  const partnerCards = partners.map((e) => ({ e, photo: eventPhoto(e, places, shown).src }));
  const weekendCards = thisWeekend.filter(({ event: e }) => !partners.some((p) => p.id === e.id)).map(({ event: e, fit }) => ({ e, fit, photo: eventPhoto(e, places, shown) }))
    .sort((x, y) => Number(y.fit >= FITS) - Number(x.fit >= FITS) || Number(x.photo.generic) - Number(y.photo.generic));
  const cards = rest.map(toCard);
  const ideas = (n: number, title: string) => cards.length > n * 4 && <><h2 className="section-title">{title}</h2><PinGrid even recs={cards.slice(n * 4, n * 4 + 4)} /></>;

  // Everything on the page already, so scrolling on never brings it back.
  const sections = sectionPicks({ feed, all, prefs, off, shown: seenBefore, skip: new Set([...used, ...cards.map((c) => c.activity.id)].filter((x): x is string => !!x)), seed: u.id + cityToday(), month }).slice(0, FIRST_SECTIONS);
  const section = (n: number) => sections[n] && <SectionCard pick={sections[n]} />;
  const onPage = [...sections.map((s) => s.example.activity.id), ...used, ...cards.map((c) => c.activity.id), ...weekendCards.map(({ e }) => e.id), ...partnerCards.map(({ e }) => e.id)].filter((x): x is string => !!x);

  // What goes between the videos, most time-sensitive first. Empty ones drop out.
  const blocks: React.ReactNode[] = [
    looking && <YearCard year={looking} />,
    // Big days about a month away, so there's time to plan them. Only here: never a notification.
    <HomeDays days={comingUp(todayInLondon(), LEAD_DAYS)} />,
    // Suggested around New Year's. After that it's only for people who are on one.
    year.available && (year.boards.length > 0 || year.invites.length > 0 || cityToday() < "2027-02-01") && <HomeYear year={year} offer={cityToday() < "2027-02-01"} />,
    thisWeekend.length > 0 && (
        <>
          <div className="row between"><h2 className="section-title">This weekend in {CITIES[city].name}</h2><Link href="/events?when=weekend" className="btn sm">See all</Link></div>
          <EventCards from={wkFrom} events={weekendCards.map(({ e, photo }) => ({ id: e.id, title: e.title, startsOn: e.startsOn, endsOn: e.endsOn, venue: e.venue, priceText: e.priceText, photo: photo.src }))} />
        </>
      ),
    <FriendFinder people={people} />,
    plans.length > 0 && (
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
      ),
    matches.length > 0 && <FriendMatches matches={matches} />,
    ideas(0, "Picked for you"),
    section(0),
    weekly && (
        <section className="weekly-first">
          <Link prefetch={false} href={`/activity/${weekly.activity.id}`} className="weekly-photo"><Img media={weekly.activity.media} alt={weekly.activity.title} /></Link>
          <div className="weekly-body">
            <span className="guide-kicker" style={{ color: "var(--accent)" }}>Your first of the week</span>
            <Link prefetch={false} href={`/activity/${weekly.activity.id}`}><h2 style={{ margin: 0 }}>{weekly.activity.title}</h2></Link>
            <p className="muted small" style={{ margin: 0 }}>{[weekly.activity.costText, weekly.activity.timeText].filter(Boolean).join(" · ")}</p>
            {weekly.reasons[0] && <p className="small" style={{ margin: 0 }}>{weekly.reasons[0]}</p>}
            <PlanButton activityId={weekly.activity.id} label="Plan it for this week" />
            <p className="muted small" style={{ margin: 0 }}>A new pick every Monday.</p>
          </div>
        </section>
      ),
    tonight.length > 0 && <IdeaShelf title="Ideas for tonight" recs={tonight.map(toCard)} />,
    section(1),
    ideas(1, "Something new to try"),
    partnerCards.length > 0 && <PartnerShelf items={partnerCards} />,
    triedActivity && next.length > 0 && <IdeaShelf title={`You tried ${triedActivity.title}. Try this next`} recs={next.map(toCard)} />,
    weekend.length > 0 && <IdeaShelf title="Ideas for the weekend" recs={weekend.map(toCard)} />,
    section(2),
    survey.due && <PilotSurveyPrompt />,
    ideas(2, "More ideas for you"),
  ].filter(Boolean);

  return (
    <main className="page home-page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <h1 className="sr-only">Home</h1>
      {/* A refresh is a new feed: start again from the top. */}
      <HomeFeed
        key={refreshed}
        meId={u.id}
        media={media}
        blocks={blocks}
        onPage={onPage}
        city={CITIES[city].name}
        today={todayInLondon()}
        swipe={<SwipeHome userId={u.id} city={city} feed={feed} />}
        lead={weekly && (
          <Link prefetch={false} href={`/activity/${weekly.activity.id}`} className="hf-lead"><Img media={weekly.activity.media} large wait alt="" /><b>{weekly.activity.title}</b></Link>
        )}
        top={
          <>
            {stories.available
              ? <StoriesBar initial={stories.rings} me={me} uploads={storageMode() !== "off"}><SectionCircles /><Drift /></StoriesBar>
              : <StoryRow />}
            {trust.available && trust.emailConfigured && !trust.emailVerified && u.role !== "admin" && <VerifyEmailBanner email={u.email} />}
          </>
        }
        end={
          <section className="hf-end">
            <h2>You&apos;ve seen it all for now</h2>
            <p className="muted">{tried ? `${tried} first${tried > 1 ? "s" : ""} logged so far. ` : ""}Come back tomorrow for more, or pick one thing you liked and put a day on it. <Link href="/recap" className="linkish">See your month</Link></p>
            <div className="row"><Link href="/board" className="btn primary">Open my Life Board</Link><Link href="/discover" className="btn white">Explore everything</Link></div>
          </section>
        }
      />
    </main>
  );
}

/** The Monday of this week (YYYY-MM-DD), so the weekly pick changes every Monday. */
function weekKey() {
  const d = new Date(`${cityToday()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

function countdown(date: string) {
  const n = daysUntil(date);
  return n > 1 ? `in ${n} days` : n === 1 ? "tomorrow" : n === 0 ? "today!" : date;
}
