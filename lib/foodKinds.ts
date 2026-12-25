// The food diary's shapes and rules. Pure code, shared by the server and the browser.
// Choices made on purpose, because calorie apps can feed eating disorders: numbers can be turned off,
// no target is ever suggested, very low targets aren't accepted, going past a target looks the same as
// being under it, and there are no streaks, warnings, reminders or weight predictions.
import { amount, line } from "./ownKinds";

export const MEALS = [{ id: "breakfast", label: "Breakfast" }, { id: "lunch", label: "Lunch" }, { id: "dinner", label: "Dinner" }, { id: "snack", label: "Snacks" }] as const;
export type Meal = (typeof MEALS)[number]["id"];
export interface Entry { id: string; day: string; meal: Meal; name: string; amount: string; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null }
export const MACROS = [{ id: "protein", label: "Protein", kcal: 4, max: 500 }, { id: "carbs", label: "Carbs", kcal: 4, max: 1000 }, { id: "fat", label: "Fat", kcal: 9, max: 500 }] as const;
export type Macro = (typeof MACROS)[number]["id"];
export type Targets = Record<Macro, number | null>;
export const NO_TARGETS: Targets = { protein: null, carbs: null, fat: null };
export interface FoodSettings { numbers: boolean; macros: boolean; goal: number | null; targets: Targets }
export const MIN_GOAL = 1200;
export const MAX_GOAL = 8000;
export const SUPPORT = { name: "NEDIC", phone: "1-866-633-4220", tel: "+18666334220", url: "https://nedic.ca/" };

/** [name, kcal, protein, carbs, fat (all per 100 g), portions] */
export interface Food { name: string; kcal: number; protein: number; carbs: number; fat: number; portions: { label: string; grams: number }[] }
export function portionOf(f: Food, grams: number) {
  const k = grams / 100, one = (n: number) => Math.round(n * k * 10) / 10;
  return { kcal: Math.round(f.kcal * k), protein: one(f.protein), carbs: one(f.carbs), fat: one(f.fat) };
}

export function cleanEntry(i: Record<string, unknown>): Omit<Entry, "id" | "day"> | { error: string } {
  const name = line(i.name, 120);
  if (!name) return { error: "What did you have?" };
  const meal = MEALS.find((m) => m.id === i.meal)?.id;
  if (!meal) return { error: "Pick a meal." };
  const given = i.kcal !== null && i.kcal !== undefined && i.kcal !== "";
  const kcal = amount(i.kcal, 10000, 0);
  if (given && kcal === null) return { error: "Calories should be a number up to 10,000." };
  return { meal, name, amount: line(i.amount, 60), kcal, protein: amount(i.protein, 1000), carbs: amount(i.carbs, 1000), fat: amount(i.fat, 1000) };
}

/** Calories from grams, the way food labels do it: 4 a gram for protein and carbs, 9 for fat. Null when no grams are given. */
export function kcalFrom(m: Partial<Record<Macro, unknown>>): number | null {
  const got = MACROS.map((x) => ({ x, g: amount(m[x.id], 1000) })).filter((r) => r.g !== null);
  return got.length ? Math.round(got.reduce((a, r) => a + r.g! * r.x.kcal, 0)) : null;
}

/** What to save for calories: what was typed, or worked out from the macros when it was left blank. */
export const withKcal = <T extends { kcal: unknown } & Partial<Record<Macro, unknown>>>(e: T) => (String(e.kcal ?? "").trim() ? e : { ...e, kcal: kcalFrom(e) });

export function cleanSettings(i: Record<string, unknown>): FoodSettings | { error: string } {
  let goal: number | null = null;
  if (i.goal !== null && i.goal !== undefined && i.goal !== "") {
    goal = amount(i.goal, MAX_GOAL, 0);
    if (goal === null) return { error: `A daily number can be up to ${MAX_GOAL.toLocaleString("en-CA")}.` };
    if (goal < MIN_GOAL) return { error: `Lively doesn't track toward less than ${MIN_GOAL.toLocaleString("en-CA")} calories a day. Eating that little is something to plan with a doctor or dietitian.` };
  }
  const given = (i.targets && typeof i.targets === "object" ? i.targets : {}) as Record<string, unknown>;
  const targets = { ...NO_TARGETS };
  for (const m of MACROS) {
    const v = given[m.id];
    if (v === null || v === undefined || v === "") continue;
    const g = amount(v, m.max, 0);
    if (!g) return { error: `${m.label} should be between 1 and ${m.max.toLocaleString("en-CA")} grams, or blank.` };
    targets[m.id] = g;
  }
  // The three together are a calorie number too, so the same lowest one applies.
  if (MACROS.every((m) => targets[m.id] !== null) && kcalFrom(targets)! < MIN_GOAL) return { error: `Those three add up to about ${kcalFrom(targets)!.toLocaleString("en-CA")} calories. Lively doesn't track toward less than ${MIN_GOAL.toLocaleString("en-CA")} a day. Eating that little is something to plan with a doctor or dietitian.` };
  return { numbers: i.numbers !== false, macros: i.macros === true, goal, targets };
}

export function totals(entries: Entry[]) {
  const sum = (k: "kcal" | "protein" | "carbs" | "fat") => Math.round(entries.reduce((a, e) => a + (e[k] ?? 0), 0));
  return { kcal: sum("kcal"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat") };
}

export interface WeekDay { day: string; n: number; kcal: number; protein: number; carbs: number; fat: number; counted: number }
/** An average day, from finished days where at least one thing had macros. Null when there are none. */
export function averageDay(week: WeekDay[], today: string) {
  const days = week.filter((w) => w.counted > 0 && w.day < today);
  if (!days.length) return null;
  const avg = (k: "kcal" | Macro) => Math.round(days.reduce((a, w) => a + w[k], 0) / days.length);
  return { days: days.length, kcal: avg("kcal"), protein: avg("protein"), carbs: avg("carbs"), fat: avg("fat") };
}
