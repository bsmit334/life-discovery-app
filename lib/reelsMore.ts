// What Reels shows once someone has seen the members' posts: real events, places and things to try in their city, and
// official videos about what's coming up. Each one says it's from Lively, so it never passes for a person's post.
import type { CityId } from "./cities";
import { cityToday } from "./dates";
import { officialVideos } from "./homeFeed";
import type { VideoCard } from "./officialVideos";
import type { ReelItem } from "./reels";
import { getFeed } from "./services";
import { cardPool, eventDays, pickStack } from "./swipeDeck";
import { KIND_LABELS, type SwipeCard } from "./swipeKinds";

/** One go: this many cards and videos, with a video every fourth. */
const CARDS = 6, VIDEOS = 2, EVERY = 4;
const MAX_SEEN = 3000;
/** Events and videos worth rotating: the best few take turns at the front. */
const FRONT = 8;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** Mix up the first few, so coming back later doesn't open on the same one. The rest keep their order. */
export const shuffleFront = <T>(xs: T[], key: (x: T) => string, seed: string, n = FRONT) =>
  [...xs.slice(0, n).map((x) => ({ x, h: hash(seed + key(x)) })).sort((a, b) => a.h - b.h).map(({ x }) => x), ...xs.slice(n)];

function cardItem(c: SwipeCard): ReelItem {
  const event = c.kind === "event";
  const fact = (l: string) => c.facts.find((f) => f.label === l)?.value ?? "";
  return {
    kind: "lively", key: c.key, label: KIND_LABELS[c.kind], image: c.photo, credit: c.credit?.label, saved: false,
    when: event && c.startsOn ? eventDays({ startsOn: c.startsOn, endsOn: c.endsOn }) : undefined,
    idea: { id: c.key.slice(c.key.indexOf(":") + 1), title: c.title, href: c.href, cost: fact("Cost"), time: event ? "" : fact("Time"), where: c.why ?? fact("Where").split(",")[0], plan: !event },
  };
}

const coversOf = (v: VideoCard) => `${v.about.kind}:${v.about.id}`;

export async function reelsMore(userId: string, city: CityId, o: { seen?: unknown; since?: number }): Promise<{ items: ReelItem[]; done: boolean }> {
  const seen = new Set((Array.isArray(o.seen) ? o.seen : []).slice(0, MAX_SEEN).filter((x): x is string => typeof x === "string"));
  // A new seed every few hours, and whenever they pull down to refresh.
  const seed = `${userId}${cityToday()}${Math.floor(Date.now() / (3 * 3600_000))}${o.since ?? ""}`;
  const [feed, official] = await Promise.all([getFeed(userId, city, o.since), officialVideos(city).catch(() => [])]);
  const videos = shuffleFront(official.filter((v) => !seen.has(`yt:${v.yt}`) && !seen.has(coversOf(v))), (v) => v.yt, seed).slice(0, VIDEOS);
  const covered = new Set([...seen, ...videos.map(coversOf)]);
  const pool = await cardPool(userId, city, "all", covered, feed);
  const events = shuffleFront(pool.filter((c) => c.kind === "event"), (c) => c.key, seed);
  const cards = pickStack([...events, ...pool.filter((c) => c.kind !== "event")], "all", CARDS).map(cardItem);
  const items: ReelItem[] = [];
  const next = [...videos];
  // A video leads each go and comes back every fourth card, until they've all had a turn.
  while (cards.length || next.length) {
    const v = items.length % EVERY === 0 || !cards.length ? next.shift() : undefined;
    items.push(v ? { kind: "official", key: `yt:${v.yt}`, covers: coversOf(v), video: v, saved: false } : cards.shift()!);
  }
  return { items, done: items.length < CARDS };
}
