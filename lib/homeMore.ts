// What comes next on Home as you keep scrolling (components/home/HomeFeed.tsx asks for a little at a time).
import { shownBefore } from "./analytics";
import type { CityId } from "./cities";
import { listEvents, todayInLondon } from "./cityEvents";
import { db } from "./db";
import { cityToday } from "./dates";
import { eventPhoto } from "./eventPhoto";
import { memberPosts, officialVideos } from "./homeFeed";
import type { HomeEvent, HomeMedia, HomeMore } from "./homeMix";
import { sectionPicks } from "./homeSections";
import { hasRealPhoto, toCard, type Recommendation } from "./recommend";
import { allPublished, getFeed, getPreferences } from "./services";
import { friendPicks } from "./sharing";
import { rankEvents } from "./taste";
import type { Activity } from "./types";

/** Section cards on the page to begin with (app/home/page.tsx). The ones after it come here, taking turns with events. */
export const FIRST_SECTIONS = 3;
/** Cards in one go, and how many of them are places nearby rather than ideas. */
const CARDS = 8, PLACES = 2, EVENTS = 8;
const MAX_SEEN = 5000;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** Things to do with a real photo. Ways to earn have Careers and Side hustles, and seasons have Rec leagues. */
export const homeIdea = (a: Activity) => a.category !== "career" && hasRealPhoto(a.media) && !/^gd_(cert|biz|skill|hustle)-/.test(a.id);

/**
 * The next piece of Home: eight cards, one video or photo while there are any left, and every other time a row of
 * events or a section card. `seen` is everything already on the page, so nothing shows twice. Best matches first, then every other
 * place in the city with a photo, in a new order each day, the ones they haven't been shown lately first.
 */
export async function homeMore(userId: string, city: CityId, o: { seen?: unknown; step?: unknown; /** When they last pulled down to refresh. */ since?: number }): Promise<HomeMore> {
  const seen = new Set((Array.isArray(o.seen) ? o.seen : []).slice(0, MAX_SEEN).filter((x): x is string => typeof x === "string"));
  const wantEvents = Number(o.step) % 2 === 1;
  const [feed, all, off, media, events, shown, prefs] = await Promise.all([
    getFeed(userId, city, o.since), allPublished(city), setAside(userId), nextMedia(userId, city, seen),
    wantEvents ? nextEvents(userId, city, seen) : [],
    shownBefore(userId, o.since), getPreferences(userId),
  ]);
  const seed = userId + cityToday();
  const step = Math.max(0, Math.floor(Number(o.step)) || 0);
  const sections = wantEvents ? [] : sectionPicks({ feed, all, prefs, skip: seen, off, shown, seed, month: Number(cityToday().slice(5, 7)) - 1 });
  const section = sections.length ? sections[(FIRST_SECTIONS + step / 2) % sections.length] : null;
  if (section) seen.add(section.example.activity.id);
  const inFeed = new Set(feed.map((r) => r.activity.id));
  const ideas = feed.filter((r) => !seen.has(r.activity.id) && homeIdea(r.activity));
  const places = all
    .filter((a) => !seen.has(a.id) && !inFeed.has(a.id) && !off.has(a.id) && homeIdea(a) && !/^(tor_)?lg_/.test(a.id))
    .map((a) => ({ a, at: shown[a.id] ?? 0, h: hash(seed + a.id) })).sort((x, y) => x.at - y.at || x.h - y.h)
    .slice(0, CARDS).map(({ a }): Recommendation => ({ activity: a, score: 0, slot: "adjacent", reasons: [] }));
  const near = places.slice(0, Math.max(PLACES, CARDS - ideas.length));
  const picked = ideas.slice(0, CARDS - near.length);
  // Spread the places among the ideas instead of leaving them at the end.
  const cards = [...picked];
  near.forEach((r, i) => cards.splice(Math.min(cards.length, 2 + i * 4), 0, r));
  return { cards: cards.map(toCard), media, events, section, done: cards.length < CARDS };
}

/** Said "not for me", or already on a board. (getFeed leaves these out by itself.) */
export async function setAside(userId: string): Promise<Set<string>> {
  const rows = await (await db()).query("select activity_id from feedback where user_id = $1 and action = 'not_for_me' union select activity_id from board_items where user_id = $1 and activity_id is not null", [userId]);
  return new Set(rows.map((r) => r.activity_id as string));
}

/** Members' posts first, any age, then the official videos that haven't had a turn. */
async function nextMedia(userId: string, city: CityId, seen: Set<string>): Promise<HomeMedia | null> {
  const post = (await memberPosts(userId, { days: 3650, most: 1, skip: seen }))[0];
  if (post) return { kind: "post", key: post.key, item: post };
  const video = (await officialVideos(city)).find((v) => !seen.has(v.yt));
  return video ? { kind: "official", key: video.yt, video } : null;
}

async function nextEvents(userId: string, city: CityId, seen: Set<string>): Promise<HomeEvent[]> {
  const today = todayInLondon();
  const [list, prefs, friends] = await Promise.all([listEvents(userId, { city, limit: 500 }), getPreferences(userId), friendPicks(userId)]);
  const next = rankEvents(list.filter((e) => e.kind !== "promotion" && !seen.has(e.id)), prefs, { today, friends: friends.events }).slice(0, EVENTS);
  // One or two on their own would be a mostly empty row.
  if (next.length < 3) return [];
  const places = await allPublished(), used = new Set<string>();
  return next.map(({ event: e }) => ({ id: e.id, title: e.title, startsOn: e.startsOn, endsOn: e.endsOn, venue: e.venue, priceText: e.priceText, photo: eventPhoto(e, places, used).src }));
}
