// The 2027 board: goals and things to try, tracked through the year, on your own or with friends cheering you on.
// What the page and the server both need. Reading and saving is in lib/yearBoards.ts.
import { addDays, cityToday, daysUntil } from "./dates";

export const YEAR = 2027;
export const YEAR_PATH = `/${YEAR}`;
export const yearBoardPath = (id: string) => `${YEAR_PATH}/${id}`;
/** ref says whose link it was, so a new member counts as their invite. */
export const yearJoinPath = (token: string, ref?: string) => `${YEAR_PATH}/join/${token}${ref ? `?ref=${ref}` : ""}`;

export const MAX_PEOPLE = 30;
export const MAX_GOALS = 60; // each person's own, on one board
export const MAX_TOGETHER = 60;
export const MAX_YEAR_BOARDS = 10;
export const MAX_TITLE = 100;
export const MAX_NAME = 40;
export const MAX_LOGS = 1000; // on one goal
export const MAX_NOTE = 200;
export const MAX_UNIT = 24;
export const FIRST_LOG = `${YEAR - 1}-12-01`; // people start early
export const DEFAULT_NAME = `${YEAR} with friends`;
export const SOLO_NAME = `My ${YEAR} goals`;

/** What a cheer can say. Set phrases, so there's nothing to check or report. */
export const CHEERS = { go: "You've got this", proud: "So proud of you", in: "I'm in", fire: "Let's go" } as const;
export type Cheer = keyof typeof CHEERS;
export const isCheer = (v: unknown): v is Cheer => typeof v === "string" && Object.hasOwn(CHEERS, v);
/** What each kind of goal offers. The first is what one tap sends. */
export const cheersFor = (g: { together: boolean; doneOn?: string }): Cheer[] => (g.together ? ["in"] : g.doneOn ? ["proud", "fire"] : ["go", "fire"]);

export type GoalKind = "once" | "total" | "week" | "reach";
export interface YearPerson { id: string; name: string; username: string; avatarUrl?: string }
export interface YearGoal {
  id: string;
  /** Whose it is. For something to do together, who added it. */
  userId: string;
  together: boolean;
  title: string;
  /** once: done or not. total: count up to the target. week: that many times a week. reach: get a number from start to the target. */
  kind: GoalKind;
  target?: number;
  /** total: added up so far. week: every time so far. reach: the latest number. */
  count: number;
  /** "books", "km", or "$", which goes in front. */
  unit: string;
  start?: number;
  /** The day they want it done by. */
  byDay?: string;
  /** Hidden from everyone else on the board. */
  onlyMe: boolean;
  /** The day it was added. */
  since: string;
  /** week: how many times this week. */
  week: number;
  doneOn?: string;
  /** The Lively listing it came from. */
  activity?: { id: string; title: string };
  cheers: { userId: string; word: Cheer }[];
}
export interface YearBoard {
  id: string;
  name: string;
  ownerId: string;
  people: YearPerson[];
  /** Asked, not answered yet. Usernames too, so the invite list leaves them out. */
  waiting: YearPerson[];
  goals: YearGoal[];
  /** Null when the link is off. */
  link: string | null;
}
export interface YearCard { id: string; name: string; people: YearPerson[]; done: number; total: number; /** Weekly goals, which never finish, so they aren't in total. */ weekly: number; mine: number }
export interface YearInvite { id: string; name: string; from: string; people: YearPerson[] }
/** quick: a few of your goals on the first board that take progress, for Home. */
export interface MyYear { available: boolean; boards: YearCard[]; invites: YearInvite[]; quick: YearGoal[] }
export interface GoalShape { kind?: GoalKind; target?: number; unit?: string; start?: number; byDay?: string; onlyMe?: boolean }
export interface NewGoal extends GoalShape { title: string; activityId?: string }
export interface YearLog { id: string; userId: string; day: string; amount: number; note: string }
export interface YearPick { title: string; activityId: string; image?: string; saved: boolean }

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;
export const listNames = (n: string[]) => (n.length < 2 ? n.join("") : n.length > 3 ? `${n.slice(0, 2).join(", ")} and ${n.length - 2} more` : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);

/** "Read 12 books" is a number to reach. Years, times, distances ("run 10 km") and small ordinals aren't. */
export function targetIn(title: string): number | undefined {
  const m = title.match(/(?:^|\s)(\d{1,3}(?:,\d{3})+|\d{1,5})\s+(?!(?:k|km|kms|kilometres?|kilometers?|miles?|mi|m|lbs?|pounds?|kg|kilos?|am|pm|a\.m|p\.m|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|percent|every|each|and|or|in|on|with|of)\b)(?:new |different |more )?[a-z-]{3,}/i);
  if (!m) return undefined;
  const n = Number(m[1].replace(/,/g, ""));
  return n >= 2 && n <= 500 ? n : undefined;
}

const COUNTS: Record<string, number> = { once: 1, one: 1, twice: 2, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const num = (s: string) => Number(s.replace(/,/g, ""));

/** How to track a goal, read from its words: "Read 12 books", "Gym 3 times a week", "Save $5,000", "Run 500 km". */
export function goalIn(title: string): GoalShape | undefined {
  const w = title.match(/\b(\d{1,2}|once|one|twice|two|three|four|five|six|seven)\s*(?:x|times?|days?|nights?|mornings?|evenings?)?\s*(?:a|per|each|every|\/)\s*week\b/i);
  if (w) {
    const n = COUNTS[w[1].toLowerCase()] ?? Number(w[1]);
    return n >= 1 && n <= 21 ? { kind: "week", target: n } : undefined;
  }
  if (/\b(?:a|per|each|every)\s+(?:day|week|month|night|morning)\b|\b(?:daily|weekly|monthly)\b/i.test(title)) return undefined;
  if (/^(?:save|pay|earn|make|raise|invest|donate|put)\b/i.test(title)) {
    const m = title.match(/\$\s?(\d[\d,]*(?:\.\d{1,2})?)\s?(k\b)?/i) ?? title.match(/\b(\d[\d,]*)\s?(k)?\s+(?:dollars|bucks)\b/i);
    if (m) return { kind: "total", target: num(m[1]) * (m[2] ? 1000 : 1), unit: "$" };
  }
  const far = title.match(/\b(\d[\d,]*)\s?(km|kms|kilometres?|kilometers?|miles?)\b/i);
  // "Run 10 km" is one run. Hundreds of them is a year's worth.
  if (far) return num(far[1]) >= 50 ? { kind: "total", target: num(far[1]), unit: /^mi/i.test(far[2]) ? "miles" : "km" } : undefined;
  const target = targetIn(title);
  if (!target) return undefined;
  const after = title.slice(title.search(/(?:^|\s)\d/)).trim().replace(/^[\d,]+\s+/, "").split(/\s+/);
  const stop = after.findIndex((x) => /^(?:in|at|with|before|by|on|this|from|for|and|or|of|to|a|an|the|that|i|my|per|around|near)$/i.test(x));
  return { kind: "total", target, unit: after.slice(0, Math.min(3, stop < 0 ? 3 : stop)).join(" ").replace(/[^\p{L}\p{N} '-]/gu, "").slice(0, MAX_UNIT).trim() };
}

export const nice = (n: number) => n.toLocaleString("en-CA", { maximumFractionDigits: 2 });
export const withUnit = (n: number, unit: string) => (unit === "$" ? `$${n.toLocaleString("en-CA", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}` : `${nice(n)}${unit ? ` ${unit}` : ""}`);
export const dayWords = (d: string, opts: Intl.DateTimeFormatOptions = { month: "long", day: "numeric" }) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { ...opts, timeZone: "UTC" });
/** The Monday of a day's week. */
export const mondayOf = (d: string) => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));

/** How far along, 0 to 1. A weekly goal starts over each Monday. */
export function progress(g: Pick<YearGoal, "kind" | "target" | "count" | "start" | "week">): number {
  if (g.target === undefined) return 0;
  const p = g.kind === "week" ? g.week / g.target : g.kind === "reach" ? (g.count - (g.start ?? 0)) / (g.target - (g.start ?? 0)) : g.count / g.target;
  return Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
}
/** Has the count got there? Weekly goals never finish by themselves. */
export const reached = (g: { kind: GoalKind; target?: number; count: number; start?: number }) =>
  g.target !== undefined && (g.kind === "total" ? g.count >= g.target : g.kind === "reach" ? (g.target >= (g.start ?? 0) ? g.count >= g.target : g.count <= g.target) : false);

/** Where a goal is now, in words. */
export function goalLine(g: YearGoal): string {
  if (g.target === undefined || g.kind === "once") return "";
  if (g.kind === "week") return `${nice(g.week)} of ${nice(g.target)} this week`;
  if (g.kind === "reach") return `Now ${withUnit(g.count, g.unit)}, going for ${withUnit(g.target, g.unit)}`;
  return g.unit === "$" ? `${withUnit(g.count, "$")} of ${withUnit(g.target, "$")}` : `${nice(g.count)} of ${withUnit(g.target, g.unit)}`;
}

/** Whether it's on track, or what this month needs. Never says someone is behind. */
export function paceLine(g: YearGoal, today = cityToday()): string {
  if (g.doneOn) return "";
  const by = g.byDay ? `By ${dayWords(g.byDay)}` : "";
  if (g.kind !== "total" || g.target === undefined) return by;
  const from = g.since > `${YEAR}-01-01` ? g.since : `${YEAR}-01-01`, end = g.byDay ?? `${YEAR}-12-31`;
  if (today < from || today > end || from >= end) return by;
  const at = (d: string) => Date.parse(`${d}T12:00:00Z`);
  const next = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const monthEnd = addDays(next.toISOString().slice(0, 10), -1), stop = monthEnd < end ? monthEnd : end;
  const need = Math.ceil((g.target * (at(stop) - at(from))) / (at(end) - at(from)) - g.count - 1e-9);
  const pace = need <= 0 ? "On track" : `${withUnit(need, g.unit === "$" ? "$" : "")} more by ${stop === end ? dayWords(end) : `the end of ${dayWords(today, { month: "long" })}`} keeps you on track`;
  return stop === end || !by ? pace : `${pace}. ${by}`;
}

/** How the year is going, in words. Weekly goals never finish, so they're counted apart. */
export function yearLine(done: number, total: number, today = cityToday(), weekly = 0): string {
  const left = daysUntil(`${YEAR}-01-01`, new Date(`${today}T17:00:00Z`)), all = total + weekly;
  if (left > 0) return `${left === 1 ? "Starts tomorrow" : `Starts in ${left} days`}${all ? `. ${all} ${all === 1 ? "thing" : "things"} on it so far` : ""}`;
  if (!total) return weekly ? `${weekly} weekly ${weekly === 1 ? "goal" : "goals"} on the go` : "Nothing on it yet";
  return `${done} of ${total} done`;
}

/** Ways to start, for someone looking at an empty list. */
export const GOAL_IDEAS: NewGoal[] = [
  { title: "Read 12 books" },
  { title: "Work out 3 times a week" },
  { title: "Save $2,000" },
  { title: "Run a 5K" },
  { title: "Try 10 new restaurants" },
  { title: "Take a trip somewhere new" },
  { title: "Cook 20 new recipes" },
  { title: "Learn to skate" },
  { title: "Call home once a week" },
  { title: "Do something that scares me" },
].map((g) => ({ ...g, ...goalIn(g.title) }));
export const TOGETHER_IDEAS: NewGoal[] = [
  { title: "Rent a cottage for a weekend" },
  { title: "Host a potluck" },
  { title: "Go to a concert" },
  { title: "Do a big hike" },
  { title: "Take a class together" },
];
