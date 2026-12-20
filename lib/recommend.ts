// Recommendation logic, deliberately simple and explainable (see DECISIONS.md).
// score = interest affinity + learned affinity + practical fit + quality + freshness
// The feed then mixes "familiar", "adjacent" and "surprise" slots so nobody is
// locked into a single personality label.
import type { Activity, BoardItem, Feedback, FeedbackAction, Preferences } from "./types";
import { CATEGORY_LABELS } from "./types";

export type Slot = "familiar" | "adjacent" | "surprise";

export interface Recommendation {
  activity: Activity;
  score: number;
  slot: Slot;
  reasons: string[];
}

/** Every Nth card is an exploration pick. A hypothesis to test, not a fixed decision. */
export const EXPLORATION_EVERY = 4;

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

/** Reflections after trying something are the strongest signal we have. */
export function learnFromReflection(prefs: Preferences, activity: Activity, enjoyment: number, wouldDoAgain: boolean) {
  const delta = (enjoyment - 3) * 0.4 + (wouldDoAgain ? 0.3 : -0.3);
  bump(prefs, `cat:${activity.category}`, delta);
  for (const t of activity.tags) bump(prefs, `tag:${t}`, delta * 0.75);
}

function bump(prefs: Preferences, key: string, delta: number) {
  prefs.learned[key] = clamp((prefs.learned[key] ?? 0) + delta);
}

function words(s: string): string[] {
  return s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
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
  const budgetMax = { free: 0, low: 1, medium: 2, any: 3 }[prefs.budget];
  if (a.costTier > budgetMax) fit -= 1.2 * (a.costTier - budgetMax);
  else if (prefs.budget !== "any") reasons.push(a.costTier === 0 ? "Free" : "Fits your budget");

  const lvl = { low: 0, medium: 1, high: 2 };
  if (prefs.energy !== "any") {
    const d = Math.abs(lvl[a.energy] - lvl[prefs.energy]);
    fit -= d * 0.5;
    if (d === 0) reasons.push(`Matches your ${prefs.energy}-energy preference`);
  }
  if (prefs.social === "solo" && a.social === "social") fit -= 0.75;
  if (prefs.social === "social" && a.social === "solo") fit -= 0.75;
  if (prefs.social !== "either" && (a.social === prefs.social || a.social === "either")) {
    reasons.push(prefs.social === "solo" ? "Works solo" : "A good way to meet people");
  }
  if (prefs.time === "evening" && /full day|weekend/i.test(a.timeText)) fit -= 0.6;

  const ageDays = (nowMs - Date.parse(a.createdAt)) / 864e5;
  const freshness = Math.max(0, 0.3 - ageDays / 100);
  const score = affinity + fit + a.quality * 0.5 + freshness;
  return { score, reasons, affinity };
}

export interface FeedInput {
  activities: Activity[];
  prefs: Preferences;
  feedback: Feedback[]; // this user's feedback only
  board: BoardItem[]; // this user's board only
  seed?: string;
  nowMs?: number;
}

export function buildFeed({ activities, prefs, feedback, board, seed = "", nowMs = Date.now() }: FeedInput): Recommendation[] {
  const rejected = new Set(feedback.filter((f) => f.action === "not_for_me").map((f) => f.activityId));
  const reacted = new Set(feedback.map((f) => f.activityId));
  const onBoard = new Set(board.map((b) => b.activityId).filter(Boolean) as string[]);
  const liked = activities.filter((a) => feedback.some((f) => f.activityId === a.id && f.action !== "not_for_me"));
  const likedTags = new Set(liked.flatMap((a) => a.tags));

  const scored = activities
    .filter((a) => a.status === "published" && !rejected.has(a.id) && !onBoard.has(a.id))
    .map((a) => {
      const s = scoreActivity(a, prefs, nowMs);
      // Already reacted to: let the feed move on to new things.
      const seen = reacted.has(a.id) ? -1.5 : 0;
      return { a, ...s, score: s.score + seen + jitter(seed + a.id) * 0.3 };
    })
    .sort((x, y) => y.score - x.score);

  // Exploration pool: categories the user hasn't signalled, ranked by practical fit/quality.
  const isUnexplored = (a: Activity) => !prefs.interests.includes(a.category) && (prefs.learned[`cat:${a.category}`] ?? 0) <= 0;
  const surprisePool = scored.filter((s) => isUnexplored(s.a) && !reacted.has(s.a.id)).sort((x, y) => y.score - y.affinity - (x.score - x.affinity));

  const out: Recommendation[] = [];
  const used = new Set<string>();
  let main = 0;
  let sp = 0;
  while (out.length < scored.length) {
    const wantSurprise = (out.length + 1) % EXPLORATION_EVERY === 0;
    let pick: (typeof scored)[number] | undefined;
    if (wantSurprise) {
      while (sp < surprisePool.length && used.has(surprisePool[sp].a.id)) sp++;
      pick = surprisePool[sp];
    }
    if (!pick) {
      while (main < scored.length && used.has(scored[main].a.id)) main++;
      pick = scored[main];
    }
    if (!pick) break;
    used.add(pick.a.id);

    let slot: Slot = "familiar";
    const reasons = [...pick.reasons];
    if (wantSurprise && isUnexplored(pick.a)) {
      slot = "surprise";
      reasons.unshift("Something different: you haven't explored this area yet");
    } else if (!prefs.interests.includes(pick.a.category) && pick.a.tags.some((t) => likedTags.has(t))) {
      slot = "adjacent";
      const shared = pick.a.tags.find((t) => likedTags.has(t))!;
      const from = liked.find((l) => l.tags.includes(shared));
      reasons.unshift(from ? `Because you liked "${from.title}"` : `Related to ${shared}`);
    }
    if (reasons.length === 0) reasons.push("Popular with people getting started");
    out.push({ activity: pick.a, score: pick.score, slot, reasons: reasons.slice(0, 3) });
  }
  return out;
}
