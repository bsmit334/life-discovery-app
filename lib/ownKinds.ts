// Recipes and fitness plans people write themselves. Pure code, shared by the server and the browser:
// what one looks like, and how to turn what a form sends into something safe to keep.
import { EXERCISES } from "./programs/exercises";
import { watchUrl } from "./programs/exercises";
import type { WeekView } from "./programs";
import type { Program } from "./programs/types";
import type { Guide } from "./guides/types";
import { unsplash } from "./photos";

export type OwnKind = "recipe" | "program";

/** Per serving. Anything left blank stays null. */
export interface Nutrition { kcal: number | null; protein: number | null; carbs: number | null; fat: number | null }
export interface Recipe {
  about: string; photo: string | null; serves: number | null; time: string; link: string | null;
  ingredients: string[]; method: string[]; tips: string; nutrition: Nutrition;
  basedOn: string;
}
export interface OwnMove { ex: string | null; name: string; sets: string; rest: string; note: string }
export interface OwnSession { id: string; name: string; time: string; moves: OwnMove[] }
/** A day is one of the plan's workouts, or its own words (a run, a swim, a class). */
export interface OwnDay { session: string | null; title: string; detail: string }
export interface OwnProgram {
  about: string; photo: string | null; weeks: number; sessions: OwnSession[];
  /** One list of days repeated every week, or one per week when they differ. */
  pattern: OwnDay[][];
  basedOn: string;
}
export interface OwnData { recipe: Recipe; program: OwnProgram }
export interface OwnGuide<K extends OwnKind = OwnKind> {
  id: string; kind: K; title: string; data: OwnData[K]; shared: boolean; hidden: boolean; mine: boolean;
  by: { username: string; name: string }; updatedAt: string;
}

export const MAX_WEEKS = 52;
export const MAX_DAYS = 7;
export const OWN_PLAN_PREFIX = "own-";
export const ownPlanId = (id: string) => `${OWN_PLAN_PREFIX}${id}`;
export const ownHref = (g: { id: string; kind: OwnKind }) => (g.kind === "recipe" ? `/food/recipes/${g.id}` : `/gym/plans/${g.id}`);
/** The few words under its name on a card: how long, how many. */
export const ownFacts = (d: Recipe | OwnProgram): string[] => ("ingredients" in d
  ? [d.time, d.serves ? `Serves ${d.serves}` : ""]
  : [daysAWeek(d), `${d.weeks} ${d.weeks === 1 ? "week" : "weeks"}`]).filter(Boolean);
export const BLANK_NUTRITION: Nutrition = { kcal: null, protein: null, carbs: null, fat: null };

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
const list = (v: unknown) => (Array.isArray(v) ? v : []);
export const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
/** A pasted list, one thing per line. Bullets are dropped, and "1." on steps. */
export const listRows = (s: string, steps = false) => s.split("\n").map((x) => x.replace(/^\s*[-•*–]\s+/, "").replace(steps ? /^\s*(?:step\s*)?\d{1,2}[.):]\s*/i : /^$/, "").trim()).filter(Boolean);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "");
/** A number from 0 to max, or null when it's blank or makes no sense. */
export function amount(v: unknown, max: number, places = 1): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(",", ".")) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  const k = 10 ** places;
  return Math.round(n * k) / k;
}
const web = (v: unknown) => { const s = line(v, 500); try { const u = new URL(s); return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null; } catch { return null; } };
const lines = (v: unknown, rows: number, max: number) => list(v).map((x) => line(x, max)).filter(Boolean).slice(0, rows);

export function cleanRecipe(input: unknown): Recipe | { error: string } {
  const i = obj(input), n = obj(i.nutrition);
  const ingredients = lines(i.ingredients, 60, 200);
  const method = lines(i.method, 40, 1000);
  if (!ingredients.length) return { error: "Add at least one ingredient." };
  if (!method.length) return { error: "Add at least one step." };
  if (i.link && !web(i.link)) return { error: "That link doesn't look right. It should start with https://" };
  const serves = amount(i.serves, 200, 0);
  return {
    about: text(i.about, 600), photo: line(i.photo, 300) || null, serves: serves || null, time: line(i.time, 60), link: i.link ? web(i.link) : null,
    ingredients, method, tips: text(i.tips, 1000), basedOn: line(i.basedOn, 160),
    nutrition: { kcal: amount(n.kcal, 10000, 0), protein: amount(n.protein, 1000), carbs: amount(n.carbs, 1000), fat: amount(n.fat, 1000) },
  };
}

export function cleanProgram(input: unknown): OwnProgram | { error: string } {
  const i = obj(input);
  const weeks = amount(i.weeks, MAX_WEEKS, 0);
  if (!weeks) return { error: `Pick how many weeks, from 1 to ${MAX_WEEKS}.` };
  const seen = new Set<string>();
  const sessions: OwnSession[] = [];
  for (const raw of list(i.sessions).slice(0, 14)) {
    const s = obj(raw), id = typeof s.id === "string" && /^[a-z0-9]{1,20}$/i.test(s.id) ? s.id : "";
    if (!id || seen.has(id)) continue;
    const name = line(s.name, 80);
    if (!name) return { error: "Give every workout a name." };
    const moves = list(s.moves).map(obj).map((m) => {
      const ex = typeof m.ex === "string" && Object.prototype.hasOwnProperty.call(EXERCISES, m.ex) ? m.ex : null;
      return { ex, name: ex ? EXERCISES[ex].name : line(m.name, 80), sets: line(m.sets, 240), rest: line(m.rest, 30), note: line(m.note, 300) };
    }).filter((m) => m.name).slice(0, 30);
    seen.add(id);
    sessions.push({ id, name, time: line(s.time, 40), moves });
  }
  const pattern = list(i.pattern).slice(0, weeks).map((w) => list(w).map(obj).map((d) => {
    const session = typeof d.session === "string" && seen.has(d.session) ? d.session : null;
    return { session, title: session ? "" : line(d.title, 80), detail: session ? "" : line(d.detail, 300) };
  }).filter((d) => d.session || d.title).slice(0, MAX_DAYS));
  if (!pattern.some((w) => w.length)) return { error: "Add at least one day to your week." };
  if (pattern.length > 1 && pattern.length !== weeks) while (pattern.length < weeks) pattern.push(pattern[pattern.length - 1]);
  return { about: text(i.about, 600), photo: line(i.photo, 300) || null, weeks, sessions, pattern, basedOn: line(i.basedOn, 160) };
}

/** Everything in it that other people would read, for the word check. */
export function wordsIn(title: string, d: Recipe | OwnProgram): string {
  return "ingredients" in d
    ? [title, d.about, d.time, ...d.ingredients, ...d.method, d.tips].join("\n")
    : [title, d.about, ...d.sessions.flatMap((s) => [s.name, s.time, ...s.moves.flatMap((m) => [m.name, m.sets, m.rest, m.note])]), ...d.pattern.flat().flatMap((x) => [x.title, x.detail])].filter(Boolean).join("\n");
}

// ---------- a plan as weeks, for the same page and progress bar the built-in programs use ----------
export function ownWeeks(p: OwnProgram): WeekView[] {
  const byId = new Map(p.sessions.map((s) => [s.id, s]));
  return Array.from({ length: p.weeks }, (_, i) => ({
    n: i + 1, phase: 0, phaseName: "", focus: "",
    days: (p.pattern.length > 1 ? p.pattern[i] ?? [] : p.pattern[0] ?? []).map((d, j) => {
      const s = d.session ? byId.get(d.session) : undefined;
      return { key: `w${i + 1}-${j}`, title: s ? s.name : d.title, detail: (s ? s.time : d.detail) || undefined, ...(s?.moves.length ? { session: s.id } : {}) };
    }),
  }));
}
export const ownKeys = (p: OwnProgram) => ownWeeks(p).flatMap((w) => w.days.map((d) => d.key));
export function ownSessions(p: OwnProgram) {
  return p.sessions.filter((s) => s.moves.length).map((s) => ({
    id: s.id, name: s.name, time: s.time, warmup: [] as string[],
    moves: s.moves.map((m) => {
      const e = m.ex ? EXERCISES[m.ex] : undefined;
      return { skill: e ? `gym-${m.ex}` : undefined, name: m.name, works: e?.works ?? "", how: e?.how ?? "", swap: e?.swap ?? "", watch: watchUrl(m.name), sets: [m.sets], rest: m.rest || undefined, note: m.note || undefined };
    }),
  }));
}
export const daysAWeek = (p: OwnProgram) => {
  const n = p.pattern.map((w) => w.length), lo = Math.min(...n), hi = Math.max(...n);
  return lo === hi ? `${hi} ${hi === 1 ? "day" : "days"} a week` : `${lo} to ${hi} days a week`;
};

// ---------- start from something that's already on Lively ----------
export function recipeFromGuide(g: Guide): { title: string; data: Recipe } {
  const part = (h: string) => g.sections.find((s) => s.heading === h)?.items ?? [];
  const fact = (k: string) => g.facts.find(([x]) => x === k)?.[1] ?? "";
  return { title: g.title, data: { about: g.summary, photo: g.photos[0] ? unsplash(g.photos[0], 1000, 0.7) : null, serves: Number(/\d+/.exec(fact("Serves"))?.[0]) || null, time: fact("Time"), link: null, ingredients: part("Ingredients"), method: part("Method"), tips: part("Make it yours").join("\n"), nutrition: BLANK_NUTRITION, basedOn: `${g.title} on Lively` } };
}
export function planFromProgram(p: Program): { title: string; data: OwnProgram } {
  // The built-in programs change their sets by phase. A copy spells that out in one line.
  const spans = p.phases.map((_, i) => { const w = p.weeks.map((x, k) => (x.phase === i ? k + 1 : 0)).filter(Boolean); return w.length > 1 ? `weeks ${w[0]} to ${w[w.length - 1]}` : `week ${w[0]}`; });
  const sets = (s: string | string[]) => typeof s === "string" || new Set(s).size === 1 ? [s].flat()[0] : s.map((x, i) => `${x} (${spans[i]})`).join(", ");
  return {
    title: p.title,
    data: {
      about: p.summary, photo: unsplash(p.photo, 1000, 0.7), weeks: p.weeks.length, basedOn: `${p.title} on Lively`,
      sessions: p.sessions.map((s) => ({ id: s.id.replace(/[^a-z0-9]/gi, "").slice(0, 20), name: s.name, time: s.time, moves: s.moves.map((m) => ({ ex: m.ex, name: EXERCISES[m.ex].name, sets: sets(m.sets), rest: m.rest ?? "", note: m.note ?? "" })) })),
      pattern: p.weeks.map((w) => w.days.map((d) => (typeof d === "string" ? { session: d.replace(/[^a-z0-9]/gi, "").slice(0, 20), title: "", detail: "" } : { session: null, title: d.title, detail: d.detail ?? "" }))),
    },
  };
}
