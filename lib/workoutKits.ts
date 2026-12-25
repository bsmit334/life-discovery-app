// Ready-made workout plans to start from, and turning Lively's programs and your own fitness plans into one.
// Kept apart from lib/workoutKinds.ts so the board doesn't load the whole exercise guide.
import { EXERCISES } from "./programs/exercises";
import { PROGRAMS } from "./programs";
import type { Muscle, Program } from "./programs/types";
import { planFromProgram, type OwnProgram } from "./ownKinds";
import { newId } from "./bookKinds";
import { WORKOUT_COLOURS, cleanWorkoutPlan, newSet, readSecs, spread, type Move, type Track, type Workout, type WorkoutPlan } from "./workoutKinds";

const TIMED = /plank|hold|wall sit|hang\b|stretch|breath|balance|carry|iso|squat hold|cat-cow|rock|hip switch|open book|thread|neck|rounds|rope|machine|\bbike|jacks|climbers|run|walk|swim|yoga|cycle|spin/i;
const BODY = /push-up|pull-up|chin-up|\bdip\b|bodyweight|bridge|dead bug|bird dog|knee raise|sit-up|crunch|rollout|burpee|jump|hop|bound|sprawl|taps|nordic|sprint|shuttle|slide|y-t-w|tuck/i;
/** What makes sense to write down for a move. */
export function trackFor(ex: string | null, name: string): Track {
  if (/lunge|farmer walk|walking/i.test(name) && !/^walk/i.test(name)) return /bodyweight/i.test(name) ? "reps" : "weight";
  const g = ex ? EXERCISES[ex]?.group : undefined;
  if (TIMED.test(name) || g === "Mobility") return /^(run|walk|swim|cycle)/i.test(name) ? "distance" : "time";
  return BODY.test(name) ? "reps" : "weight";
}
const simple = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\b(barbell|the|with|of|a)\b/g, " ").replace(/s\b/g, "").replace(/\s+/g, " ").trim();
const BY_NAME = new Map(Object.entries(EXERCISES).map(([id, e]) => [simple(e.name), id]));
const ALSO: Record<string, string> = { squat: "back-squat", "bench": "bench", "flat bench": "bench", "db bench press": "db-bench", "rdl": "rdl", "ohp": "ohp", "shoulder press": "ohp", "military press": "ohp", "bicep curl": "curl", "curl": "curl", "tricep pushdown": "triceps", "tricep extension": "triceps", "lat pull down": "pulldown", "pull down": "pulldown", "bent over row": "row-bb", "row": "row-bb", "cable row": "row-cable", "pushup": "push-up", "push up": "push-up", "pullup": "pull-up", "pull up": "pull-up", "chin up": "pull-up", "hamstring curl": "leg-curl", "air squat": "bw-squat", "lunge": "walking-lunge", "bulgarian split squat": "bulgarian" };
/** The move in Lively's guide a typed name means, or just the name. */
export function knowMove(name: string): { ex: string | null; name: string; track: Track } {
  const k = simple(name), id = BY_NAME.get(k) ?? ALSO[k] ?? null;
  return { ex: id, name: id ? EXERCISES[id].name : name, track: trackFor(id, id ? EXERCISES[id].name : name) };
}
export function makeMove(ex: string | null, name: string, n = 3, reps = "8-12", rest: number | null = 90): Move {
  const track = trackFor(ex, name);
  const set = track === "time" ? newSet({ secs: readSecs(reps) && !/-/.test(reps) ? readSecs(reps) : 30 }) : track === "distance" ? newSet() : newSet({ reps });
  return { id: newId("m"), ex, name, track, sets: Array.from({ length: n }, () => ({ ...set })), rest, note: "", link: false, step: track === "weight" ? 5 : null };
}
type Line = [ex: string, sets: number, reps: string, rest?: number];
const workout = (name: string, k: number, moves: Line[], note = ""): Workout => ({ id: newId("w"), name, note, color: WORKOUT_COLOURS[k % WORKOUT_COLOURS.length], moves: moves.map(([ex, n, reps, rest]) => makeMove(ex, EXERCISES[ex].name, n, reps, rest ?? 90)) });
const plan = (title: string, workouts: Workout[], p: Partial<WorkoutPlan> = {}): WorkoutPlan => cleanWorkoutPlan({ title, workouts, days: spread(workouts.map((w) => w.id)), ...p });

export interface PlanKit { id: string; label: string; hint: string; color: string; make: () => WorkoutPlan }
export const PLAN_KITS: PlanKit[] = [
  { id: "blank", label: "Start from scratch", hint: "Name your workouts and fill them your way", color: "#fbfaf6", make: () => plan("My workout plan", [workout("Workout A", 0, [])]) },
  { id: "full", label: "Full body", hint: "3 days a week, at the gym", color: "#dfeac0", make: () => plan("Full body", [
    workout("Full body A", 0, [["back-squat", 3, "6-10", 150], ["bench", 3, "6-10", 120], ["row-cable", 3, "8-12"], ["leg-curl", 2, "10-15"], ["plank", 3, "30", 60]]),
    workout("Full body B", 1, [["deadlift", 3, "5-8", 180], ["db-press", 3, "8-12"], ["pulldown", 3, "8-12"], ["split-squat", 2, "8-12"], ["curl", 2, "10-15", 60]]),
    workout("Full body C", 2, [["leg-press", 3, "8-12", 120], ["incline-db", 3, "8-12"], ["row-db", 3, "8-12"], ["rdl", 3, "8-12"], ["triceps", 2, "10-15", 60]]),
  ]) },
  { id: "split", label: "Upper and lower", hint: "4 days a week, at the gym", color: "#cfe4f5", make: () => plan("Upper and lower", [
    workout("Upper A", 3, [["bench", 3, "6-10", 120], ["row-bb", 3, "6-10", 120], ["db-press", 3, "8-12"], ["pulldown", 3, "8-12"], ["curl", 2, "10-15", 60], ["triceps", 2, "10-15", 60]]),
    workout("Lower A", 1, [["back-squat", 3, "6-10", 150], ["rdl", 3, "8-12", 120], ["leg-extension", 2, "10-15"], ["calf-raise", 3, "10-15", 60], ["plank", 3, "30", 60]]),
    workout("Upper B", 3, [["ohp", 3, "6-10", 120], ["pulldown", 3, "8-12"], ["incline-db", 3, "8-12"], ["row-cable", 3, "8-12"], ["lateral-raise", 3, "12-15", 60], ["face-pull", 2, "12-15", 60]]),
    workout("Lower B", 1, [["deadlift", 3, "5-8", 180], ["leg-press", 3, "8-12", 120], ["leg-curl", 3, "10-15"], ["hip-thrust", 2, "8-12"], ["dead-bug", 3, "10", 60]]),
  ]) },
  { id: "ppl", label: "Push, pull, legs", hint: "In order, whenever you train", color: "#f9d5db", make: () => plan("Push, pull, legs", [
    workout("Push", 2, [["bench", 3, "6-10", 120], ["db-press", 3, "8-12"], ["incline-db", 3, "8-12"], ["lateral-raise", 3, "12-15", 60], ["triceps", 3, "10-15", 60]]),
    workout("Pull", 3, [["pulldown", 3, "8-12"], ["row-bb", 3, "6-10", 120], ["row-chest", 3, "8-12"], ["face-pull", 3, "12-15", 60], ["curl", 3, "10-15", 60]]),
    workout("Legs", 0, [["back-squat", 3, "6-10", 150], ["rdl", 3, "8-12", 120], ["leg-press", 3, "10-15"], ["leg-curl", 3, "10-15"], ["calf-raise", 3, "10-15", 60]]),
  ], { by: "order" }) },
  { id: "home", label: "At home, no equipment", hint: "3 short days a week", color: "#f6e9a6", make: () => plan("At home", [
    workout("Day 1", 6, [["bw-squat", 3, "12-20", 45], ["push-up", 3, "6-15", 60], ["glute-bridge", 3, "12-20", 45], ["plank", 3, "30", 45]]),
    workout("Day 2", 5, [["reverse-lunge", 3, "8-12", 45], ["towel-row", 3, "10-15", 60], ["dead-bug", 3, "10", 45], ["wall-sit", 3, "30", 45]]),
    workout("Day 3", 1, [["split-squat", 3, "8-12", 45], ["pike-push-up", 3, "6-12", 60], ["bird-dog", 3, "10", 45], ["side-plank", 2, "20", 45], ["jacks", 3, "40", 30]]),
  ].map((w) => ({ ...w, moves: w.moves.map((m) => (m.track === "weight" ? { ...m, track: "reps" as const, step: null } : m)) }))) },
  { id: "run", label: "Running week", hint: "Easy, faster and long, with your own distances", color: "#e2d8f5", make: () => {
    const run = (name: string, k: number, note: string, sets: number): Workout => ({ ...workout(name, k, [], note), moves: [{ ...makeMove(null, "Run", sets, "", null), step: null }] });
    return plan("Running", [run("Easy run", 5, "Slow enough to talk the whole way.", 1), run("Faster run", 2, "Warm up for 10 minutes first. Run each one a bit quicker than feels easy, and walk between them.", 4), run("Long run", 3, "The slowest run of the week. Add a little at a time.", 1)]);
  } },
  { id: "stretch", label: "Stretch and move", hint: "10 minutes, most days", color: "#ece3d4", make: () => { const p = plan("Stretch and move", [workout("Ten minutes", 4, [["cat-cow", 1, "45", 10], ["wgs", 2, "30", 10], ["9090", 1, "60", 10], ["couch", 2, "45", 10], ["open-book", 2, "30", 10], ["childs", 1, "60", 10]])]); return { ...p, days: p.days.map((_, d) => (d < 5 ? [p.workouts[0].id] : [])) }; } },
];

/** Reads "3 x 8-12", "3 sets of 30 s" or "4 rounds: ..." out of a written plan. What doesn't fit stays as a note. */
function setsFrom(s: string, track: Track): { sets: ReturnType<typeof newSet>[]; note: string } {
  const m = /^(\d{1,2})(?:\s*(?:-|–|to)\s*\d+)?\s*(?:x|×|sets? of)\s*(\d{1,4}(?:\s*(?:-|–|to)\s*\d{1,4})?)\s*(s\b|sec|min|m\b|km)?/i.exec(s);
  if (!m) return { sets: [newSet()], note: s };
  const first = Number(/\d+/.exec(m[2])![0]), secs = m[3] && /^s/i.test(m[3]) ? first : m[3] && /^min/i.test(m[3]) ? first * 60 : null;
  const set = track === "time" ? newSet({ secs }) : newSet({ reps: m[2].replace(/\s+/g, "").replace(/–|to/, "-") });
  return { sets: Array.from({ length: Math.min(20, Number(m[1]) || 1) }, () => ({ ...set })), note: m[0].length >= s.trim().length ? "" : s };
}
export function planFromOwn(title: string, d: OwnProgram): WorkoutPlan {
  const week = d.pattern[0] ?? [], ids = new Map<string, string>();
  const workouts: Workout[] = d.sessions.map((s, k) => {
    const id = newId("w");
    ids.set(s.id, id);
    return { id, name: s.name, note: "", color: WORKOUT_COLOURS[k % WORKOUT_COLOURS.length], moves: s.moves.map((m) => {
      const base = makeMove(m.ex, m.name), timed = /\d\s*(s\b|sec|min)/i.test(m.sets), track: Track = timed ? "time" : base.track === "time" || base.track === "distance" ? "reps" : base.track, got = setsFrom(m.sets, track);
      return { ...base, track, step: track === "weight" ? base.step : null, sets: got.sets, rest: readSecs(m.rest.replace(/^(\d+)\s*(?:-|–|to)\s*\d+/, "$1")), note: [got.note, m.note].filter(Boolean).join(" · ").slice(0, 400) };
    }) };
  });
  const day = week.map((x) => {
    if (x.session && ids.has(x.session)) return ids.get(x.session)!;
    const there = workouts.find((w) => !w.moves.length && w.name === x.title && w.note === x.detail);
    if (there) return there.id;
    const w: Workout = { id: newId("w"), name: x.title || "Workout", note: x.detail, color: WORKOUT_COLOURS[workouts.length % WORKOUT_COLOURS.length], moves: [] };
    workouts.push(w);
    return w.id;
  });
  return cleanWorkoutPlan({ title, about: d.about, weeks: d.weeks, look: { cover: d.photo }, workouts, days: spread(day) });
}
export const planFromLively = (p: Program) => { const o = planFromProgram(p); return planFromOwn(o.title, o.data); };
/** Programs whose week keeps the same shape, so nothing is lost when one becomes a plan you can edit. */
export const LIVELY_PLANS = PROGRAMS.filter((p) => p.weeks.every((w) => w.days.every((d) => typeof d === "string")));

/** Working sets for each part of the body in a week. A helping muscle counts for half. */
export function weekMuscles(p: WorkoutPlan): [Muscle, number][] {
  const times = new Map<string, number>(), out = new Map<Muscle, number>();
  if (p.by === "days") for (const id of p.days.flat()) times.set(id, (times.get(id) ?? 0) + 1);
  else for (const w of p.workouts) times.set(w.id, 1);
  for (const w of p.workouts) for (const m of w.moves) {
    const e = m.ex ? EXERCISES[m.ex] : undefined, n = m.sets.filter((s) => s.type !== "warm").length * (times.get(w.id) ?? 0);
    for (const x of e?.main ?? []) out.set(x, (out.get(x) ?? 0) + n);
    for (const x of e?.also ?? []) out.set(x, (out.get(x) ?? 0) + n / 2);
  }
  return [...out].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
}
