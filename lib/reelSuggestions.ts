// The one thing in Reels that isn't somebody's post: a "plan this" card in every tenth place, picked to go with what the
// person has just been scrolling. It says it's from Lively, so it never passes for a person's post.
import type { CityId } from "./cities";
import { cityToday } from "./dates";
import { asksOn } from "./dateAskStore";
import { db } from "./db";
import type { ReelItem } from "./reels";
import { getFeed } from "./services";
import { aboutPosts } from "./social";
import { cardPool, eventDays } from "./swipeDeck";
import type { CardKind, SwipeCard } from "./swipeKinds";
import { topicsOf, type Topic } from "./topics";

/** Nine posts, then a card. */
export const EVERY = 10;
const POSTS = EVERY - 1;
/** Every third card asks if they'd like to take someone. */
const DATE_EVERY = 3;
const LABELS: Record<CardKind, string> = { event: "Plan this", place: "Go somewhere new", food: "Try a new place to eat", hobby: "Try a new hobby", skill: "Learn something new" };
const label = (c: SwipeCard) => (c.key.startsWith("activity:gd_recipe-") ? "Cook something new" : LABELS[c.kind]);
/** Where two people would go. Not a recipe or something to learn at home. */
const forTwo = (c: SwipeCard) => c.kind === "event" || c.kind === "place" || (c.kind === "food" && !c.key.startsWith("activity:gd_recipe-"));

type PostItem = Extract<ReelItem, { kind: "post" }>;
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/**
 * The best card for someone who has just seen posts about these topics. `cards` come best first, events after ideas, so
 * each side is ranked on its own. Pure, so it's easy to test.
 */
export function bestCard(cards: SwipeCard[], about: Map<Topic, number>, o: { /** Topics of the posts right above it. */ recent?: Set<Topic>; used?: SwipeCard[]; seed?: string; twoOnly?: boolean } = {}): { card: SwipeCard; matches: boolean } | undefined {
  const recent = o.recent ?? new Set(about.keys()), used = o.used ?? [], last = used.at(-1);
  const place = { event: 0, other: 0 };
  let best: { card: SwipeCard; matches: boolean; score: number } | undefined;
  for (const card of cards) {
    const rank = card.kind === "event" ? place.event++ : place.other++;
    if (used.some((u) => u.key === card.key || u.photo === card.photo) || (o.twoOnly && !forTwo(card))) continue;
    const mine = topicsOf(card), match = Math.min(3, mine.reduce((n, t) => n + (about.get(t) ?? 0), 0));
    const score = match - rank * 0.03 - (last?.kind === card.kind ? 0.6 : 0) + (hash((o.seed ?? "") + card.key) % 1000) / 2500;
    if (!best || score > best.score) best = { card, matches: match > 0 && mine.some((t) => recent.has(t)), score };
  }
  return best;
}

function item(c: SwipeCard, matches: boolean, date: boolean): ReelItem {
  const event = c.kind === "event", id = c.key.slice(c.key.indexOf(":") + 1);
  const fact = (l: string) => c.facts.find((f) => f.label === l)?.value ?? "";
  return {
    kind: "lively", key: date ? `date:${c.key}` : c.key, label: date ? "Make it a date" : label(c), image: c.photo, credit: c.credit?.label, saved: false,
    when: event && c.startsOn ? eventDays({ startsOn: c.startsOn, endsOn: c.endsOn }) : undefined,
    ...(date ? { ask: `/plan/date?${event ? "event" : "activity"}=${encodeURIComponent(id)}` } : {}),
    idea: { id, title: c.title, href: c.href, cost: fact("Cost"), time: event ? "" : fact("Time"), where: matches ? "Goes with what you've been scrolling" : c.why ?? fact("Where").split(",")[0], plan: !event },
  };
}

/** Put a card in every tenth place. With fewer than nine posts there isn't one. */
export async function withSuggestions(userId: string, city: CityId, posts: PostItem[], o: { watched: Set<string>; since?: number }): Promise<ReelItem[]> {
  if (posts.length < POSTS) return posts;
  const [feed, about, dates] = await Promise.all([getFeed(userId, city, o.since), aboutPosts(posts.map((p) => p.post)), db().then(asksOn)]);
  const pool = await cardPool(userId, city, "all", new Set(), feed);
  const seed = userId + cityToday() + (o.since ?? "");
  const topics = new Map<Topic, number>();
  const add = (p: PostItem, n: number) => { for (const t of topicsOf(about.get(p.key) ?? {})) topics.set(t, (topics.get(t) ?? 0) + n); };
  // What they've watched before counts a little, what's right above the card counts more, and a like or a save the most.
  for (const p of posts) if (o.watched.has(p.key)) add(p, 0.25);
  const out: ReelItem[] = [];
  const used: SwipeCard[] = [];
  posts.forEach((p, i) => {
    out.push(p);
    add(p, p.post.liked || p.saved ? 2 : 0.5);
    if ((i + 1) % POSTS) return;
    const date = dates && used.length % DATE_EVERY === 1;
    const recent = new Set(posts.slice(i + 1 - POSTS, i + 1).flatMap((x) => topicsOf(about.get(x.key) ?? {})));
    const pick = bestCard(pool, topics, { recent, used, seed, twoOnly: date });
    if (!pick) return;
    used.push(pick.card);
    out.push(item(pick.card, pick.matches, date));
    // Newer posts say more about right now than the first ones did.
    for (const [t, n] of topics) topics.set(t, n / 3);
  });
  return out;
}
