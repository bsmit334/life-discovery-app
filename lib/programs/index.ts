import { meets, minutesIn, type Range } from "../ownRange";
import type { Guide } from "../guides/types";
import { ENDURANCE_PROGRAMS } from "./endurance";
import { EXERCISES } from "./exercises";
import { GYM_PROGRAMS } from "./gym";
import { SPORT_PROGRAMS } from "./sport";
import type { Entry, GoalId, KitId, LevelId, Muscle, Program, SportId } from "./types";

export type { Entry, Exercise, GoalId, KitId, LevelId, Move, Muscle, Program, Session, SportId, Week } from "./types";
export { EXERCISES, MOVE_GROUPS, watchUrl } from "./exercises";
export { SOURCES } from "./sources";

export const PROGRAMS: Program[] = [...GYM_PROGRAMS, ...ENDURANCE_PROGRAMS, ...SPORT_PROGRAMS];
const BY_ID = new Map(PROGRAMS.map((p) => [p.id, p]));
export const programById = (id: string) => BY_ID.get(id);

/** Plan ids in the shared roadmap table: "program-<id>" (side hustles use "hustle-", careers their bare id). */
export const PROGRAM_PREFIX = "program-";
export const programPlanId = (p: Program) => `${PROGRAM_PREFIX}${p.id}`;
export const programByPlanId = (id: string) => (id.startsWith(PROGRAM_PREFIX) ? BY_ID.get(id.slice(PROGRAM_PREFIX.length)) : undefined);
export const programActivityId = (p: Program) => `gd_workout-${p.id}`;
export const programHref = (p: Program) => `/gym/programs/${p.id}`;

export const GOALS: { id: GoalId; label: string; blurb: string }[] = [
  { id: "start", label: "Just get started", blurb: "New, or back after a break" },
  { id: "muscle", label: "Build muscle", blurb: "Get bigger and more defined" },
  { id: "strength", label: "Get stronger", blurb: "Lift more, first pull-up" },
  { id: "lean", label: "Lose fat, keep muscle", blurb: "Slow and steady, no crash diets" },
  { id: "fitness", label: "Get fitter", blurb: "Better lungs, more energy" },
  { id: "race", label: "Finish a race", blurb: "5K to half marathon, swim, bike, HYROX" },
  { id: "sport", label: "Get better at my sport", blurb: "Off-ice, off-court, off-season" },
  { id: "loosen", label: "Feel less stiff", blurb: "Hips, back and shoulders" },
];
export const SPORTS: { id: SportId; label: string; places: RegExp; not?: RegExp; kinds?: string[] }[] = [
  { id: "hockey", label: "Hockey", places: /\b(arena|ice|rink|skate)\b/i, kinds: ["Arena & rink"] },
  { id: "soccer", label: "Soccer", places: /soccer/i },
  { id: "basketball", label: "Basketball", places: /basketball|hoop/i, not: /canada basketball|pickleball at/i },
  { id: "volleyball", label: "Volleyball", places: /volleyball/i },
  { id: "racquet", label: "Tennis & pickleball", places: /tennis|pickleball|squash/i, not: /table tennis|banquet/i, kinds: ["Tennis & pickleball", "Tennis courts"] },
  { id: "golf", label: "Golf", places: /golf/i, kinds: ["Golf course", "Driving range", "Indoor golf"] },
  { id: "striking", label: "Boxing & Muay Thai", places: /boxing|muay/i, kinds: ["Boxing & Muay Thai"] },
  { id: "grappling", label: "BJJ & wrestling", places: /bjj|jiu|grappl|wrestl/i, kinds: ["BJJ & MMA"] },
  { id: "climbing", label: "Climbing", places: /climb|boulder/i, kinds: ["Climbing gym"] },
  { id: "snow", label: "Ski & snowboard", places: /\bski\b|snowboard/i, not: /ranch/i },
  { id: "field", label: "Football & rugby", places: /rugby|football/i },
  { id: "baseball", label: "Baseball & softball", places: /baseball|softball|batting/i },
  { id: "running", label: "Running", places: /parkrun|\brun(ning)?\b|\btrails?\b/i, not: /skate|\bice\b|soccer/i },
  { id: "swimming", label: "Swimming", places: /swim|\bpool\b/i, kinds: ["Pool"] },
  { id: "cycling", label: "Cycling", places: /cycling|velodrome|\bbike\b|\bspin\b/i, not: /pilates|yoga|ferry|spin toronto/i, kinds: ["Velodrome"] },
  { id: "hyrox", label: "HYROX", places: /crossfit|hyrox/i, kinds: ["CrossFit gym"] },
];
export const sportOf = (id?: SportId) => SPORTS.find((s) => s.id === id);
export const LEVELS: { id: LevelId; label: string }[] = [
  { id: "new", label: "I'm new to this" },
  { id: "some", label: "A few months in" },
  { id: "experienced", label: "A year or more" },
];
export const KITS: { id: KitId; label: string }[] = [
  { id: "gym", label: "A full gym" },
  { id: "dumbbells", label: "Dumbbells or a kettlebell" },
  { id: "none", label: "No equipment" },
];
export const levelText = (p: Program) => (p.levels.length === 3 ? "All levels" : p.levels.length === 1 ? { new: "Beginner", some: "Some experience", experienced: "Experienced" }[p.levels[0]] : p.levels.includes("new") ? "Beginner to intermediate" : "Some experience needed");

// ---------- week by week ----------
export interface DayView { key: string; title: string; detail?: string; session?: string }
export interface WeekView { n: number; phase: number; phaseName: string; focus: string; days: DayView[] }

export function programWeeks(p: Program): WeekView[] {
  const day = (d: Entry, w: number, i: number): DayView => {
    const key = `w${w}-${i}`;
    if (typeof d !== "string") return { key, ...d };
    const s = p.sessions.find((x) => x.id === d)!;
    return { key, title: s.name, detail: s.time, session: s.id };
  };
  return p.weeks.map((w, i) => ({ n: i + 1, phase: w.phase, phaseName: p.phases[w.phase].name, focus: w.focus || p.phases[w.phase].about, days: w.days.map((d, j) => day(d, i + 1, j)) }));
}
export const programKeys = (p: Program) => programWeeks(p).flatMap((w) => w.days.map((d) => d.key));

export function programProgress(p: Program, done: string[]) {
  const weeks = programWeeks(p);
  const all = weeks.flatMap((w) => w.days.map((d) => ({ ...d, week: w.n })));
  const n = all.filter((d) => done.includes(d.key)).length;
  const next = all.find((d) => !done.includes(d.key));
  return { done: n, total: all.length, pct: Math.round((n / all.length) * 100), next, week: next?.week ?? weeks.length };
}
/** The sets for one phase ("3 × 8" or a different line per phase). */
export const setsFor = (sets: string | string[], phase: number) => (typeof sets === "string" ? sets : sets[Math.min(phase, sets.length - 1)]);

/** Hard sets per muscle in a normal week of a phase: a main muscle counts 1, a helper counts half. */
export function weeklySets(p: Program, phase: number): [Muscle, number][] {
  // The fullest week of the phase, averaged over the rotation (A-B-A one week, B-A-B the next).
  const weeks = p.weeks.filter((w) => w.phase === phase);
  const total = new Map<Muscle, number>();
  for (const w of weeks) for (const d of w.days) {
    const s = typeof d === "string" ? p.sessions.find((x) => x.id === d) : undefined;
    for (const m of s?.moves ?? []) {
      const n = Number(/^(\d+) ×/.exec(setsFor(m.sets, phase))?.[1] ?? 0);
      for (const g of EXERCISES[m.ex].main ?? []) total.set(g, (total.get(g) ?? 0) + n);
      for (const g of EXERCISES[m.ex].also ?? []) total.set(g, (total.get(g) ?? 0) + n / 2);
    }
  }
  return [...total].map(([g, n]) => [g, Math.round(n / weeks.length)] as [Muscle, number]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
}

// ---------- find my program ----------
export interface Answers { goal?: GoalId; sport?: SportId; level?: LevelId; days?: number; /** The most days, when they gave a range. */ daysTo?: number; /** How long a session can be, in minutes. */ session?: Range; kit?: KitId }
export interface Match { p: Program; score: number; reasons: string[]; note?: string }

export function matchPrograms(a: Answers, max = 3): Match[] {
  if (!a.goal || (a.goal === "sport" && !a.sport)) return [];
  const pool = PROGRAMS.filter((p) => (a.goal === "sport" ? p.sport === a.sport : p.goals.includes(a.goal!) && (a.goal !== "race" || !a.sport || p.sport === a.sport)));
  return pool.map((p) => {
    let score = 100 - p.goals.indexOf(a.goal!) * 6;
    const reasons: string[] = [a.goal === "sport" || (a.goal === "race" && a.sport) ? `Made for ${sportOf(a.sport)!.label}` : p.goals[0] === a.goal ? "Made for this goal" : "Also good for this goal"];
    const notes: string[] = [];
    if (a.level) {
      if (p.levels.includes(a.level)) { score += 25; reasons.push(p.levels.length === 3 ? "Works at any level" : "Right for your level"); }
      else if (p.levels[0] !== "new" && a.level === "new") { score -= 60; notes.push("Better once you've trained for a few months."); }
      else { score -= 15; notes.push("You may find it easy, so start heavier or further in."); }
    }
    if (a.days) {
      const most = Math.max(a.days, a.daysTo ?? a.days);
      const gap = p.days > most ? p.days - most : Math.min(0, p.days - a.days);
      if (gap === 0) { score += 20; reasons.push(most > a.days ? `${p.days} days a week fits your ${a.days} to ${most}` : `${p.days} days a week, like you asked`); }
      else if (gap < 0) { score += Math.max(0, 14 + gap * 6); reasons.push(`Only ${p.days} days a week`); }
      else if (p.id === "push-pull-legs" && a.days >= 3) { score -= 4; reasons.push("Works with 3 days too, one of each"); }
      else { score -= gap * 18; notes.push(`It asks for ${p.days} sessions a week.`); }
    }
    if (a.session) {
      const has = minutesIn(p.minutes);
      if (has && meets(has, a.session)) { score += 12; reasons.push("Sessions fit your time"); }
      else if (has && a.session.max !== null && has.min > a.session.max) { score -= 25; notes.push(`Sessions run ${p.minutes}.`); }
      else score -= 6;
    }
    if (a.kit) {
      if (p.kit.includes(a.kit)) { score += 15; reasons.push(p.kit[0] === a.kit || a.kit !== "gym" ? "Fits your setup" : "Works in a gym"); }
      else { score -= 50; notes.push(`You'd need: ${p.kitText.toLowerCase()}.`); }
      // Someone with a full gym usually wants to use it.
      if (a.kit === "gym" && p.kit[0] === "none" && !p.sport && a.goal !== "loosen") score -= 12;
    }
    return { p, score, reasons, note: notes.join(" ") || undefined };
  }).sort((x, y) => y.score - x.score).slice(0, max);
}

// ---------- as guide activities (savable to the Life Board, shown in the feed) ----------
export const PROGRAM_GUIDES: Guide[] = PROGRAMS.map((p) => ({
  id: programActivityId(p),
  kind: "workout",
  category: "movement",
  title: p.title,
  summary: p.summary,
  photos: [p.photo],
  tags: [...new Set(["workout", "fitness", "program", ...(p.sport ? [p.sport] : ["strength"]), ...(p.low ? ["mobility"] : []), ...(p.kit[0] === "none" && !p.sport ? ["home"] : []), ...(p.levels.includes("new") ? ["beginner"] : []), ...(p.sport === "running" ? ["cardio"] : [])])],
  costTier: 0,
  costText: p.kitText,
  timeText: `${p.days} days a week · ${p.weeks.length} weeks`,
  energy: p.low ? "low" : "high",
  social: "either",
  facts: [["Level", levelText(p)], ["How often", `${p.days} days a week`], ["Length", `${p.weeks.length} weeks`], ["Session", p.minutes], ["Equipment", p.kitText]],
  sections: [
    { heading: "What to expect", text: p.expect },
    ...p.sessions.map((s) => ({ heading: s.name, items: s.moves.map((m) => `${EXERCISES[m.ex].name}: ${setsFor(m.sets, 0)}`) })),
    { heading: "How to move up", items: p.progress },
  ],
  links: [],
  steps: ["Pick your training days and put them in your calendar", "Write down your week 1 test numbers", "Do the first session this week, easier than you think"],
}));
