// Recommendation logic, deliberately simple and explainable (see DECISIONS.md).
// score = taste (lib/taste.ts: interests, topics and tags learned from what they do) + practical fit + quality
//         + freshness + something a friend openly shared - fatigue
// The feed then mixes three kinds of picks so nobody is locked into one label:
//   familiar  - what you said you like, or have shown you like
//   adjacent  - shares something with what you saved, tried or do now ("because you liked X")
//   surprise  - an area you haven't explored yet
// How often surprises appear adapts to the person: if they engage with them, a few more;
// if they skip them, a few fewer (always between 1 in 6 and 1 in 3).
import type { Activity, BoardItem, Category, Feedback, Preferences } from "./types";
import { inSeason } from "./season";
import { specificTags } from "./tags";
import { FITS, tasteOf, toldTopics } from "./taste";
import { topicLabel, topicsOf, type Topic } from "./topics";
import { CATEGORY_LABELS } from "./types";
import { bottomLevel, topLevel } from "./ownRange";
import { isFree } from "./price";

export type Slot = "familiar" | "adjacent" | "surprise";

export interface Recommendation {
  activity: Activity;
  score: number;
  slot: Slot;
  reasons: string[];
  /** Close to something they've shown they like. */
  fits?: boolean;
  /** Set on a paid, labelled Featured card (lib/placements.ts). */
  featured?: { placementId: string; label: string; surface: "home" | "explore" | "reels" };
  /** Set on a free card that Lively chose by hand (lib/picks.ts). Nobody paid for it. */
  pick?: { note: string };
}

/** What a photo card needs: enough to draw it and to search or sort it in the browser. */
export type CardActivity = Pick<Activity, "id" | "title" | "category" | "costText" | "timeText" | "media" | "address" | "lat" | "lng" | "placeKind">;
export interface CardRec { activity: CardActivity; slot: Slot; reasons: string[]; featured?: Recommendation["featured"]; pick?: Recommendation["pick"] }

/** Cards never show the large copy, and only need the colour when there's no photo to fall back on. */
const cardMedia = (m: Activity["media"]): Activity["media"] => ({ kind: m.kind, emoji: "", gradient: m.gradient, url: m.url, ...(m.site ? { site: m.site } : {}), ...(m.mapTile ? { mapTile: true } : {}) });

/**
 * Strip a recommendation down to its card. Home and Explore hand the browser the whole feed
 * (hundreds of items), so sending full activities made those pages over 2 MB.
 */
export function toCard(r: Recommendation): CardRec {
  const a = r.activity;
  return {
    activity: { id: a.id, title: a.title, category: a.category, costText: a.costText, timeText: a.timeText, media: cardMedia(a.media), address: a.address, lat: a.lat, lng: a.lng, placeKind: a.placeKind },
    slot: r.slot,
    reasons: r.reasons.slice(0, 1),
    ...(r.featured ? { featured: r.featured } : {}),
    ...(r.pick ? { pick: r.pick } : {}),
  };
}

/** A real photo, not a map of the spot or a plain colour tile. */
export const hasRealPhoto = (m: Activity["media"]) => m.kind !== "placeholder" && !m.mapTile && !!(m.url || m.site);

/**
 * Photo grids look unfinished when maps and plain tiles bunch up near the top. Keep the order, but let
 * only one card without a photo through after every `every` photo cards. The others follow at the end.
 * One that fits this person well only waits half as long: many hobby shops have no photo yet.
 */
export function photosFirst<T extends { activity: { media: Activity["media"] }; fits?: boolean }>(recs: T[], every = 11): T[] {
  const plain = recs.filter((r) => !hasRealPhoto(r.activity.media));
  const out: T[] = [];
  let n = 0;
  for (const r of recs) {
    if (!hasRealPhoto(r.activity.media)) continue;
    out.push(r);
    if (plain.length && ++n >= (plain[0].fits ? Math.ceil(every / 2) : every)) { out.push(plain.shift()!); n = 0; }
  }
  return [...out, ...plain];
}

/** Default: every Nth card is an exploration pick. A hypothesis to test, not a fixed decision. */
export const EXPLORATION_EVERY = 4;
/** Every Nth card (that isn't a surprise) is an "adjacent" pick when one is available. */
export const ADJACENT_EVERY = 3;

export function defaultPreferences(userId: string): Preferences {
  return {
    userId,
    onboarded: false,
    interests: [],
    curiousAbout: "",
    typicalDay: "",
    budget: "any",
    energy: "any",
    social: "either",
    time: "flexible",
    learned: {},
    updatedAt: new Date().toISOString(),
  };
}

// Common words that say nothing about interests ("Matches \"the\"" was showing up).
const STOPWORDS = new Set("the and for you your are was were with from that this have has had not but all any can our out who what when where which how why its into onto than then them they their there these those just like more most some very really much many also get got about after before over under again only own same too will would could should been being doing does did its i'm im day days week weeks time times work working job jobs stuff thing things lot lots try want need make made going go new one two three".split(" "));
function words(s: string): string[] {
  return s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

/** Small deterministic jitter so feeds vary day to day without being random in tests. */
function jitter(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/** How far down an out-of-season idea goes: still there to save, but not in January's first picks. */
const OUT_OF_SEASON = 2.5;

let lastTold: { text: string; topics: Set<Topic> } | undefined;
/** The same few sentences are checked against thousands of listings in a row. */
function toldTopicsOf(text: string) {
  if (lastTold?.text !== text) lastTold = { text, topics: toldTopics({ curiousAbout: text }) };
  return lastTold.topics;
}

export function scoreActivity(a: Activity, prefs: Preferences, nowMs = Date.now(), common?: (tag: string) => number): { score: number; reasons: string[]; affinity: number; topic?: Topic } {
  const taste = tasteOf(a, prefs, common);
  const reasons = [...taste.reasons];
  let affinity = taste.score;

  const told = prefs.curiousAbout + " " + prefs.typicalDay;
  const curious = new Set(words(told));
  const hits = curious.size ? [...a.tags.flatMap((t) => t.split("-")), ...words(a.title)].filter((w) => curious.has(w)) : [];
  const said = curious.size ? topicsOf(a).find((t) => toldTopicsOf(told).has(t)) : undefined;
  if (hits.length || said) {
    affinity += 1.2;
    reasons.push(hits.length ? `Matches "${hits[0]}" from what you told us` : `Fits what you told us: ${topicLabel(said!).toLowerCase()}`);
  }

  let fit = 0;
  const budgetMax = topLevel(prefs.budget);
  const budgetMin = bottomLevel(prefs.budget);
  if (a.costTier > budgetMax) fit -= 1.2 * (a.costTier - budgetMax);
  // Cheaper than they were looking for is a much smaller miss than too expensive.
  else if (a.costTier < budgetMin) fit -= 0.4 * (budgetMin - a.costTier);
  else if (prefs.budget !== "any") reasons.push(isFree(a) ? "Free" : "Fits your budget");

  const lvl = { low: 0, medium: 1, high: 2 };
  if (prefs.energy !== "any") {
    const d = Math.abs(lvl[a.energy] - lvl[prefs.energy]);
    fit -= d * 0.5;
    if (d === 0) reasons.push(`Matches your ${prefs.energy}-energy preference`);
  }
  if (prefs.social === "solo" && a.social === "social") fit -= 0.75;
  if (prefs.social === "social" && a.social === "solo") fit -= 0.75;
  // Only claim it's social (or solo-friendly) when the activity itself is.
  if (prefs.social === "solo" && a.social !== "social") reasons.push("Works solo");
  if (prefs.social === "social" && a.social === "social") reasons.push("A good way to meet people");
  if (prefs.time === "evening" && /full day|weekend/i.test(a.timeText)) fit -= 0.6;
  if (!inSeason(a, new Date(nowMs).getMonth())) fit -= OUT_OF_SEASON;

  const ageDays = (nowMs - Date.parse(a.createdAt)) / 864e5;
  const freshness = Math.max(0, 0.3 - ageDays / 100);
  const score = affinity + fit + a.quality * 0.5 + freshness;
  return { score, reasons, affinity, topic: taste.topic };
}

/** What a person has been shown and how they responded, by slot (last 30 days). */
export interface SlotStats {
  surprise: { shown: number; engaged: number };
  other: { shown: number; engaged: number };
}

/**
 * How often to show a surprise, from how this person responds to them.
 * Needs at least 8 surprises shown before it moves off the default.
 */
export function explorationEvery(stats?: SlotStats): number {
  if (!stats || stats.surprise.shown < 8) return EXPLORATION_EVERY;
  const rate = (x: { shown: number; engaged: number }) => (x.engaged + 0.5) / (x.shown + 5);
  const ratio = rate(stats.surprise) / rate(stats.other);
  const share = Math.max(1 / 6, Math.min(1 / 3, (1 / EXPLORATION_EVERY) * ratio));
  return Math.round(1 / share);
}

/** What friends have openly shared, by activity id (lib/sharing.ts friendPicks). Never holds anything private. */
export type FriendPicks = Map<string, "going" | "saved">;

export interface FeedInput {
  activities: Activity[];
  prefs: Preferences;
  feedback: Feedback[]; // this user's feedback only
  board: BoardItem[]; // this user's board only
  /** How many times each activity was shown to this user recently (for fatigue). */
  impressions?: Record<string, number>;
  slotStats?: SlotStats;
  friends?: FriendPicks;
  seed?: string;
  nowMs?: number;
}

type Scored = { a: Activity; score: number; reasons: string[]; affinity: number; topic?: Topic };

/** Said when nothing about the person explains a pick. */
export const NO_REASON = "A good one to start with";
/** Certificates, side businesses, programs and big trips are commitments, not a "something different" for tonight. */
const isBigStep = (a: Activity) => /^gd_(cert|biz|hustle|skill|workout)-/.test(a.id) || a.category === "career" || a.tags.includes("big-trip");
/** Every Nth card may be one without a real photo. Pages that show photos leave them out, and the mix still holds. */
const PLAIN_EVERY = 6;
/** Each card on the same topic among the last few costs this much, so one hobby leads without filling the screen. */
const SAME_TOPIC = 0.45;

export function buildFeed({ activities, prefs, feedback, board, impressions = {}, slotStats, friends, seed = "", nowMs = Date.now() }: FeedInput): Recommendation[] {
  const rejected = new Set(feedback.filter((f) => f.action === "not_for_me").map((f) => f.activityId));
  const reacted = new Set(feedback.map((f) => f.activityId));
  const onBoard = new Set(board.map((b) => b.activityId).filter(Boolean) as string[]);
  const byId = new Map(activities.map((a) => [a.id, a]));

  // How widespread each tag is, and in which areas: sharing a rare tag means more than sharing a common one.
  const tagCount = new Map<string, number>();
  const tagInPicked = new Map<string, Map<Category, number>>();
  for (const a of activities) for (const t of specificTags(a.tags)) {
    tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
    if (prefs.interests.includes(a.category)) {
      const by = tagInPicked.get(t) ?? new Map<Category, number>();
      by.set(a.category, (by.get(a.category) ?? 0) + 1);
      tagInPicked.set(t, by);
    }
  }
  const all = Math.log(Math.max(10, activities.length));
  const common = (t: string) => Math.min(0.9, Math.log(tagCount.get(t) ?? 1) / all);
  const links = (a: Activity) => specificTags(a.tags).filter((t) => common(t) < 0.5);

  // "Sources": things this person liked, saved, tried or does now. Adjacent picks hang off these.
  const sources: { a: Activity; why: string }[] = [];
  const addSource = (id: string | undefined, why: string) => {
    const a = id ? byId.get(id) : undefined;
    if (a && !sources.some((s) => s.a.id === a.id)) sources.push({ a, why });
  };
  const boardOrder = [...board].sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
  for (const b of boardOrder) if (b.state === "ongoing") addSource(b.activityId, "Goes with %s, which you're doing now");
  for (const b of boardOrder) if (b.state === "tried") addSource(b.activityId, "Because you tried %s");
  for (const b of boardOrder) addSource(b.activityId, "Because you saved %s");
  for (const f of feedback) if (f.action !== "not_for_me") addSource(f.activityId, "Because you liked %s");
  // What two things have in common: a topic, or a tag that few things have. The first source with it gives the reason.
  const bySource = new Map<string, { a: Activity; why: string }[]>();
  const marks = (a: Activity) => [...topicsOf(a), ...links(a).map((t) => `#${t}`)];
  for (const s of sources) for (const m of marks(s.a)) bySource.set(m, [...(bySource.get(m) ?? []), s]);
  /** The picked area a tag mostly belongs to. "City" is in a museum and in Cancun, so it links neither to collecting. */
  const areaOf = (t: string): Category | undefined => {
    for (const [c, n] of tagInPicked.get(t) ?? []) if (n / tagCount.get(t)! >= 0.3 && n > 1) return c;
  };

  const scored: Scored[] = activities
    .filter((a) => a.status === "published" && !rejected.has(a.id) && !onBoard.has(a.id))
    .map((a) => {
      const s = scoreActivity(a, prefs, nowMs, common);
      // Already reacted to: let the feed move on to new things.
      const seen = reacted.has(a.id) ? -1.5 : 0;
      // Shown several times and passed over: ease it back so the feed stays fresh.
      const fatigue = reacted.has(a.id) ? 0 : Math.min(1.5, Math.max(0, (impressions[a.id] ?? 0) - 2) * 0.3);
      // A certificate or a week away needs more than one shared topic to come up early.
      const big = isBigStep(a) && !prefs.interests.includes(a.category) ? 0.8 : 0;
      // A nudge, not a takeover: it can't lift something they clearly don't like.
      const friend = s.affinity > -0.5 ? friends?.get(a.id) : undefined;
      if (friend) s.reasons.unshift(friend === "going" ? "A friend is going" : "On a board a friend shares with you");
      return { a, ...s, score: s.score + seen - fatigue - big + (friend === "going" ? 0.8 : friend ? 0.5 : 0) + jitter(seed + a.id) * 0.3 };
    })
    .sort((x, y) => y.score - x.score);

  const learnedCat = (a: Activity) => prefs.learned[`cat:${a.category}`] ?? 0;
  const isFamiliar = (a: Activity) => prefs.interests.includes(a.category) || learnedCat(a) > 0.3;
  const isUnexplored = (a: Activity) =>
    !prefs.interests.includes(a.category) && learnedCat(a) <= 0 && !sources.some((s) => s.a.category === a.category);
  const adjacentReason = (a: Activity): string | undefined => {
    for (const m of marks(a)) {
      const from = bySource.get(m);
      // Prefer a saved thing from the same category, so the reason reads as a real connection.
      const src = from?.find((s) => s.a.category === a.category) ?? from?.[0];
      if (src) return src.why.replace("%s", `"${src.a.title}"`);
    }
    // Plain words only: tags are internal labels (some come from imports), so never show them.
    for (const t of links(a)) { const c = areaOf(t); if (c) return `Because you're into ${CATEGORY_LABELS[c].toLowerCase()}`; }
    return undefined;
  };

  // The mix is made from cards with a real photo, because those are the ones pages show first.
  const pretty = scored.filter((s) => hasRealPhoto(s.a.media));
  const plain = scored.filter((s) => !hasRealPhoto(s.a.media));
  const fresh = (s: Scored) => !reacted.has(s.a.id);
  const light = (s: Scored) => !isBigStep(s.a);
  const surprises = pretty.filter((s) => isUnexplored(s.a) && fresh(s)).sort((x, y) => y.score - y.affinity - (x.score - x.affinity));
  const surprisePool = [...surprises.filter(light), ...surprises.filter((s) => !light(s))];
  const adjacentAll = pretty.filter((s) => !isFamiliar(s.a) && fresh(s) && adjacentReason(s.a));

  const every = explorationEvery(slotStats);
  const out: Recommendation[] = [];
  const used = new Set<string>();
  // Surprises take turns between the areas someone hasn't explored. Without this one well-written
  // area (career guides) filled nearly every surprise slot.
  const surprised = new Map<Category, number>();
  const nextSurprise = () => {
    let best: Scored | undefined;
    const looked = new Set<Category>();
    for (const s of surprisePool) {
      if (used.has(s.a.id) || looked.has(s.a.category)) continue;
      looked.add(s.a.category);
      // Areas made up only of big steps wait until the lighter ones run out.
      if (!best || (light(s) || !light(best)) && (surprised.get(s.a.category) ?? 0) < (surprised.get(best.a.category) ?? 0)) best = s;
    }
    if (best) surprised.set(best.a.category, (surprised.get(best.a.category) ?? 0) + 1);
    return best;
  };
  const recent: Scored[] = [];
  const kindOf = (s: Scored) => s.topic ?? s.a.category;
  /**
   * Best remaining, with some variety: each card like the last few has to be that much better to come next, and three
   * of the same area in a row are avoided when there's a close alternative.
   */
  const pickFrom = (pool: Scored[]) => {
    const last = recent.slice(-2).map((r) => r.a.category);
    const repeat = last.length === 2 && last[0] === last[1] ? last[0] : undefined;
    let best: Scored | undefined, top = -Infinity, first: Scored | undefined, looked = 0;
    for (const s of pool) {
      if (used.has(s.a.id)) continue;
      first ??= s;
      // Scores only fall from here, so nothing further down can win.
      if (s.score < top || ++looked > 60) break;
      const worth = s.score - recent.filter((r) => kindOf(r) === kindOf(s)).length * SAME_TOPIC - (s.a.category === repeat ? 2 : 0);
      if (worth > top) { top = worth; best = s; }
    }
    return best ?? first;
  };
  const add = (pick: Scored, wantSurprise: boolean) => {
    used.add(pick.a.id);
    recent.push(pick);
    if (recent.length > 5) recent.shift();
    let slot: Slot = "familiar";
    const reasons = [...pick.reasons];
    const adj = adjacentReason(pick.a);
    if (wantSurprise && isUnexplored(pick.a)) {
      slot = "surprise";
      reasons.unshift("Something different: you haven't explored this area yet");
    } else if (!isFamiliar(pick.a) && adj) {
      slot = "adjacent";
      reasons.unshift(adj);
    }
    if (reasons.length === 0) reasons.push(NO_REASON);
    out.push({ activity: pick.a, score: pick.score, slot, reasons: reasons.slice(0, 3), ...(pick.affinity >= FITS ? { fits: true } : {}) });
  };

  for (let pos = 1; pos <= pretty.length; pos++) {
    const wantSurprise = pos % every === 0;
    const wantAdjacent = !wantSurprise && pos % ADJACENT_EVERY === 0;
    const pick = (wantSurprise ? nextSurprise() : wantAdjacent ? pickFrom(adjacentAll) : undefined) ?? pickFrom(pretty);
    if (!pick) break;
    add(pick, wantSurprise);
    if (pos % PLAIN_EVERY === 0) { const p = plain.find((s) => !used.has(s.a.id)); if (p) add(p, false); }
  }
  for (const p of plain) if (!used.has(p.a.id)) add(p, false);
  return out;
}
