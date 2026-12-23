// One person's taste, and how well anything fits it: ideas, places, events, posts and swipe cards all use this, so
// liking something in one part of Lively shows up everywhere. Pure, and safe to test without a database.
//
// What's kept (preferences.learned) is a number from -3 to 3 for each area ("cat:food"), topic ("topic:hiking") and
// tag ("tag:salsa"). It comes only from what someone did or told us. Nothing about who they are goes in.
import { specificTags } from "./tags";
import { isTopic, topicLabel, topicsIn, topicsOf, type About, type Topic } from "./topics";
import { CATEGORIES, CATEGORY_LABELS, type Category, type FeedbackAction, type Preferences } from "./types";

const LIMIT = 3;
const clamp = (n: number) => Math.max(-LIMIT, Math.min(LIMIT, n));

/** Things people do that say something about their taste. Weakest to strongest within each group. */
export type Signal = "view" | "like" | "outbound" | "save" | "plan" | "went" | "skip" | FeedbackAction;

// Steps add up: something saved, planned and then done counts for all three. A topic moves more than its whole area,
// because saving a boxing gym says a lot about boxing and only a little about golf.
const WEIGHTS: Record<Signal, { cat: number; topic: number; tag: number }> = {
  view: { cat: 0.1, topic: 0.15, tag: 0.05 }, // opened the details
  like: { cat: 0.1, topic: 0.25, tag: 0.1 }, // liked a post about it
  outbound: { cat: 0.2, topic: 0.35, tag: 0.2 }, // tapped the website, booking or directions link
  interested: { cat: 0.4, topic: 0.7, tag: 0.3 }, // "More like this", or interested in an event
  save: { cat: 0.4, topic: 0.8, tag: 0.4 }, // saved it, or swiped right
  want_to_try: { cat: 0.5, topic: 0.9, tag: 0.5 },
  plan: { cat: 0.5, topic: 1, tag: 0.5 }, // put a day on it, or said they're going
  went: { cat: 0.5, topic: 1.1, tag: 0.6 }, // did it
  skip: { cat: -0.05, topic: -0.15, tag: -0.08 }, // swiped past it: far milder than "Not for me"
  not_for_me: { cat: -0.5, topic: -0.8, tag: -0.4 },
};

type Learner = Pick<Preferences, "learned">;
function move(p: Learner, a: About, w: { cat: number; topic: number; tag: number }) {
  const bump = (key: string, by: number) => { p.learned[key] = clamp((p.learned[key] ?? 0) + by); };
  if (a.category) bump(`cat:${a.category}`, w.cat);
  // Something about four topics says less about each of them.
  const topics = topicsOf(a), share = 1 / Math.sqrt(Math.max(1, topics.length));
  for (const t of topics) bump(`topic:${t}`, w.topic * share);
  for (const t of a.tags ?? []) bump(`tag:${t}`, w.tag);
}

/** Update what's learned from one thing someone did. `undo` takes one back. */
export function learn(p: Learner, a: About, signal: Signal, undo = false) {
  const w = WEIGHTS[signal], by = undo ? -1 : 1;
  move(p, a, { cat: w.cat * by, topic: w.topic * by, tag: w.tag * by });
}

/** How it went, in their own words, is the strongest signal. Doing something and disliking it counts against it. */
export function learnFromReflection(p: Learner, a: About, enjoyment: number, wouldDoAgain: boolean) {
  const d = (enjoyment - 3) * 0.4 + (wouldDoAgain ? 0.3 : -0.3);
  move(p, a, { cat: d, topic: d * 1.5, tag: d * 0.75 });
}

/** After this many days a taste counts half as much, unless they keep showing it. */
export const HALF_LIFE_DAYS = 120;
/** Let old tastes fade. Interests someone picked themselves never do. */
export function fade(learned: Record<string, number>, since: string, nowMs = Date.now()): Record<string, number> {
  const days = (nowMs - Date.parse(since)) / 864e5;
  if (!(days > 1 / 24)) return learned; // steady between two pages opened in a row
  const keep = 0.5 ** (days / HALF_LIFE_DAYS);
  return Object.fromEntries(Object.entries(learned).map(([k, v]) => [k, v * keep] as const).filter(([, v]) => Math.abs(v) >= 0.02));
}

export interface Taste { score: number; reasons: string[]; /** The topic that did the most, for keeping a list varied. */ topic?: Topic }

type Known = Pick<Preferences, "interests" | "learned"> & Partial<Pick<Preferences, "curiousAbout" | "typicalDay">>;
const CLEAR = 0.6;
/** From here on something clearly fits: a picked interest plus a little more, or a topic they keep coming back to. */
export const FITS = 1.8;

/**
 * How well something fits, and why. `common` (0 to 1) says how widespread a tag is, so sharing "salsa" counts for more
 * than sharing "beginner".
 */
export function tasteOf(a: About, p: Known, common: (tag: string) => number = () => 0.4): Taste {
  const reasons: string[] = [];
  let score = 0;
  const picked = (p.interests as string[]).includes(a.category ?? "");
  const topics = topicsOf(a);
  const learned = (k: string) => p.learned[k] ?? 0;
  /** The best match plus the worst one: a listing with ten tags isn't watered down by the eight that say nothing. */
  const ends = (vs: number[]) => Math.max(0, ...vs) + Math.min(0, ...vs);

  const best = topics.reduce<Topic | undefined>((b, t) => (learned(`topic:${t}`) > (b ? learned(`topic:${b}`) : 0) ? t : b), undefined);
  const fromTopics = ends(topics.map((t) => learned(`topic:${t}`)));
  const fromCat = a.category ? learned(`cat:${a.category}`) : 0;
  const fromTags = ends(specificTags(a.tags ?? []).map((t) => learned(`tag:${t}`) * (1 - common(t))));
  score += fromTopics * 1.2 + fromCat * 0.5 + fromTags * 0.8;

  if (best && learned(`topic:${best}`) >= CLEAR && fromTopics > 0) reasons.push(`You've been into ${lower(topicLabel(best))} lately`);
  if (picked) {
    score += 2;
    reasons.push(`You said you're into ${lower(CATEGORY_LABELS[a.category as Category])}`);
  }
  if (!reasons.length && fromCat * 0.5 + fromTags * 0.8 > CLEAR) reasons.push("Similar to things you've shown you like");
  return { score, reasons, topic: best ?? topics[0] };
}

const lower = (s: string) => (/^(East|Indian|Middle|Mexican|African|Italian)\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

/** Topics someone wrote about themselves in Settings. */
export const toldTopics = (p: Partial<Pick<Preferences, "curiousAbout" | "typicalDay">>) => new Set(topicsIn(`${p.curiousAbout ?? ""} . ${p.typicalDay ?? ""}`));

export interface Learned { key: string; label: string; more: boolean; strong: boolean }
/** What Lively has picked up about someone, strongest first, in plain words for them to look at and change. */
export function learnedList(learned: Record<string, number>, max = 16): Learned[] {
  return Object.entries(learned)
    .filter(([k, v]) => Math.abs(v) >= 0.3 && (k.startsWith("cat:") || k.startsWith("topic:")))
    .sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]))
    .flatMap(([key, v]) => {
      const id = key.slice(key.indexOf(":") + 1);
      const label = key.startsWith("cat:") ? ((CATEGORIES as readonly string[]).includes(id) ? CATEGORY_LABELS[id as Category] : "") : isTopic(id) ? topicLabel(id) : "";
      return label ? [{ key, label, more: v > 0, strong: Math.abs(v) >= 1.5 }] : [];
    })
    .slice(0, max);
}
/** Forget one of those, along with the tags that belong to it. Returns false if there was nothing to forget. */
export function forget(p: Learner, key: string): boolean {
  if (!/^(cat|topic):/.test(key) || !(key in p.learned)) return false;
  delete p.learned[key];
  const id = key.slice(6);
  if (key.startsWith("topic:")) for (const k of Object.keys(p.learned)) if (k.startsWith("tag:") && (topicsIn(k.slice(4)) as string[]).includes(id)) delete p.learned[k];
  return true;
}

export interface Datable { startsOn: string; endsOn?: string }
/**
 * Order dated events for one person: what fits them first, sooner before later when two fit equally well, and not
 * several of one kind in a row. `friends` holds the ids of events friends have openly said they're going to.
 */
export function rankEvents<E extends About & Datable & { id: string }>(events: E[], p: Known, o: { today: string; friends?: Set<string> }): { event: E; fit: number; why?: string }[] {
  const told = toldTopics(p);
  const left = events.map((event) => {
    const t = tasteOf(event, p);
    const said = topicsOf(event).find((x) => told.has(x));
    const withFriends = o.friends?.has(event.id);
    const fit = t.score + (said ? 1.2 : 0) + (withFriends ? 0.8 : 0);
    const days = Math.max(0, (Date.parse(event.startsOn) - Date.parse(o.today)) / 864e5);
    return { event, fit, topic: t.topic ?? event.category, order: fit + Math.max(0, 0.6 - days * 0.03), why: withFriends ? "A friend is going" : t.reasons[0] ?? (said ? `You mentioned ${lower(topicLabel(said))}` : undefined) };
  }).sort((x, y) => y.order - x.order || x.event.startsOn.localeCompare(y.event.startsOn));
  return varied(left, (x) => x.order, (x) => x.topic).map(({ event, fit, why }) => ({ event, fit, why }));
}

/** Best first, but each one like the last few has to be that much better to come next. */
export function varied<T>(sorted: T[], score: (x: T) => number, kind: (x: T) => string | undefined, cost = 0.5, window = 4): T[] {
  const left = [...sorted], out: T[] = [], recent: (string | undefined)[] = [];
  while (left.length) {
    let at = 0, top = -Infinity;
    // Only the front of the list can win: scores fall as it goes on.
    for (let i = 0; i < Math.min(left.length, 40); i++) {
      const k = kind(left[i]);
      const s = score(left[i]) - (k ? recent.filter((r) => r === k).length * cost : 0);
      if (s > top) { top = s; at = i; }
    }
    const [x] = left.splice(at, 1);
    out.push(x);
    recent.push(kind(x));
    if (recent.length > window) recent.shift();
  }
  return out;
}
