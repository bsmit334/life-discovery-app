// Recommendation logic, deliberately simple and explainable (see DECISIONS.md).
// score = interest affinity + learned affinity + practical fit + quality + freshness - fatigue
// The feed then mixes three kinds of picks so nobody is locked into one label:
//   familiar  - what you said you like, or have shown you like
//   adjacent  - shares something with what you saved, tried or do now ("because you liked X")
//   surprise  - an area you haven't explored yet
// How often surprises appear adapts to the person: if they engage with them, a few more;
// if they skip them, a few fewer (always between 1 in 6 and 1 in 3).
import type { Activity, BoardItem, Category, Feedback, FeedbackAction, Preferences } from "./types";
import { specificTags } from "./tags";
import { CATEGORY_LABELS } from "./types";
import { bottomLevel, topLevel } from "./ownRange";
import { isFree } from "./price";

export type Slot = "familiar" | "adjacent" | "surprise";

export interface Recommendation {
  activity: Activity;
  score: number;
  slot: Slot;
  reasons: string[];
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
 */
export function photosFirst<T extends { activity: { media: Activity["media"] } }>(recs: T[], every = 11): T[] {
  const plain = recs.filter((r) => !hasRealPhoto(r.activity.media));
  const out: T[] = [];
  let n = 0;
  for (const r of recs) {
    if (!hasRealPhoto(r.activity.media)) continue;
    out.push(r);
    if (++n % every === 0 && plain.length) out.push(plain.shift()!);
  }
  return [...out, ...plain];
}

/** Default: every Nth card is an exploration pick. A hypothesis to test, not a fixed decision. */
export const EXPLORATION_EVERY = 4;
/** Every Nth card (that isn't a surprise) is an "adjacent" pick when one is available. */
export const ADJACENT_EVERY = 3;

const clamp = (n: number, lo = -3, hi = 3) => Math.max(lo, Math.min(hi, n));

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

const FEEDBACK_WEIGHTS: Record<FeedbackAction, { cat: number; tag: number }> = {
  interested: { cat: 0.5, tag: 0.3 },
  want_to_try: { cat: 1, tag: 0.5 },
  not_for_me: { cat: -0.6, tag: -0.4 },
};

/** Update learned weights in place from one feedback action. */
export function learnFromFeedback(prefs: Preferences, activity: Activity, action: FeedbackAction) {
  const w = FEEDBACK_WEIGHTS[action];
  bump(prefs, `cat:${activity.category}`, w.cat);
  for (const t of activity.tags) bump(prefs, `tag:${t}`, w.tag);
}

/** Lighter, implicit signals from what people do (not just what they tap). */
export type Signal = "view" | "save" | "plan" | "outbound";
const SIGNAL_WEIGHTS: Record<Signal, { cat: number; tag: number }> = {
  view: { cat: 0.1, tag: 0.05 }, // opened the details
  save: { cat: 0.3, tag: 0.2 }, // saved to Curious
  plan: { cat: 0.6, tag: 0.4 }, // moved to Planning
  outbound: { cat: 0.3, tag: 0.2 }, // tapped the website, booking or directions link
};

export function learnFromSignal(prefs: Preferences, activity: Activity, signal: Signal) {
  const w = SIGNAL_WEIGHTS[signal];
  bump(prefs, `cat:${activity.category}`, w.cat);
  for (const t of activity.tags) bump(prefs, `tag:${t}`, w.tag);
}

/** Reflections after trying something are the strongest signal we have. */
export function learnFromReflection(prefs: Preferences, activity: Activity, enjoyment: number, wouldDoAgain: boolean) {
  const delta = (enjoyment - 3) * 0.4 + (wouldDoAgain ? 0.3 : -0.3);
  bump(prefs, `cat:${activity.category}`, delta);
  for (const t of activity.tags) bump(prefs, `tag:${t}`, delta * 0.75);
}

function bump(prefs: Preferences, key: string, delta: number) {
  prefs.learned[key] = clamp((prefs.learned[key] ?? 0) + delta);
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

export function scoreActivity(a: Activity, prefs: Preferences, nowMs = Date.now()): { score: number; reasons: string[]; affinity: number } {
  const reasons: string[] = [];
  let affinity = 0;

  if (prefs.interests.includes(a.category)) {
    affinity += 2;
    reasons.push(`You said you're into ${CATEGORY_LABELS[a.category].toLowerCase()}`);
  }
  const catLearned = prefs.learned[`cat:${a.category}`] ?? 0;
  const tagLearned = a.tags.reduce((s, t) => s + (prefs.learned[`tag:${t}`] ?? 0), 0) / Math.max(1, a.tags.length);
  affinity += catLearned + tagLearned * 1.5;
  if (catLearned + tagLearned > 0.6) reasons.push("Similar to things you've saved");

  const curious = new Set(words(prefs.curiousAbout + " " + prefs.typicalDay));
  const hits = [...a.tags.flatMap((t) => t.split("-")), ...words(a.title)].filter((w) => curious.has(w));
  if (hits.length) {
    affinity += 1.2;
    reasons.push(`Matches "${hits[0]}" from what you told us`);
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

  const ageDays = (nowMs - Date.parse(a.createdAt)) / 864e5;
  const freshness = Math.max(0, 0.3 - ageDays / 100);
  const score = affinity + fit + a.quality * 0.5 + freshness;
  return { score, reasons, affinity };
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

export interface FeedInput {
  activities: Activity[];
  prefs: Preferences;
  feedback: Feedback[]; // this user's feedback only
  board: BoardItem[]; // this user's board only
  /** How many times each activity was shown to this user recently (for fatigue). */
  impressions?: Record<string, number>;
  slotStats?: SlotStats;
  seed?: string;
  nowMs?: number;
}

type Scored = { a: Activity; score: number; reasons: string[]; affinity: number };

export function buildFeed({ activities, prefs, feedback, board, impressions = {}, slotStats, seed = "", nowMs = Date.now() }: FeedInput): Recommendation[] {
  const rejected = new Set(feedback.filter((f) => f.action === "not_for_me").map((f) => f.activityId));
  const reacted = new Set(feedback.map((f) => f.activityId));
  const onBoard = new Set(board.map((b) => b.activityId).filter(Boolean) as string[]);
  const byId = new Map(activities.map((a) => [a.id, a]));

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
  // Only specific tags link two things: "indoor" or "idea" would make anything "because you saved" anything.
  const sourceTags = new Set(sources.flatMap((s) => specificTags(s.a.tags)));
  // Tags that show up in the categories someone picked, so we can suggest neighbours early on.
  const interestTags = new Map<string, Category>();
  for (const a of activities) if (prefs.interests.includes(a.category)) for (const t of specificTags(a.tags)) if (!interestTags.has(t)) interestTags.set(t, a.category);

  const scored: Scored[] = activities
    .filter((a) => a.status === "published" && !rejected.has(a.id) && !onBoard.has(a.id))
    .map((a) => {
      const s = scoreActivity(a, prefs, nowMs);
      // Already reacted to: let the feed move on to new things.
      const seen = reacted.has(a.id) ? -1.5 : 0;
      // Shown several times and passed over: ease it back so the feed stays fresh.
      const fatigue = reacted.has(a.id) ? 0 : Math.min(1.5, Math.max(0, (impressions[a.id] ?? 0) - 2) * 0.3);
      return { a, ...s, score: s.score + seen - fatigue + jitter(seed + a.id) * 0.3 };
    })
    .sort((x, y) => y.score - x.score);

  const learnedCat = (a: Activity) => prefs.learned[`cat:${a.category}`] ?? 0;
  const isFamiliar = (a: Activity) => prefs.interests.includes(a.category) || learnedCat(a) > 0.3;
  const isUnexplored = (a: Activity) =>
    !prefs.interests.includes(a.category) && learnedCat(a) <= 0 && !sources.some((s) => s.a.category === a.category);
  const adjacentReason = (a: Activity): string | undefined => {
    const shared = a.tags.find((t) => sourceTags.has(t));
    if (shared) {
      // Prefer a saved thing from the same category, so the reason reads as a real connection.
      const src = sources.find((s) => s.a.tags.includes(shared) && s.a.category === a.category) ?? sources.find((s) => s.a.tags.includes(shared))!;
      return src.why.replace("%s", `"${src.a.title}"`);
    }
    const t = a.tags.find((x) => interestTags.has(x));
    // Plain words only: tags are internal labels (some come from imports), so never show them.
    if (t) return `Because you're into ${CATEGORY_LABELS[interestTags.get(t)!].toLowerCase()}`;
    return undefined;
  };

  const fresh = (s: Scored) => !reacted.has(s.a.id);
  const surprisePool = scored.filter((s) => isUnexplored(s.a) && fresh(s)).sort((x, y) => y.score - y.affinity - (x.score - x.affinity));
  const adjacentPool = scored.filter((s) => !isFamiliar(s.a) && !isUnexplored(s.a) && fresh(s) && adjacentReason(s.a));
  const adjacentEarly = scored.filter((s) => !isFamiliar(s.a) && fresh(s) && adjacentReason(s.a) && !adjacentPool.includes(s));
  const adjacentAll = [...adjacentPool, ...adjacentEarly];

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
      if (!best || (surprised.get(s.a.category) ?? 0) < (surprised.get(best.a.category) ?? 0)) best = s;
    }
    if (best) surprised.set(best.a.category, (surprised.get(best.a.category) ?? 0) + 1);
    return best;
  };
  const next = (pool: Scored[]) => pool.find((s) => !used.has(s.a.id));
  /** Best remaining overall, but avoid three of the same category in a row when there's a close alternative. */
  const nextMain = () => {
    const last = out.slice(-2).map((r) => r.activity.category);
    const repeat = last.length === 2 && last[0] === last[1] ? last[0] : undefined;
    let first: Scored | undefined;
    let looked = 0;
    for (const s of scored) {
      if (used.has(s.a.id)) continue;
      first ??= s;
      if (!repeat || s.a.category !== repeat) return s;
      if (++looked >= 6) break;
    }
    return first;
  };

  while (out.length < scored.length) {
    const pos = out.length + 1;
    const wantSurprise = pos % every === 0;
    const wantAdjacent = !wantSurprise && pos % ADJACENT_EVERY === 0;
    let pick = wantSurprise ? nextSurprise() : wantAdjacent ? next(adjacentAll) : undefined;
    pick ??= nextMain();
    if (!pick) break;
    used.add(pick.a.id);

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
    if (reasons.length === 0) reasons.push("Popular with people getting started");
    out.push({ activity: pick.a, score: pick.score, slot, reasons: reasons.slice(0, 3) });
  }
  return out;
}
