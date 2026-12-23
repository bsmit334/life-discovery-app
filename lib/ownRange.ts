// Ranges people set for themselves ("$20 to $60", "1 to 3 hours"), and reading the ranges already written
// in our listings. No database here: the browser uses it too.
import type { Budget } from "./types";

/** `max: null` means "or more". */
export interface Range { min: number; max: number | null }

const MOST = 1_000_000;
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.min(n, MOST) : null;
};

/** Two boxes, either of which can be empty or the wrong way round. Nothing in either is no range at all. */
export function rangeOf(from: unknown, to: unknown): Range | null {
  const a = String(from ?? "").trim() === "" ? null : num(from);
  const b = String(to ?? "").trim() === "" ? null : num(to);
  if (b === null) return a ? { min: a, max: null } : null;
  return { min: Math.min(a ?? 0, b), max: Math.max(a ?? 0, b) };
}

/** Kept as "20-60" or "20+", in a page address or on someone's preferences. */
export const rangeText = (r: Range | null) => (r ? (r.max === null ? `${r.min}+` : `${r.min}-${r.max}`) : "");
export function readRange(v: unknown): Range | null {
  const m = /^(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?)|\+)$/.exec(String(v ?? "").trim());
  return m ? rangeOf(m[1], m[2] ?? "") : null;
}

export type Unit = "$" | "km" | "min" | "h" | "days";
const one = (n: number, u: Unit) => (u === "$" ? "$" : "") + n.toLocaleString("en-CA");
/** "$20 to $60", "Up to 3 h", "5 days or more". */
export function sayRange(r: Range, u: Unit): string {
  const tail = u === "$" ? "" : u === "days" && (r.max ?? r.min) === 1 ? " day" : ` ${u}`;
  if (r.max === null) return `${one(r.min, u)}${tail} or more`;
  if (r.min === r.max) return `${one(r.min, u)}${tail}`;
  return r.min ? `${one(r.min, u)} to ${one(r.max, u)}${tail}` : `Up to ${one(r.max, u)}${tail}`;
}

/** Do two ranges share anything? A trip that costs $900 to $1,500 can be done on $1,000 to $1,200. */
export const meets = (a: Range, b: Range) => a.min <= (b.max ?? Infinity) && b.min <= (a.max ?? Infinity);

const MONEY = /\$\s?(\d[\d,]*(?:\.\d+)?)(\+)?(?:\s?(?:–|-|to)\s?\$?(\d[\d,]*(?:\.\d+)?)(\+)?)?/i;
/** The first price in a listing: "$100–300 (basic tools)" is 100 to 300. Null when it names no price. */
export function moneyIn(text: string): Range | null {
  const m = MONEY.exec(text);
  if (!m) return /\bfree\b|no cost/i.test(text) ? { min: 0, max: 0 } : null;
  const before = text.slice(0, m.index);
  const a = num(m[1])!;
  const b = m[3] ? num(m[3])! : a;
  if (/\bfree\b/i.test(before)) return { min: 0, max: b };
  return { min: /\b(up to|under)\s*$/i.test(before) ? 0 : a, max: m[2] || m[4] || /\bfrom\s*$/i.test(before) ? null : b };
}

const TIME = /(\d+(?:\.\d+)?)(\+)?\s*(h(?:ours?|rs?)?|min(?:utes?|s)?)?(?:\s*(?:–|-|to)\s*(\d+(?:\.\d+)?)(\+)?\s*(h(?:ours?|rs?)?|min(?:utes?|s)?)?)?(?![a-z\d])/gi;
const per = (u: string) => (/^h/i.test(u) ? 60 : 1);
/** Minutes from start to finish: "20 min prep + 8 h slow cook" is 500, "30–50 min" is 30 to 50. */
export function minutesIn(text: string): Range | null {
  let min = 0;
  let max: number | null = 0;
  let found = false;
  for (const m of text.matchAll(TIME)) {
    const last = m[6] ?? m[3];
    if (!last) continue;
    found = true;
    const a = Number(m[1]) * per(m[3] ?? last);
    min += a;
    if (max !== null) max = m[2] || m[5] ? null : max + (m[4] ? Number(m[4]) * per(last) : a);
  }
  if (/overnight/i.test(text)) {
    found = true;
    min += 480;
    if (max !== null) max += 720;
  }
  return found ? { min, max } : null;
}

/** "5–7 days" is 5 to 7. */
export function daysIn(text: string): Range | null {
  const m = /(\d+)(?:\s?(?:–|-|to)\s?(\d+))?\s*days?/i.exec(text);
  return m ? { min: Number(m[1]), max: Number(m[2] ?? m[1]) } : null;
}

// ---------- budget ----------

const PRESETS: Record<string, Range> = { free: { min: 0, max: 0 }, low: { min: 0, max: 25 }, medium: { min: 0, max: 75 }, any: { min: 0, max: null } };

/** A preset, or the person's own range as "20-60" or "20+". Anything else is null. */
export function cleanBudget(v: unknown): Budget | null {
  if (typeof v !== "string") return null;
  if (Object.keys(PRESETS).includes(v)) return v as Budget;
  const r = readRange(v);
  return r ? (rangeText({ min: Math.round(r.min), max: r.max === null ? null : Math.round(r.max) }) as Budget) : null;
}
export const budgetRange = (b: Budget): Range => (Object.keys(PRESETS).includes(b) ? PRESETS[b] : readRange(b) ?? PRESETS.any);

/** Where each price level starts, in dollars. Most listings only have a level, guessed from the kind of place. */
const LEVEL_FROM = [0, 1, 25, 75];
/** The dearest price level a budget reaches. */
export function topLevel(b: Budget): number {
  const { max } = budgetRange(b);
  if (max === null) return 3;
  return Math.max(0, LEVEL_FROM.filter((from) => from < max).length - 1);
}
/** The cheapest price level someone is looking for. Only above 0 when they set a "from". */
export const bottomLevel = (b: Budget) => LEVEL_FROM.filter((from) => from <= budgetRange(b).min).length - 1;
