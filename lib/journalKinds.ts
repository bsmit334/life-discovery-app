// Journals on a Life Board: what one is made of, the ready-made kinds, and the days and weeks its pages are for.
// Pure code, shared by the server and the browser. The pages themselves are kept by lib/journalStore.ts.
import { addDays, fmtDate } from "./dates";
import { BOARD_FONTS, contrast } from "./boardTheme";
import { line } from "./flow";
import type { AlbumPhoto } from "./albums";

export type Every = "day" | "week";
export const PAPERS = { plain: "Plain", lined: "Lined", dots: "Dots", grid: "Grid" } as const;
export type Paper = keyof typeof PAPERS;
/** The board's fonts, and one that looks like handwriting. */
export const JOURNAL_FONTS = { ...BOARD_FONTS, hand: { label: "Handwritten", family: '"Bradley Hand", "Noteworthy", "Segoe Print", "Dancing Script", cursive' } } as const;
export type JournalFont = keyof typeof JOURNAL_FONTS;
export const PAGE_COLOURS = ["#fbfaf6", "#f6e9a6", "#f9d5db", "#cfe4f5", "#dfeac0", "#e2d8f5", "#ece3d4", "#164a3a", "#1d2a44", "#1b1917"];
export const MAX_QUESTIONS = 8;

export const MAX_GOALS = 10;
/** Something to keep track of: so many times a week, or a total to add up to. */
export interface Goal {
  id: string; text: string;
  kind: "week" | "total";
  /** How many times a week (1 to 7), or the total to reach. */
  target: number;
  /** What a total counts: km, books, $. */
  unit: string;
  /** For a total: the day to reach it by. */
  by: string | null;
}
/** What a page adds to a goal: 1 for a tick, how many times that week, or an amount. */
export interface GoalMark { id: string; value: number }
/** Everything ever marked, added up per goal and week. */
export interface GoalWeek { id: string; week: string; value: number }
export interface Question { id: string; text: string }
export interface Journal {
  title: string;
  every: Every;
  paper: Paper;
  /** The page's colour. null follows the board. */
  color: string | null;
  font: JournalFont;
  questions: Question[];
  /** Goals to track on each page. None unless they're wanted. */
  goals: Goal[];
  /** What's on a page besides writing. */
  words: boolean; mood: boolean; photos: boolean; did: boolean;
  /** The newest photo in it is its picture on the board. */
  cover: boolean;
}

export const MOODS = [
  { id: 1, label: "Rough", color: "#e58f7b" }, { id: 2, label: "Low", color: "#f0b978" }, { id: 3, label: "Okay", color: "#f4d978" }, { id: 4, label: "Good", color: "#c5dc58" }, { id: 5, label: "Great", color: "#7cc48f" },
] as const;
export const moodOf = (n: number | null | undefined) => MOODS.find((m) => m.id === n);

export interface Answer { id: string; q: string; text: string }
export interface JournalPage { every: Every; day: string; text: string; mood: number | null; answers: Answer[]; goals: GoalMark[]; photos: AlbumPhoto[]; /** null until it's been saved. */ updatedAt: string | null }
/** One line of "Look back". */
export interface PageLine { every: Every; day: string; mood: number | null; peek: string; photos: number; /** Goals with something marked. */ goals: number }
/** What a journal's tile on the board needs to know. */
export interface JournalPeek { count: number; recent: { every: Every; day: string; mood: number | null; /** Which goals have something marked. */ goals?: string[] }[]; photo: string | null }
/** Something from the rest of Lively that fell on a day: tried, or planned for it. */
export interface DidThis { day: string; title: string; tried: boolean }

export const MAX_TEXT = 20_000, MAX_ANSWER = 4_000, MAX_PAGE_PHOTOS = 12;

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
const has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);
const okId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(v);

export const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "1900-01-01" && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
/** A number typed by hand, or null when it isn't one above zero. */
export function amount(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(/[$,\s]/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 && n <= 1e6 ? Math.round(n * 100) / 100 || null : null;
}
function cleanGoals(v: unknown): Goal[] {
  const seen = new Set<string>();
  return (Array.isArray(v) ? v : []).map(obj).flatMap((g): Goal[] => {
    const text = line(g.text, 80), target = amount(g.target);
    if (!text || !target || !okId(g.id) || seen.has(g.id)) return [];
    seen.add(g.id);
    return [g.kind === "total" ? { id: g.id, text, kind: "total", target, unit: line(g.unit, 16), by: isDay(g.by) ? g.by : null } : { id: g.id, text, kind: "week", target: Math.min(7, Math.max(1, Math.round(target))), unit: "", by: null }];
  }).slice(0, MAX_GOALS);
}
export function cleanMarks(v: unknown): GoalMark[] {
  const seen = new Set<string>();
  return (Array.isArray(v) ? v : []).map(obj).flatMap((g): GoalMark[] => {
    const value = amount(g.value);
    if (!value || !okId(g.id) || seen.has(g.id)) return [];
    seen.add(g.id);
    return [{ id: g.id, value }];
  }).slice(0, MAX_GOALS * 5);
}
const said = (n: number, unit: string) => (unit === "$" ? `$${n.toLocaleString("en-CA")}` : `${n.toLocaleString("en-CA")}${unit ? ` ${unit}` : ""}`);
/** Where a goal stands: for the week a page is in, or altogether. */
export function goalNow(g: Goal, log: GoalWeek[], week: string): { now: number; done: boolean; words: string } {
  const now = Math.round(log.filter((x) => x.id === g.id && (g.kind === "total" || x.week === week)).reduce((n, x) => n + x.value, 0) * 100) / 100;
  const done = now >= g.target;
  return { now, done, words: g.kind === "total" ? `${said(now, g.unit === "$" ? "$" : "")} of ${said(g.target, g.unit)}` : `${now} of ${g.target} ${g.target === 1 ? "time" : "times"}` };
}
/** The log after one mark went from one value to another. */
export function relog(log: GoalWeek[], id: string, week: string, by: number): GoalWeek[] {
  const cur = log.find((x) => x.id === id && x.week === week);
  return [...log.filter((x) => x !== cur), { id, week, value: Math.max(0, Math.round(((cur?.value ?? 0) + by) * 100) / 100) }];
}

export function cleanJournal(input: unknown): Journal {
  const i = obj(input), seen = new Set<string>();
  const every: Every = i.every === "week" ? "week" : "day";
  return {
    title: line(i.title, 60) || (every === "week" ? "Weekly journal" : "Daily journal"), every,
    paper: has(PAPERS, i.paper) ? i.paper : "plain",
    color: typeof i.color === "string" && /^#[0-9a-f]{6}$/i.test(i.color) ? i.color.toLowerCase() : null,
    font: has(JOURNAL_FONTS, i.font) ? i.font : "clean",
    questions: (Array.isArray(i.questions) ? i.questions : []).map(obj).flatMap((q) => {
      const text = line(q.text, 120);
      if (!text || !okId(q.id) || seen.has(q.id)) return [];
      seen.add(q.id);
      return [{ id: q.id, text }];
    }).slice(0, MAX_QUESTIONS),
    goals: cleanGoals(i.goals),
    words: i.words !== false, mood: i.mood !== false, photos: i.photos !== false, did: i.did !== false, cover: i.cover === true,
  };
}

const kit = (id: string, label: string, hint: string, j: Partial<Omit<Journal, "questions">>, questions: string[] = []) => ({ id, label, hint, journal: cleanJournal({ title: label, ...j, questions: questions.map((text, n) => ({ id: `${id}${n + 1}`, text })) }) });
/** Ready-made journals. Everything in them can be changed. */
export const JOURNAL_KITS = [
  kit("daily", "Daily journal", "A diary, with a page for every day", { every: "day", paper: "lined" }),
  kit("weekly", "Weekly journal", "One page for the whole week", { every: "week", paper: "dots", font: "serif" }, ["Best part of the week", "Something I learned", "One thing for next week"]),
  kit("goals", "Diary and goals", "Write a little and tick off your goals", { every: "day", color: "#e2d8f5", goals: [{ id: "move", text: "Get moving", kind: "week", target: 3, unit: "", by: null }, { id: "read", text: "Read books", kind: "total", target: 12, unit: "books", by: null }] }),
  kit("thanks", "Gratitude", "A few good things, every day", { every: "day", color: "#f6e9a6", font: "hand" }, ["Three things I'm grateful for", "Someone who made today better"]),
  kit("checkin", "Morning and night", "Set up the day, then look back on it", { every: "day", color: "#cfe4f5", font: "rounded" }, ["What would make today good?", "What went well?"]),
  kit("firsts", "New things I tried", "The firsts, and how they felt", { every: "week", color: "#dfeac0", mood: false }, ["Something new I tried", "How it felt", "What I want to try next"]),
  kit("training", "Training log", "What you did, and what to change", { every: "day", paper: "grid", font: "mono" }, ["What I did", "How it felt", "Next time"]),
];

/** The Monday of a day's week. */
export const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));
/** The day a page is filed under. */
export const pageDay = (every: Every, day: string) => (every === "week" ? mondayOf(day) : day);
export const step = (every: Every, day: string, by: number) => addDays(day, every === "week" ? by * 7 : by);
export function pageName(every: Every, day: string, today: string): { big: string; small: string } {
  const now = pageDay(every, today);
  if (every === "day") return { big: day === now ? "Today" : day === addDays(now, -1) ? "Yesterday" : fmtDate(day, { weekday: "long" }), small: fmtDate(day, { month: "long", day: "numeric", year: "numeric" }) };
  const end = addDays(day, 6), sameMonth = day.slice(0, 7) === end.slice(0, 7);
  return { big: day === now ? "This week" : day === addDays(now, -7) ? "Last week" : `Week of ${fmtDate(day, { month: "short", day: "numeric" })}`, small: `${fmtDate(day, { month: "long", day: "numeric" })} to ${fmtDate(end, { ...(sameMonth ? {} : { month: "long" }), day: "numeric" })}, ${end.slice(0, 4)}` };
}
/** Whichever ink shows best on a page. */
export const inkOn = (paper: string) => ["#1f1b17", "#fbfaf6", "#000000", "#ffffff"].find((c) => contrast(c, paper) >= 4.5) ?? "#000000";
export const isBlank = (p: Pick<JournalPage, "text" | "mood" | "answers" | "goals">) => !p.text.trim() && !p.mood && !p.goals.length && !p.answers.some((a) => a.text.trim());
/** Adds one page's change to what the tile shows. */
export function peekWith(p: JournalPeek | undefined, was: boolean, page: Pick<JournalPage, "every" | "day" | "mood" | "photos" | "goals">, is: boolean): JournalPeek {
  const cur = p ?? { count: 0, recent: [], photo: null };
  const rest = cur.recent.filter((r) => !(r.every === page.every && r.day === page.day));
  return { count: Math.max(0, cur.count + Number(is) - Number(was)), recent: is ? [{ every: page.every, day: page.day, mood: page.mood, goals: page.goals.map((g) => g.id) }, ...rest].sort((a, b) => b.day.localeCompare(a.day)) : rest, photo: page.photos[page.photos.length - 1]?.id ?? cur.photo };
}
