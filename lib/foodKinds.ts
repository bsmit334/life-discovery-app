// The food diary's shapes and rules. Pure code, shared by the server and the browser.
// Choices made on purpose, because calorie apps can feed eating disorders: numbers can be turned off,
// no target is ever suggested, very low targets aren't accepted, going past a target looks the same as
// being under it, and there are no streaks, warnings, reminders or weight predictions.
import { amount, line } from "./ownKinds";

export const MEALS = [{ id: "breakfast", label: "Breakfast" }, { id: "lunch", label: "Lunch" }, { id: "dinner", label: "Dinner" }, { id: "snack", label: "Snacks" }] as const;
export type Meal = (typeof MEALS)[number]["id"];
export interface Entry { id: string; day: string; meal: Meal; name: string; amount: string; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null }
export interface FoodSettings { numbers: boolean; macros: boolean; goal: number | null }
export const DEFAULT_SETTINGS: FoodSettings = { numbers: true, macros: false, goal: null };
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

export function cleanSettings(i: Record<string, unknown>): FoodSettings | { error: string } {
  let goal: number | null = null;
  if (i.goal !== null && i.goal !== undefined && i.goal !== "") {
    goal = amount(i.goal, MAX_GOAL, 0);
    if (goal === null) return { error: `A daily number can be up to ${MAX_GOAL.toLocaleString("en-CA")}.` };
    if (goal < MIN_GOAL) return { error: `Lively doesn't track toward less than ${MIN_GOAL.toLocaleString("en-CA")} calories a day. Eating that little is something to plan with a doctor or dietitian.` };
  }
  return { numbers: i.numbers !== false, macros: i.macros === true, goal };
}

export function totals(entries: Entry[]) {
  const sum = (k: "kcal" | "protein" | "carbs" | "fat") => Math.round(entries.reduce((a, e) => a + (e[k] ?? 0), 0));
  return { kcal: sum("kcal"), protein: sum("protein"), carbs: sum("carbs"), fat: sum("fat") };
}
