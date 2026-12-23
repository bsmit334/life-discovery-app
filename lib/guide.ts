// The Lively Guide: "Discover yourself" picks and a simple plan, built only from Lively's own data.
// Every card is a real activity or dated event from the database, and every price, date and time
// shown comes from that record (never invented). This free version ranks with the existing
// recommender; an AI model can later be added on top to talk it through, using these same
// functions as its only source of facts.
import { db } from "./db";
import { allPublished, DISTRESS, getPreferences } from "./services";
import { CITIES, DEFAULT_CITY, type CityId } from "./cities";
import { listEvents, todayInLondon, type CityEventView } from "./cityEvents";
import { hasRealPhoto, scoreActivity } from "./recommend";
import { isFree } from "./price";
import { km } from "./geo";
import { budgetRange, cleanBudget, meets, moneyIn, topLevel } from "./ownRange";
import { CATEGORIES, CATEGORY_LABELS, type Activity, type Budget, type Category, type Energy, type Social } from "./types";
import { addDays, weekendRange } from "@/components/events/format";

export type GuideWhen = "tonight" | "weekend" | "week" | "dates" | "any";

export interface GuideAnswers {
  /** "What would you like more of?" */
  interests: Category[];
  /** Free text: "What made you feel most alive lately?" or what they're curious about. */
  curious: string;
  budget: Budget;
  energy: Energy | "any";
  social: Social;
  when: GuideWhen;
  /** Their own days, when `when` is "dates". */
  from?: string;
  to?: string;
}

export interface GuidePick {
  kind: "activity";
  id: string;
  title: string;
  why: string[];
  costText: string;
  timeText: string;
  photo?: string;
  address?: string;
  fresh: boolean; // a category they didn't pick: "something new"
}

export interface GuideEvent {
  kind: "event";
  id: string;
  title: string;
  startsOn: string;
  endsOn?: string;
  timeText: string;
  venue: string;
  priceText: string;
  url?: string;
  why: string;
}

export interface GuidePlanStep {
  label: string; // "Start", "Then", "After"
  item: GuidePick | GuideEvent;
  note?: string; // e.g. "0.6 km from the venue" (computed, not invented)
}

export interface GuideResult {
  picks: GuidePick[];
  events: GuideEvent[];
  plan: { date?: string; title: string; steps: GuidePlanStep[] } | null;
  window: { from: string; to: string } | null;
  /** Their words suggested distress: show support resources (not a diagnosis). */
  support: boolean;
}

const ENERGIES = ["low", "medium", "high", "any"] as const;
const SOCIALS: Social[] = ["solo", "social", "either"];
const WHENS: GuideWhen[] = ["tonight", "weekend", "week", "dates", "any"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (v: unknown) => (typeof v === "string" && DAY.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);

/** Clean whatever the browser sent into a valid set of answers. */
export function parseAnswers(raw: Record<string, unknown>): GuideAnswers {
  const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok as readonly string[]).includes(String(v)) ? (v as T) : d;
  const interests = Array.isArray(raw.interests) ? raw.interests.filter((c): c is Category => (CATEGORIES as readonly string[]).includes(String(c))).slice(0, 9) : [];
  const days = [day(raw.from), day(raw.to)].filter((d): d is string => !!d).sort();
  const when = pick(raw.when, WHENS, "any");
  return {
    interests,
    curious: String(raw.curious ?? "").slice(0, 300),
    budget: cleanBudget(raw.budget) ?? "any",
    energy: pick(raw.energy, ENERGIES, "any"),
    social: pick(raw.social, SOCIALS, "either"),
    when: when === "dates" && !days.length ? "any" : when,
    ...(when === "dates" && days.length ? { from: days[0], to: days.at(-1)! } : {}),
  };
}

export function windowFor(when: GuideWhen, today = todayInLondon(), own?: { from?: string; to?: string }): { from: string; to: string } | null {
  if (when === "dates" && own?.from && own.to && own.to >= today) return { from: own.from < today ? today : own.from, to: own.to };
  if (when === "tonight") return { from: today, to: today };
  if (when === "weekend") { const [from, to] = weekendRange(today); return { from, to }; }
  if (when === "week") return { from: today, to: addDays(today, 6) };
  return null;
}

const toPick = (a: Activity, why: string[], fresh: boolean): GuidePick => ({
  kind: "activity", id: a.id, title: a.title, why, costText: a.costText, timeText: a.timeText,
  photo: a.media.site?.image ?? a.media.url, address: a.address, fresh,
});

/** An event that names its price has to fit. One that doesn't stays in, unless they want free things only. */
export function affords(budget: Budget, priceText: string): boolean {
  if (budget === "any") return true;
  const price = moneyIn(priceText);
  return price ? meets(price, budgetRange(budget)) : budgetRange(budget).max !== 0;
}

const FILLER = new Set("the and for you your with from that this some something anything things stuff more lots very really just like love want try new good fun being doing making going getting learning into out about when was were are not all any".split(" "));
const stem = (w: string) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
const stems = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(stem);

/**
 * How well a listing fits what someone typed: 2 for everything they said, 1 for the main word, 0 for neither.
 * "Live music" is about music. A bait shop called Live Bait shares a word with it and nothing else.
 */
export function fits(curious: string, text: string): { level: 0 | 1 | 2; said: string } {
  const have = new Set(stems(text));
  let best: { level: 0 | 1 | 2; said: string } = { level: 0, said: "" };
  for (const part of curious.split(/[,.;!?\n/&]+|\b(?:and|or)\b/i)) {
    const words = part.toLowerCase().split(/[^a-z0-9]+/).map((w) => [w, stem(w)] as const).filter(([w]) => w.length > 2 && !FILLER.has(w));
    if (!words.length) continue;
    const hit = words.filter(([, w]) => have.has(w));
    const all = hit.length === words.length;
    // The last word is the main one in a short phrase. In a whole sentence any two words will do.
    const some = words.length > 3 ? hit.length > 1 : have.has(words.at(-1)![1]);
    const level = all ? 2 : some ? 1 : 0;
    if (level > best.level) best = { level, said: (all ? words : hit).map(([w]) => w).slice(0, 3).join(" ") };
  }
  return best;
}
const about = (a: Activity) => `${a.title} ${a.tags.join(" ")}`;

/** What the Guide may suggest to this person, and everything they've told us, today's answers first. */
async function forViewer(viewerId: string, answers: GuideAnswers, city: CityId) {
  const d = await db();
  const [all, saved, board, rejected] = await Promise.all([
    allPublished(city),
    getPreferences(viewerId),
    d.query("select activity_id from board_items where user_id = $1 and activity_id is not null", [viewerId]).then((r) => new Set(r.map((x) => String(x.activity_id)))),
    d.query("select activity_id from feedback where user_id = $1 and action = 'not_for_me'", [viewerId]).then((r) => new Set(r.map((x) => String(x.activity_id)))),
  ]);
  const prefs = {
    ...saved,
    interests: answers.interests.length ? answers.interests : saved.interests,
    curiousAbout: "", // matched by fits(), which reads whole phrases
    budget: answers.budget,
    energy: answers.energy,
    social: answers.social,
    time: answers.when === "tonight" ? ("evening" as const) : answers.when === "weekend" ? ("weekend" as const) : ("flexible" as const),
  };
  const curious = answers.curious.trim() || saved.curiousAbout;
  const ranked = all
    .filter((a) => !board.has(a.id) && !rejected.has(a.id) && a.placeKind !== "eatery")
    .map((a) => {
      const s = scoreActivity(a, prefs);
      const f = fits(curious, about(a));
      return { a, score: s.score + f.level * 1.5, reasons: f.level ? [`You said "${f.said}"`, ...s.reasons] : s.reasons };
    })
    .sort((x, y) => y.score - x.score);
  return { all, prefs, rejected, ranked };
}

/**
 * "Surprise me": one thing, different every time, from anywhere in Lively. It keeps to the practical
 * answers (budget, company, energy) and leans away from what they picked, or it wouldn't be a surprise.
 */
export async function surprise(viewerId: string, answers: GuideAnswers, seen: string[] = [], city: CityId = DEFAULT_CITY, random = Math.random): Promise<GuidePick | null> {
  const { prefs, ranked } = await forViewer(viewerId, answers, city);
  const last = new Set(seen);
  const any = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const { max } = budgetRange(answers.budget);
  const priceOk = (a: Activity) => (max === 0 ? isFree(a) : affords(answers.budget, isFree(a) ? "Free" : a.costText) && a.costTier <= topLevel(answers.budget));
  const can = ranked.filter(({ a }) => priceOk(a)
    && !(answers.social !== "either" && a.social !== "either" && a.social !== answers.social)
    && !(answers.energy === "low" && a.energy === "high") && !(answers.energy === "high" && a.energy === "low"));
  // Seen them all: start again, but never the same one twice in a row.
  const left = can.filter(({ a }) => !last.has(a.id));
  const pool = left.length ? left : can.filter(({ a }) => a.id !== seen.at(-1));
  const pictured = pool.filter(({ a }) => hasRealPhoto(a.media));
  const from = pictured.length ? pictured : pool;
  if (!from.length) return null;
  const areas = [...new Set(from.map(({ a }) => a.category))];
  const unpicked = areas.filter((c) => !prefs.interests.includes(c));
  // Mostly somewhere they didn't pick. The area is drawn first, so the biggest one doesn't win every time.
  const area = any(unpicked.length && random() < 0.75 ? unpicked : areas);
  const { a } = any(from.filter((r) => r.a.category === area).slice(0, 40));
  const fresh = !prefs.interests.includes(a.category);
  return toPick(a, [fresh && prefs.interests.length ? `Something new: ${CATEGORY_LABELS[a.category].toLowerCase()}` : CATEGORY_LABELS[a.category]], fresh && prefs.interests.length > 0);
}

/** The core of the Guide: three real picks, a few dated events, and (when a day is chosen) a plan. */
export async function guide(viewerId: string, answers: GuideAnswers, city: CityId = DEFAULT_CITY): Promise<GuideResult> {
  const { all, prefs, rejected, ranked } = await forViewer(viewerId, answers, city);

  // Two best fits from different categories, plus one from somewhere they didn't pick.
  const picks: GuidePick[] = [];
  const usedCats = new Set<Category>();
  for (const r of ranked) {
    if (picks.length >= 2) break;
    if (usedCats.has(r.a.category)) continue;
    usedCats.add(r.a.category);
    picks.push(toPick(r.a, r.reasons.slice(0, 2), false));
  }
  const chosen = new Set(prefs.interests);
  const fresh = ranked.find((r) => !chosen.has(r.a.category) && !usedCats.has(r.a.category) && r.score > 0);
  if (fresh) picks.push(toPick(fresh.a, [`Something new: ${CATEGORY_LABELS[fresh.a.category].toLowerCase()}`, ...fresh.reasons.slice(0, 1)], true));

  // Dated events in the chosen window, matched to their interests and words.
  const win = windowFor(answers.when, undefined, answers);
  const evs = (await listEvents(viewerId, { city, from: win?.from, to: win?.to ?? addDays(todayInLondon(), 30), limit: 300 }).catch(() => [] as CityEventView[]))
    .filter((e) => e.kind !== "promotion" && affords(answers.budget, e.priceText))
    .map((e) => {
      const hit = fits(answers.curious, `${e.title} ${e.summary} ${e.tags.join(" ")}`);
      const s = (prefs.interests.includes(e.category) ? 2 : 0) + hit.level * 1.5 + (e.going > 0 ? 0.3 : 0);
      const why = hit.level ? `You said "${hit.said}"` : prefs.interests.includes(e.category) ? `${CATEGORY_LABELS[e.category]}, which you picked` : `On in ${CITIES[city].name}`;
      return { e, s, why };
    })
    .sort((x, y) => y.s - x.s || x.e.startsOn.localeCompare(y.e.startsOn));
  const events: GuideEvent[] = evs.slice(0, 4).map(({ e, why }) => ({
    kind: "event", id: e.id, title: e.title, startsOn: e.startsOn, endsOn: e.endsOn, timeText: e.timeText,
    venue: e.venue, priceText: e.priceText, url: e.url, why,
  }));

  // A simple plan for the chosen day: an event if there is one, a pick, and somewhere to eat nearby.
  let plan: GuideResult["plan"] = null;
  if (win) {
    const steps: GuidePlanStep[] = [];
    const ev = evs[0]?.e;
    if (ev) steps.push({ label: "The main thing", item: events[0] });
    else if (picks[0]) steps.push({ label: "The main thing", item: picks[0] });
    const anchor = ev?.lat != null ? { lat: ev.lat, lng: ev.lng! } : null;
    if (anchor) {
      const near = all
        .filter((a) => a.placeKind === "eatery" && a.lat != null && !rejected.has(a.id))
        .map((a) => ({ a, dist: km(anchor, { lat: a.lat!, lng: a.lng! }) }))
        .filter((x) => x.dist <= 1.5)
        .sort((x, y) => x.dist - y.dist)[0];
      if (near) steps.push({ label: "Eat nearby", item: toPick(near.a, ["Close to the venue"], false), note: `${near.dist < 1 ? `${Math.round(near.dist * 1000 / 50) * 50} m` : `${near.dist.toFixed(1)} km`} from ${ev!.venue}` });
    }
    const extra = picks.find((p) => !steps.some((s) => s.item.id === p.id));
    if (extra && steps.length < 3) steps.push({ label: "If you have time", item: extra });
    const date = ev ? (ev.startsOn < win.from ? win.from : ev.startsOn) : win.from;
    if (steps.length) plan = { date, title: answers.when === "tonight" ? "Tonight" : answers.when === "weekend" ? "This weekend" : answers.when === "dates" ? "Your dates" : "This week", steps };
  }

  return { picks, events, plan, window: win, support: DISTRESS.test(answers.curious) };
}
