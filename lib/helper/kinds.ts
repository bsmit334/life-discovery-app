// The AI helper: what a suggested change looks like, and the switches that decide who has it. Pure code, shared by the
// server and the browser.
export const AREAS = { board: "Life Board", fitness: "Fitness", recipe: "Recipes", food: "Food diary" } as const;
export type Area = keyof typeof AREAS;
/** One thing that would change. Only `after`: it's new. Only `before`: it goes. */
export interface Line { label: string; before?: string; after?: string }
export type Status = "waiting" | "saving" | "saved" | "undone" | "dropped";
export interface Change { id: string; status: Status; area: Area; title: string; lines: Line[]; note: string; href: string; at: string }
/** on: the real AI. practice: a free stand-in that knows a few phrases. off: nobody sees any of it. */
export type Mode = "on" | "practice" | "off";
export interface HelperState { mode: Mode; /** The database update has run. */ ready: boolean; /** This person turned it on. */ started: boolean; food: boolean; changes: Change[] }
export interface Said { from: "me" | "helper"; text: string }
export interface Answer { text: string; changes: Change[]; support?: boolean }

export const MAX_SAID = 2000;
export const MAX_TURNS = 12;
/** What the page was opened about: a board, a piece on one, a recipe or plan, or the food diary. */
export const cleanAbout = (v: unknown): string | null => (typeof v === "string" && /^(board(:lb_[a-z0-9]{1,40})?|food|(bb|own)_[a-z0-9]{1,40})$/i.test(v) ? v : null);
export const helperHref = (about: string) => `/helper?about=${encodeURIComponent(about)}`;
