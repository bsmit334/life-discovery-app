// Workout plans on a Life Board: what one is made of, which workout comes next, what you did last time, and your
// bests. Pure code, shared by the server and the browser. What you did is kept by lib/workoutStore.ts.
import { addDays } from "./dates";
import { mondayOf } from "./journalKinds";
import { cleanLook, count, isDay, line, list, newId, obj, okId, oneOf, rows, text, type Look } from "./bookKinds";

/** What gets written down for a move. */
export const TRACKS = { weight: "Weight and reps", reps: "Reps only", time: "Time", distance: "Distance" } as const;
export type Track = keyof typeof TRACKS;
export const SET_TYPES = { normal: "Set", warm: "Warm-up", drop: "Drop set", max: "As many as you can" } as const;
export type SetType = keyof typeof SET_TYPES;
/** One set to do. Reps can be a range. Anything left blank is up to you on the day. */
export interface PlanSet { type: SetType; reps: string; weight: number | null; secs: number | null; dist: number | null }
export interface Move {
  id: string;
  /** The move in Lively's exercise guide, when it's one of those. */
  ex: string | null;
  name: string; track: Track; sets: PlanSet[];
  /** Seconds of rest after each set. null: no timer. */
  rest: number | null;
  note: string;
  /** Done back to back with the move under it. */
  link: boolean;
  /** Once every set reaches the top of its reps, how much weight to add. null: never suggest it. */
  step: number | null;
}
export interface Workout { id: string; name: string; note: string; color: string | null; moves: Move[] }
export interface WorkoutPlan {
  title: string; about: string; look: Look;
  /** On set days, or one after the other whenever you train. */
  by: "days" | "order";
  /** Monday to Sunday: which workouts are on each day. */
  days: string[][];
  workouts: Workout[];
  /** How long it runs. null: for as long as you like. */
  weeks: number | null;
  start: string | null;
  /** Every how many weeks to take it easy. null: never. */
  easy: number | null;
  unit: "lb" | "kg"; far: "km" | "mi";
}
export interface DoneSet { type: SetType; reps: number | null; weight: number | null; secs: number | null; dist: number | null }
export interface DoneMove { ex: string | null; name: string; track: Track; sets: DoneSet[]; note: string }
export interface WorkoutLog {
  id: string;
  /** The plan it was from. null once that plan is deleted. */
  planId: string | null;
  workoutId: string; day: string; name: string;
  /** How long it took, in minutes. */
  mins: number | null;
  /** 1 easy to 5 all out. */
  effort: number | null;
  note: string; unit: "lb" | "kg"; far: "km" | "mi"; moves: DoneMove[];
}

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const WORKOUT_COLOURS = ["#c5dc58", "#f0b978", "#e58f7b", "#8ab6e8", "#c9a4e4", "#7cc48f", "#f4d978"];
export const EFFORTS = ["", "Easy", "Comfortable", "Solid", "Hard", "All out"];
export const MAX_WORKOUTS = 20, MAX_MOVES = 40, MAX_SETS = 20;

const cleanColour = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
const cleanEx = (v: unknown) => (typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v) ? v : null);
export const newSet = (p: Partial<PlanSet> = {}): PlanSet => ({ type: "normal", reps: "", weight: null, secs: null, dist: null, ...p });
export function cleanWorkoutPlan(input: unknown): WorkoutPlan {
  const i = obj(input);
  const workouts = rows(i.workouts, MAX_WORKOUTS, (w, id): Workout => ({
    id, name: line(w.name, 60) || "Workout", note: text(w.note, 1000), color: cleanColour(w.color),
    moves: rows(w.moves, MAX_MOVES, (m, mid): Move | null => {
      const name = line(m.name, 80);
      return name ? {
        id: mid, ex: cleanEx(m.ex), name, track: oneOf(TRACKS, m.track, "weight"), rest: count(m.rest, 1800, 0) || null, note: text(m.note, 400), link: m.link === true, step: count(m.step, 100) || null,
        sets: list(m.sets).slice(0, MAX_SETS).map(obj).map((s) => ({ type: oneOf(SET_TYPES, s.type, "normal"), reps: line(s.reps, 14), weight: count(s.weight, 5000), secs: count(s.secs, 86400, 0) || null, dist: count(s.dist, 1000) || null })),
      } : null;
    }),
  }));
  const ids = new Set(workouts.map((w) => w.id));
  return {
    title: line(i.title, 60) || "Workout plan", about: text(i.about, 1000), look: cleanLook(i.look), by: i.by === "order" ? "order" : "days",
    days: Array.from({ length: 7 }, (_, d) => list(list(i.days)[d]).filter((x): x is string => typeof x === "string" && ids.has(x)).slice(0, 4)),
    workouts, weeks: count(i.weeks, 104, 0) || null, start: isDay(i.start) ? i.start : null, easy: (() => { const n = count(i.easy, 26, 0); return n && n > 1 ? n : null; })(),
    unit: i.unit === "kg" ? "kg" : "lb", far: i.far === "mi" ? "mi" : "km",
  };
}
export function cleanWorkoutLog(input: unknown): Omit<WorkoutLog, "id" | "planId" | "day"> {
  const i = obj(input), effort = count(i.effort, 5, 0);
  return {
    workoutId: okId(i.workoutId) ? i.workoutId : "", name: line(i.name, 60) || "Workout", mins: count(i.mins, 1440, 0) || null, effort: effort || null, note: text(i.note, 2000),
    unit: i.unit === "kg" ? "kg" : "lb", far: i.far === "mi" ? "mi" : "km",
    moves: list(i.moves).slice(0, MAX_MOVES + 20).map(obj).flatMap((m): DoneMove[] => {
      const name = line(m.name, 80), sets = list(m.sets).slice(0, MAX_SETS * 2).map(obj).map((s): DoneSet => ({ type: oneOf(SET_TYPES, s.type, "normal"), reps: count(s.reps, 10000, 0), weight: count(s.weight, 5000), secs: count(s.secs, 86400, 0), dist: count(s.dist, 1000) }));
      return name && (sets.length || line(m.note, 400)) ? [{ ex: cleanEx(m.ex), name, track: oneOf(TRACKS, m.track, "weight"), sets, note: line(m.note, 400) }] : [];
    }),
  };
}

// ---------- typing and saying times ----------
/** "1:30", "90", "90s", "2 min" as seconds. A bare number is seconds. */
export function readSecs(v: string): number | null {
  const s = v.trim().toLowerCase();
  const clock = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(s);
  if (clock) return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  const n = /^(\d+(?:[.,]\d+)?)\s*(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?)?$/.exec(s);
  if (!n) return null;
  const k = !n[2] || n[2].startsWith("s") ? 1 : n[2].startsWith("m") ? 60 : 3600;
  return Math.min(86400, Math.round(Number(n[1].replace(",", ".")) * k)) || null;
}
export const saySecs = (n: number) => { const s = Math.max(0, Math.round(n)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${p}` : `${m}:${p}`; };
/** The lowest and highest reps in "8-12" or "10 each side". */
export function repRange(s: string): [number, number] | null {
  const m = /(\d{1,4})(?:\s*(?:-|–|to)\s*(\d{1,4}))?/.exec(s);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[2] ?? m[1]);
  return [Math.min(a, b), Math.max(a, b)];
}
type Units = Pick<WorkoutPlan, "unit" | "far">;
export function saySet(s: PlanSet | DoneSet, t: Track, u: Units): string {
  const reps = s.reps === null || s.reps === "" ? "" : String(s.reps), w = s.weight ? `${s.weight} ${u.unit}` : "";
  if (t === "time") return s.secs ? `${saySecs(s.secs)}${w ? ` with ${w}` : ""}` : "";
  if (t === "distance") return [s.dist ? `${s.dist} ${u.far}` : "", s.secs ? saySecs(s.secs) : ""].filter(Boolean).join(" in ");
  if (t === "reps") return reps ? `${reps} reps` : "";
  return w && reps ? `${w} x ${reps}` : w || (reps ? `${reps} reps` : "");
}
/** "3 x 8-12" when every set is alike, or how many there are. */
export function saySets(m: Move, u: Units): string {
  const work = m.sets.filter((s) => s.type !== "warm");
  if (!work.length) return m.sets.length ? `${m.sets.length} warm-up` : "";
  const each = work.map((s) => (m.track === "weight" ? `${s.reps}${s.weight ? `${s.reps ? " at " : ""}${s.weight} ${u.unit}` : ""}` : m.track === "reps" ? s.reps : saySet(s, m.track, u)));
  return each.every((e) => e === each[0]) ? `${work.length} ${each[0] ? `x ${each[0]}` : work.length === 1 ? "set" : "sets"}` : `${work.length} sets`;
}
/** Moves done back to back share a letter: A1, A2. "" for a move on its own. */
export function pairLabels(moves: Pick<Move, "id" | "link">[]): Record<string, string> {
  const out: Record<string, string> = {};
  let letter = 0, n = 0;
  moves.forEach((m, k) => {
    const joined = k > 0 && moves[k - 1].link, on = m.link && k < moves.length - 1;
    if (!joined && !on) { out[m.id] = ""; return; }
    if (!joined) { letter += 1; n = 0; }
    n += 1;
    out[m.id] = `${String.fromCharCode(64 + ((letter - 1) % 26) + 1)}${n}`;
  });
  return out;
}
/** A rough length: about 40 seconds a set, plus the rests. */
export const roughMins = (w: Workout) => {
  const s = w.moves.reduce((a, m) => a + m.sets.reduce((b, x) => b + (x.secs ?? 40) + (m.link ? 15 : m.rest ?? 30), 0), 0);
  return s ? Math.max(5, Math.round(s / 300) * 5) : 0;
};

// ---------- which one's next ----------
export const weekday = (day: string) => (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
/** Which week of the plan a day is in, counted from the Monday it started. null before it starts or without a start. */
export function weekOf(p: WorkoutPlan, day: string): number | null {
  if (!p.start || day < mondayOf(p.start)) return null;
  return Math.floor((Date.parse(mondayOf(day)) - Date.parse(mondayOf(p.start))) / (7 * 864e5)) + 1;
}
export const isEasy = (p: WorkoutPlan, day: string) => { const w = weekOf(p, day); return !!p.easy && !!w && w % p.easy === 0; };
export interface Slot { day: string; workoutId: string; done: boolean }
/** This week, day by day. A workout counts whichever day you got to it, so a missed Tuesday can be done on Thursday. */
export function weekSlots(p: WorkoutPlan, logs: WorkoutLog[], day: string): Slot[] {
  const mon = mondayOf(day), sun = addDays(mon, 6), left: Record<string, number> = {};
  for (const l of logs) if (l.day >= mon && l.day <= sun) left[l.workoutId] = (left[l.workoutId] ?? 0) + 1;
  const slots = p.days.flatMap((ids, d) => ids.map((workoutId): Slot => ({ day: addDays(mon, d), workoutId, done: false })));
  for (const s of slots) if (left[s.workoutId]) { left[s.workoutId] -= 1; s.done = true; }
  return slots;
}
export interface Next { workout: Workout; when: "today" | "missed" | "later" | "next"; day: string | null }
export function nextUp(p: WorkoutPlan, logs: WorkoutLog[], today: string): Next | null {
  const by = new Map(p.workouts.map((w) => [w.id, w]));
  if (!p.workouts.length) return null;
  if (p.by === "order") {
    // logs come newest first.
    const last = logs.find((l) => by.has(l.workoutId)), at = last ? p.workouts.findIndex((w) => w.id === last.workoutId) : -1;
    return { workout: p.workouts[(at + 1) % p.workouts.length], when: "next", day: null };
  }
  const slots = weekSlots(p, logs, today).filter((s) => !s.done);
  const now = slots.find((s) => s.day === today), late = slots.find((s) => s.day < today), soon = slots.find((s) => s.day > today);
  const trained = logs.some((l) => l.day === today);
  const pick = now ?? (trained ? undefined : late) ?? soon ?? late;
  if (pick) return { workout: by.get(pick.workoutId)!, when: pick.day === today ? "today" : pick.day < today ? "missed" : "later", day: pick.day };
  const first = p.days.findIndex((d) => d.length);
  return first < 0 ? null : { workout: by.get(p.days[first][0])!, when: "later", day: addDays(mondayOf(today), 7 + first) };
}

// ---------- last time, and bests ----------
/** The same move in any plan. */
export const moveKey = (m: { ex: string | null; name: string }) => m.ex ?? m.name.trim().toLowerCase();
export const isWork = (s: DoneSet) => s.type !== "warm" && !!(s.reps || s.secs || s.dist);
const KG = 0.45359237, KM = 1.609344;
export const inUnit = (w: number, from: "lb" | "kg", to: "lb" | "kg") => (from === to ? w : Math.round((from === "lb" ? w * KG : w / KG) * 2) / 2);
const inFar = (d: number, from: "km" | "mi", to: "km" | "mi") => (from === to ? d : Math.round((from === "mi" ? d * KM : d / KM) * 100) / 100);
const turned = (s: DoneSet, l: Units, u: Units): DoneSet => ({ ...s, weight: s.weight === null ? null : inUnit(s.weight, l.unit, u.unit), dist: s.dist === null ? null : inFar(s.dist, l.far, u.far) });
/** What you did the last time you did a move, in this plan's units. */
export function lastTime(logs: WorkoutLog[], m: { ex: string | null; name: string }, u: Units): { day: string; sets: DoneSet[]; note: string } | null {
  for (const l of logs) {
    const d = l.moves.find((x) => moveKey(x) === moveKey(m) && x.sets.some(isWork));
    if (d) return { day: l.day, note: d.note, sets: d.sets.map((s) => turned(s, l, u)) };
  }
  return null;
}
/** What to put on the bar: last time's weight, and a step up once every set got to the top of its reps. */
export function nextWeight(m: Move, last: { sets: DoneSet[] } | null): { weight: number; up: boolean } | null {
  const done = last?.sets.filter((s) => s.type === "normal" && s.weight && s.reps) ?? [];
  if (!done.length) return null;
  const weight = Math.max(...done.map((s) => s.weight!)), work = m.sets.filter((s) => s.type === "normal");
  const tops = work.map((s) => repRange(s.reps)?.[1]);
  const ready = !!m.step && work.length > 0 && tops.every((t) => !!t) && done.length >= work.length && done.every((s, i) => s.weight === weight && s.reps! >= (tops[i] ?? tops[tops.length - 1])!);
  return { weight: ready ? weight + m.step! : weight, up: ready };
}
/** The number a move is judged by: heaviest, most reps, longest or farthest. */
export const scoreOf = (s: DoneSet, t: Track) => (!isWork(s) ? 0 : t === "weight" ? s.weight || 0 : t === "reps" ? s.reps ?? 0 : t === "time" ? s.secs ?? 0 : s.dist ?? 0);
export interface MoveStory { key: string; name: string; track: Track; points: { day: string; score: number; set: DoneSet }[]; best: { day: string; score: number; set: DoneSet } }
/** Every move you've done, with its best set each day, most often done first. */
export function stories(logs: WorkoutLog[], u: Units): MoveStory[] {
  const out = new Map<string, MoveStory>();
  for (const l of [...logs].reverse()) for (const m of l.moves) {
    let top: { day: string; score: number; set: DoneSet } | null = null;
    for (const s of m.sets.map((x) => turned(x, l, u))) { const score = scoreOf(s, m.track); if (score > 0 && (!top || score > top.score || (score === top.score && (s.reps ?? 0) > (top.set.reps ?? 0)))) top = { day: l.day, score, set: s }; }
    if (!top) continue;
    const key = `${moveKey(m)} ${m.track}`, cur = out.get(key);
    if (!cur) { out.set(key, { key, name: m.name, track: m.track, points: [top], best: top }); continue; }
    cur.points.push(top);
    if (top.score > cur.best.score || (top.score === cur.best.score && (top.set.reps ?? 0) > (cur.best.set.reps ?? 0))) cur.best = top;
  }
  return [...out.values()].sort((a, b) => b.points.length - a.points.length || a.name.localeCompare(b.name));
}
/** Moves in this workout that beat everything before it. The first time you do a move isn't a best yet. */
export function newBests(log: WorkoutLog, before: WorkoutLog[]): { name: string; set: DoneSet; track: Track }[] {
  const was = new Map(stories(before, log).map((s) => [s.key, s.best]));
  return stories([log], log).flatMap((s) => { const b = was.get(s.key); return b && (s.best.score > b.score || (s.track === "weight" && s.best.score === b.score && (s.best.set.reps ?? 0) > (b.set.reps ?? 0))) ? [{ name: s.name, set: s.best.set, track: s.track }] : []; });
}
/** Plates for each side of the bar, heaviest first. null when it can't be made. */
export function plates(weight: number, unit: "lb" | "kg"): number[] | null {
  const bar = unit === "lb" ? 45 : 20, of = unit === "lb" ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25];
  let left = (weight - bar) / 2;
  if (left < 0) return null;
  const out: number[] = [];
  for (const p of of) while (left >= p - 1e-6) { out.push(p); left -= p; }
  return left > 1e-6 ? null : out;
}
export const usesBar = (m: { ex: string | null }) => ["back-squat", "front-squat", "deadlift", "bench", "ohp", "push-press", "row-bb", "hip-thrust", "rdl"].includes(m.ex ?? "");

// ---------- pasted from notes ----------
const SETS = /(\d{1,2})\s*(?:sets?\s*(?:of|x)?|[x×*])\s*(\d{1,4}(?:\s*(?:-|–|to)\s*\d{1,4})?)?\s*(seconds?|secs?|s|minutes?|mins?|min|km|mi|miles?)?\b\s*(?:reps?)?/i;
/** Workouts typed or pasted as plain lines: a line with "3x8" on it is a move, any other line starts a workout. */
export function readPlan(pasted: string, know: (name: string) => { ex: string | null; name: string; track: Track }): Workout[] {
  const out: Workout[] = [];
  const open = () => out[out.length - 1] ?? (out.push({ id: newId("w"), name: "Workout", note: "", color: null, moves: [] }), out[0]);
  for (const raw of pasted.split(/\r?\n/)) {
    const bullet = /^\s*(?:[-•*–]|\d{1,2}[.)])\s+/.test(raw);
    const s = raw.replace(/^\s*(?:[-•*–]|\d{1,2}[.)])\s+/, "").replace(/[*_#]+/g, "").trim();
    if (!s) continue;
    const m = SETS.exec(s);
    if (m || bullet) {
      const rest = m ? (s.slice(0, m.index) + " " + s.slice(m.index + m[0].length)) : s;
      const at = /@?\s*(?:at\s+)?(\d+(?:\.\d+)?)\s*(lbs?|kg|kgs)\b/i.exec(rest);
      const named = (at ? rest.replace(at[0], " ") : rest).replace(/[\s:,@(–-]+$/g, "").replace(/^[\s:,)–-]+/g, "").replace(/\s{2,}/g, " ").trim();
      if (!named) continue;
      const k = know(named.slice(0, 80)), unit = m?.[3]?.toLowerCase() ?? "";
      const track: Track = /^s|^min/.test(unit) ? "time" : /^km|^mi/.test(unit) ? "distance" : at ? "weight" : k.track;
      const n = m?.[2] ? Number(/\d+/.exec(m[2])![0]) : null;
      const set = newSet({ reps: track === "weight" || track === "reps" ? (m?.[2] ?? "").replace(/\s+/g, "").replace(/–|to/, "-") : "", weight: at ? Number(at[1]) : null, secs: track === "time" && n ? n * (/^min/.test(unit) ? 60 : 1) : null, dist: track === "distance" ? n : null });
      open().moves.push({ id: newId("m"), ex: k.ex, name: k.name, track, sets: Array.from({ length: Math.min(MAX_SETS, Math.max(1, m ? Number(m[1]) : 3)) }, () => ({ ...set })), rest: track === "weight" ? 90 : 60, note: "", link: false, step: null });
    } else if (out.length < MAX_WORKOUTS) out.push({ id: newId("w"), name: s.replace(/:$/, "").slice(0, 60), note: "", color: null, moves: [] });
  }
  return out.filter((w) => w.moves.length || out.length > 1);
}
/** Spreads so many workouts over a week with rest between them where there's room. */
export const SPREAD: number[][] = [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
export function spread(ids: string[]): string[][] {
  const at = SPREAD[Math.min(7, ids.length)], days: string[][] = Array.from({ length: 7 }, () => []);
  ids.slice(0, 7).forEach((id, k) => days[at[k]].push(id));
  return days;
}
/** A copy with ids of its own. */
export const copyWorkout = (w: Workout, name = `${w.name} copy`): Workout => ({ ...w, id: newId("w"), name: name.slice(0, 60), moves: w.moves.map((m) => ({ ...m, id: newId("m"), sets: m.sets.map((s) => ({ ...s })) })) });
