// Plan pieces on a Life Board section: flow charts, bookings, links, checklists, budgets, progress
// goals, notes, and boards inside boards. Pure code, shared by the server and the browser.
// They are kept apart from the board's look (style) because the look is what visitors get to see.
import { dollarRange, dollars, twoBoxes } from "./ranges";
import { cleanRecords, type Records } from "./records";
import { cleanJournal, type Journal } from "./journalKinds";
import { cleanWorkoutPlan, type WorkoutPlan } from "./workoutKinds";
import { cleanCookbook, type Cookbook } from "./cookbookKinds";
import { cleanCollection, type Collection } from "./collectionKinds";
import { cleanFlow, day, line, text, webLink, type Flow } from "./flow";

export const PIECE_KINDS = {
  flow: { label: "Flow chart", hint: "Your goal at the top and every step to get there", icon: "flow" },
  booking: { label: "Booking", hint: "Hotel, flight, table or ticket, with the dates and code", icon: "ticket" },
  link: { label: "Link or file", hint: "A spreadsheet, doc or any page", icon: "link" },
  list: { label: "Checklist", hint: "Packing, groceries, things to do", icon: "check" },
  budget: { label: "Budget", hint: "What it costs and what you've paid", icon: "money" },
  tracker: { label: "Progress goal", hint: "A number to reach: savings, weight on the bar, books", icon: "trend" },
  records: { label: "Personal records", hint: "Your best lifts, times and distances, with their history", icon: "star" },
  note: { label: "Note", hint: "Longer writing, all in one place", icon: "note" },
  journal: { label: "Journal", hint: "A diary and goal tracker, only for you", icon: "book" },
  workout: { label: "Workout plan", hint: "Build your week, follow it at the gym and see yourself improve", icon: "weights" },
  cookbook: { label: "Cookbook", hint: "Your recipes in chapters, a meal plan and a shopping list", icon: "pot" },
  collection: { label: "Your own list", hint: "Books, movies, outfits, gifts: any list, with your own details", icon: "grid" },
  recipe: { label: "Recipe", hint: "One of your own recipes, one tap away", icon: "bookmark" },
  program: { label: "Fitness plan", hint: "A training plan you wrote", icon: "trend" },
  board: { label: "Another board", hint: "Open one of your other boards from here", icon: "board" },
} as const;
export type PieceKind = keyof typeof PIECE_KINDS;

export const BOOKING_TYPES = { hotel: "Hotel or stay", flight: "Flight", train: "Train or bus", car: "Car", table: "Restaurant", event: "Event or show", class: "Class or session", other: "Other" } as const;
export type BookingType = keyof typeof BOOKING_TYPES;

export interface Booking { type: BookingType; title: string; start: string | null; end: string | null; time: string; place: string; code: string; cost: string; link: string | null; note: string }
export interface LinkPiece { title: string; url: string; note: string }
export interface ListPiece { title: string; items: { id: string; text: string; done: boolean }[] }
export interface BudgetRow {
  id: string; text: string;
  /** What it costs, or the low end when it's a range. */
  amount: number;
  /** The high end, only there for a range. */
  amountMax?: number;
  paid: boolean;
  /** What a range came to in the end. */
  spent?: number;
}
export interface Budget {
  title: string;
  /** The most you want to spend. */
  target: number | null;
  /** The low end, when what you want to spend is a range. */
  targetFrom?: number;
  items: BudgetRow[];
}
export interface Tracker { title: string; unit: string; start: number; /** With a range, the end you reach first. */ goal: number; /** The far end of a range. */ goalTo?: number; log: { at: string; value: number }[] }
export interface NotePiece { title: string; text: string }
export interface BoardLink { boardId: string }
/** Points at a recipe or fitness plan you wrote. The server fills in everything but the id. */
export interface OwnPiece { guideId: string; title: string; photo: string | null; facts: string }
export interface PieceData { flow: Flow; booking: Booking; link: LinkPiece; list: ListPiece; budget: Budget; tracker: Tracker; note: NotePiece; records: Records; journal: Journal; workout: WorkoutPlan; cookbook: Cookbook; collection: Collection; recipe: OwnPiece; program: OwnPiece; board: BoardLink }

export type Piece = { [K in PieceKind]: {
  id: string; kind: K; data: PieceData[K];
  /** null for your personal board. */
  boardId: string | null;
  /** The section it sits in. "" is the board itself. */
  section: string;
  position: number;
  /** On a board you edit with friends: whether they can see and change it. Never shown to visitors. */
  shared: boolean;
  mine: boolean;
  /** Who made it, when that isn't you. */
  by?: string;
  updatedAt: string;
} }[PieceKind];

const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.replace(/[$,\s]/g, "")) : NaN;
  return Number.isFinite(n) && Math.abs(n) <= 1e9 ? Math.round(n * 100) / 100 : null;
};
/** One amount or a range, from a "from" and a "to". Null when it can't be read or is far too big. */
const range = (from: unknown, to: unknown) => {
  const r = twoBoxes(from, to);
  return r && r !== "bad" && Math.abs(r.from) <= 1e9 && Math.abs(r.to) <= 1e9 ? r : null;
};
function rows<T>(v: unknown, max: number, make: (x: Record<string, unknown>, id: string) => T | null): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const raw of Array.isArray(v) ? v : []) {
    const x = obj(raw);
    const id = typeof x.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(x.id) ? x.id : "";
    if (!id || seen.has(id) || out.length >= max) continue;
    const y = make(x, id);
    if (y) { seen.add(id); out.push(y); }
  }
  return out;
}

/** Turns what a browser sends into a safe piece, or says in plain words what's missing. */
export function cleanPiece<K extends PieceKind>(kind: K, input: unknown): PieceData[K] | { error: string } {
  const i = obj(input);
  const out = ((): PieceData[PieceKind] | { error: string } => {
    switch (kind as PieceKind) {
      case "flow": return cleanFlow(i);
      case "booking": {
        const title = line(i.title, 120);
        if (!title) return { error: "Give the booking a name." };
        const start = day(i.start), end = day(i.end);
        const time = typeof i.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(i.time) ? i.time : "";
        return { type: typeof i.type === "string" && i.type in BOOKING_TYPES ? (i.type as BookingType) : "other", title, start, end: end && start && end > start ? end : null, time, place: line(i.place, 200), code: line(i.code, 60), cost: line(i.cost, 40), link: webLink(i.link), note: text(i.note, 1000) };
      }
      case "link": {
        const url = webLink(i.url);
        if (!url) return { error: "That doesn't look like a web link. It should start with https://" };
        return { url, title: line(i.title, 120) || linkInfo(url).label, note: text(i.note, 500) };
      }
      case "list": return { title: line(i.title, 80) || "Checklist", items: rows(i.items, 200, (x, id) => { const t = line(x.text, 160); return t ? { id, text: t, done: x.done === true } : null; }) };
      case "budget": {
        const t = range(i.targetFrom ?? i.target, i.targetFrom == null ? undefined : i.target), target = t && t.to > 0 ? t : null;
        return {
          title: line(i.title, 80) || "Budget", target: target?.to ?? null, ...(target && target.from > 0 && target.from < target.to ? { targetFrom: target.from } : {}),
          items: rows(i.items, 200, (x, id): BudgetRow | null => {
            const name = line(x.text, 120), a = range(x.amount, x.amountMax) ?? { from: 0, to: 0 };
            if (!name) return null;
            const row: BudgetRow = { id, text: name, amount: a.from, paid: x.paid === true };
            if (a.to === a.from) return row;
            const spent = row.paid ? num(x.spent) : null;
            return { ...row, amountMax: a.to, ...(spent !== null && spent >= 0 ? { spent } : {}) };
          }),
        };
      }
      case "tracker": {
        const start = num(i.start) ?? 0, r = range(i.goal, i.goalTo);
        if (r && r.from < r.to && start > r.from && start < r.to) return { error: "You're starting inside that range already. Pick a goal above or below where you start." };
        // Working down to 150 to 155 gets there at 155. Working up to 10 to 12 gets there at 10.
        const [goal, far] = !r ? [null, null] : start >= r.to ? [r.to, r.from] : [r.from, r.to];
        if (goal === null || goal === start) return { error: "Set a goal number that's different from where you start." };
        const log = (Array.isArray(i.log) ? i.log : []).map(obj).flatMap((x) => { const at = day(x.at), value = num(x.value); return at && value !== null ? [{ at, value }] : []; });
        return { title: line(i.title, 80) || "Progress", unit: line(i.unit, 16), start, goal, ...(far !== goal ? { goalTo: far! } : {}), log: log.sort((a, b) => a.at.localeCompare(b.at)).slice(-400) };
      }
      case "note": {
        const t = text(i.text, 6000);
        return t || line(i.title, 80) ? { title: line(i.title, 80), text: t } : { error: "Write something first." };
      }
      case "records": return cleanRecords(i);
      case "journal": return cleanJournal(i);
      case "workout": return cleanWorkoutPlan(i);
      case "cookbook": return cleanCookbook(i);
      case "collection": return cleanCollection(i);
      case "recipe":
      case "program":
        return typeof i.guideId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(i.guideId) ? { guideId: i.guideId, title: line(i.title, 100), photo: webLink(i.photo), facts: line(i.facts, 120) } : { error: kind === "recipe" ? "Pick a recipe." : "Pick a plan." };
      case "board": return typeof i.boardId === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(i.boardId) ? { boardId: i.boardId } : { error: "Pick a board." };
    }
  })();
  return out as PieceData[K] | { error: string };
}

/** What a link opens, from its address: shown on the card so a spreadsheet reads as a spreadsheet. */
export function linkInfo(url: string): { label: string; tone: string; short: string } {
  let u: URL;
  try { u = new URL(url); } catch { return { label: "Link", tone: "#5b6b60", short: "WWW" }; }
  const h = u.hostname.replace(/^www\./, ""), p = u.pathname.toLowerCase();
  const is = (...d: string[]) => d.some((x) => h === x || h.endsWith(`.${x}`));
  if (h === "docs.google.com" && p.startsWith("/spreadsheets")) return { label: "Google Sheet", tone: "#188038", short: "XLS" };
  if (h === "docs.google.com" && p.startsWith("/document")) return { label: "Google Doc", tone: "#1a73e8", short: "DOC" };
  if (h === "docs.google.com" && p.startsWith("/presentation")) return { label: "Google Slides", tone: "#e37400", short: "PPT" };
  if (/\.(xlsx?|csv)$/.test(p) || /\/:x:\//.test(p)) return { label: "Spreadsheet", tone: "#188038", short: "XLS" };
  if (/\.docx?$/.test(p) || /\/:w:\//.test(p)) return { label: "Word document", tone: "#1a5fb4", short: "DOC" };
  if (/\.pptx?$/.test(p) || /\/:p:\//.test(p)) return { label: "Presentation", tone: "#c4441c", short: "PPT" };
  if (/\.pdf$/.test(p)) return { label: "PDF", tone: "#b3261e", short: "PDF" };
  if (is("drive.google.com")) return { label: "Google Drive", tone: "#188038", short: "FILE" };
  if (is("onedrive.live.com", "1drv.ms", "sharepoint.com")) return { label: "OneDrive file", tone: "#1a5fb4", short: "FILE" };
  if (is("dropbox.com")) return { label: "Dropbox file", tone: "#0061fe", short: "FILE" };
  if (is("icloud.com")) return { label: "iCloud file", tone: "#3478f6", short: "FILE" };
  if (is("notion.so", "notion.site")) return { label: "Notion page", tone: "#37352f", short: "DOC" };
  if (is("youtube.com", "youtu.be", "tiktok.com", "vimeo.com") || is("instagram.com") && /^\/([^/]+\/)?(reels?|p|tv)\//.test(p)) return { label: "Video", tone: "#b3261e", short: "PLAY" };
  if (is("google.com") && p.startsWith("/maps") || is("maps.app.goo.gl", "maps.apple.com")) return { label: "Map", tone: "#188038", short: "MAP" };
  return { label: h, tone: "#5b6b60", short: "WWW" };
}

/** A YouTube address's video id, so it can show its picture and play right on the board. */
export function youtubeId(url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  const h = u.hostname.replace(/^(www|m|music)\./, ""), parts = u.pathname.split("/");
  const id = h === "youtu.be" ? parts[1] : h === "youtube.com" || h === "youtube-nocookie.com" ? (parts[1] === "watch" ? u.searchParams.get("v") : ["shorts", "embed", "live"].includes(parts[1]) ? parts[2] : null) : null;
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
export const isVideo = (url: string) => linkInfo(url).label === "Video";

export function trackerNow(t: Tracker) {
  const now = t.log.length ? t.log[t.log.length - 1].value : t.start;
  const pct = Math.round(Math.min(1, Math.max(0, (now - t.start) / (t.goal - t.start))) * 100);
  return { now, pct };
}
/** What a budget adds up to. With ranges in it, each sum has a low and a high end. */
export function budgetSum(b: Budget) {
  const add = (rows: BudgetRow[], high: boolean) => Math.round(rows.reduce((a, x) => a + (x.paid && x.spent !== undefined ? x.spent : high ? x.amountMax ?? x.amount : x.amount) * 100, 0)) / 100;
  const paid = b.items.filter((x) => x.paid);
  const total = add(b.items, false), totalMax = add(b.items, true);
  const left = (n: number) => (b.target === null ? null : Math.round((b.target - n) * 100) / 100);
  return { total, totalMax, paid: add(paid, false), paidMax: add(paid, true), /** If everything comes in low. */ left: left(total), /** If everything comes in high. */ leftMin: left(totalMax) };
}
/** Where that leaves you, in words. Empty without a limit. */
export function budgetLeft(s: ReturnType<typeof budgetSum>): string {
  if (s.left === null || s.leftMin === null) return "";
  if (s.leftMin >= 0) return `${dollarRange(s.leftMin, s.left)} left`;
  if (s.left < 0) return `${dollarRange(-s.left, -s.leftMin)} over`;
  return `could go ${dollars(-s.leftMin)} over`;
}
export const trackerGoal = (t: Tracker) => (t.goalTo === undefined ? [t.goal] : [Math.min(t.goal, t.goalTo), Math.max(t.goal, t.goalTo)]);
export const newPieceRow = () => `r${Math.random().toString(36).slice(2, 10)}`;

/** Lists that come with a ready-made plan. */
export const PACKING = ["Passport or ID", "Phone charger", "Tickets and bookings saved offline", "Medication", "Outfit for each day", "Toothbrush", "Something warm"];
export const TRIP_BUDGET = ["Getting there", "Place to stay", "Food", "Things to do"];
