// A trip someone can shape themselves: days, stops, ideas for later, lists and a budget. No database here.
// Every change is one small step (a TripOp). The browser applies it straight away and the server applies the
// same one to the saved copy, so two friends changing different things don't undo each other.
import { rangeText, readRange } from "./ownRange";

export const STOP_KINDS = ["do", "eat", "stay", "travel"] as const;
export type TripStopKind = (typeof STOP_KINDS)[number];
export const STOP_WORDS: Record<TripStopKind, string> = { do: "Do", eat: "Eat", stay: "Stay", travel: "Get there" };
export const STOP_ICONS: Record<TripStopKind, string> = { do: "star", eat: "store", stay: "home", travel: "map" };

export interface TripStop {
  id: string;
  kind: TripStopKind;
  title: string;
  /** "09:30", or empty when it doesn't matter. */
  time: string;
  note: string;
  /** Dollars per person. Null when they haven't said. */
  cost: number | null;
  link: string;
  address: string;
  unit: string;
  /** Set when it's one of our listings. */
  activityId?: string;
}
export interface TripDay { id: string; title: string; stops: TripStop[] }
export interface TripLine { id: string; text: string; done: boolean }
export interface TripData {
  days: TripDay[];
  /** Ideas that aren't on a day yet. */
  maybe: TripStop[];
  pack: TripLine[];
  todo: TripLine[];
  people: number;
  /** Dollars per person, as "800-1200" or "900+". Empty when they haven't said. */
  budget: string;
  notes: string;
}
export type TripList = "pack" | "todo";
export const MAYBE = "maybe";

export const LIMITS = { days: 30, stops: 25, maybe: 80, lines: 80, people: 50 };

export type TripOp =
  | { op: "set"; people?: number; budget?: string; notes?: string }
  | { op: "days"; count: number; ids: string[] }
  | { op: "addDay"; id: string; after?: string }
  | { op: "nameDay"; dayId: string; title: string }
  | { op: "moveDay"; dayId: string; by: 1 | -1 }
  | { op: "removeDay"; dayId: string }
  | { op: "addStop"; to: string; stop: Partial<TripStop> & { id: string }; at?: number }
  | { op: "editStop"; stopId: string; stop: Partial<TripStop> }
  | { op: "nudgeStop"; stopId: string; by: 1 | -1 }
  | { op: "moveStop"; stopId: string; to: string }
  | { op: "swapStop"; stopId: string; stop: Partial<TripStop> & { id: string } }
  | { op: "removeStop"; stopId: string }
  | { op: "addLine"; list: TripList; id: string; text: string }
  | { op: "editLine"; list: TripList; id: string; text?: string; done?: boolean }
  | { op: "removeLine"; list: TripList; id: string };

/** Something the person should be told, in words. */
export class TripError extends Error {}
const gone = () => new TripError("That was changed or removed by someone else. Here's the latest.");

const tidy = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const longText = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\r/g, "").trim().slice(0, max) : "");
const goodId = (v: unknown): string => {
  if (typeof v !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(v)) throw new TripError("Something went wrong. Try that again.");
  return v;
};
export const newTripId = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36);

/** Links as people type them. Only web addresses are kept. */
export function cleanLink(v: unknown): string {
  const s = typeof v === "string" ? v.trim().slice(0, 500) : "";
  if (!s) return "";
  const url = /^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/]*:\d/.test(s) ? s : `https://${s}`;
  return /^https?:\/\//i.test(url) && URL.canParse(url) && new URL(url).hostname.includes(".") ? url : "";
}
export function cleanCost(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n * 100) / 100, 1_000_000) : null;
}
export const cleanTripBudget = (v: unknown) => rangeText(readRange(v));
export const cleanPeople = (v: unknown) => Math.max(1, Math.min(LIMITS.people, Math.round(Number(v)) || 1));

/** Only what's safe to keep. `base` holds the values that weren't sent. */
export function cleanStop(v: Partial<TripStop>, base?: TripStop): TripStop {
  const has = (k: keyof TripStop) => v[k] !== undefined || !base;
  const kind = STOP_KINDS.includes(v.kind as TripStopKind) ? (v.kind as TripStopKind) : base?.kind ?? "do";
  const title = has("title") ? tidy(v.title, 140) : base!.title;
  if (!title) throw new TripError("Give it a name.");
  const activityId = "activityId" in v ? v.activityId : base?.activityId;
  return {
    id: base?.id ?? goodId(v.id),
    kind,
    title,
    time: has("time") ? (/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time ?? "") ? v.time! : "") : base!.time,
    note: has("note") ? longText(v.note, 500) : base!.note,
    cost: has("cost") ? cleanCost(v.cost) : base!.cost,
    link: has("link") ? cleanLink(v.link) : base!.link,
    address: has("address") ? tidy(v.address, 160) : base!.address,
    unit: has("unit") ? tidy(v.unit, 40) : base!.unit,
    ...(typeof activityId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(activityId) ? { activityId } : {}),
  };
}

const allStops = (t: TripData) => [...t.days.flatMap((d) => d.stops), ...t.maybe];
export function findStop(t: TripData, id: string): { stop: TripStop; in: string; at: number } | null {
  for (const d of t.days) {
    const at = d.stops.findIndex((s) => s.id === id);
    if (at >= 0) return { stop: d.stops[at], in: d.id, at };
  }
  const at = t.maybe.findIndex((s) => s.id === id);
  return at >= 0 ? { stop: t.maybe[at], in: MAYBE, at } : null;
}

const swap = <T,>(list: T[], i: number, by: number): T[] => {
  const j = i + (by < 0 ? -1 : 1);
  if (i < 0 || !list[j]) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};
const withList = (t: TripData, where: string, fn: (s: TripStop[]) => TripStop[]): TripData => {
  if (where === MAYBE) return { ...t, maybe: fn(t.maybe) };
  if (!t.days.some((d) => d.id === where)) throw gone();
  return { ...t, days: t.days.map((d) => (d.id === where ? { ...d, stops: fn(d.stops) } : d)) };
};
const without = (t: TripData, id: string): TripData => ({ ...t, maybe: t.maybe.filter((s) => s.id !== id), days: t.days.map((d) => (d.stops.some((s) => s.id === id) ? { ...d, stops: d.stops.filter((s) => s.id !== id) } : d)) });
function insert(t: TripData, where: string, stop: TripStop, at?: number): TripData {
  return withList(t, where, (list) => {
    if (list.length >= (where === MAYBE ? LIMITS.maybe : LIMITS.stops)) throw new TripError(where === MAYBE ? "Your ideas are full. Take a few off first." : "That day is full. Try another one.");
    // With a time, it goes before the first thing that starts later. Without one, at the end.
    const later = where !== MAYBE && stop.time ? list.findIndex((s) => s.time && s.time > stop.time) : -1;
    const i = Number.isInteger(at) ? Math.max(0, Math.min(at!, list.length)) : later >= 0 ? later : list.length;
    return [...list.slice(0, i), stop, ...list.slice(i)];
  });
}
/** A day that goes away leaves its stops in the ideas, so nothing is lost. */
function dropDay(t: TripData, id: string): TripData {
  const day = t.days.find((d) => d.id === id);
  if (!day) throw gone();
  if (t.maybe.length + day.stops.length > LIMITS.maybe) throw new TripError("Your ideas are full. Take a few off first.");
  return { ...t, days: t.days.filter((d) => d.id !== id), maybe: [...day.stops, ...t.maybe] };
}

/** The trip after one change. Never edits the trip it was given. */
export function applyOp(t: TripData, o: TripOp): TripData {
  switch (o.op) {
    case "set":
      return {
        ...t,
        people: o.people !== undefined ? cleanPeople(o.people) : t.people,
        budget: o.budget !== undefined ? cleanTripBudget(o.budget) : t.budget,
        notes: o.notes !== undefined ? longText(o.notes, 2000) : t.notes,
      };
    case "days": {
      const want = Math.max(1, Math.min(LIMITS.days, Math.round(Number(o.count)) || 1));
      let out = t;
      while (out.days.length > want) out = dropDay(out, out.days[out.days.length - 1].id);
      const ids = Array.isArray(o.ids) ? o.ids : [];
      for (let i = 0; out.days.length < want; i++) out = applyOp(out, { op: "addDay", id: ids[i] });
      return out;
    }
    case "addDay": {
      const id = goodId(o.id);
      if (id === MAYBE || t.days.some((d) => d.id === id)) return t;
      if (t.days.length >= LIMITS.days) throw new TripError(`A trip can have up to ${LIMITS.days} days.`);
      const i = o.after ? t.days.findIndex((d) => d.id === o.after) : -1;
      const at = i < 0 ? t.days.length : i + 1;
      return { ...t, days: [...t.days.slice(0, at), { id, title: "", stops: [] }, ...t.days.slice(at)] };
    }
    case "nameDay":
      if (!t.days.some((d) => d.id === o.dayId)) throw gone();
      return { ...t, days: t.days.map((d) => (d.id === o.dayId ? { ...d, title: tidy(o.title, 60) } : d)) };
    case "moveDay":
      if (!t.days.some((d) => d.id === o.dayId)) throw gone();
      return { ...t, days: swap(t.days, t.days.findIndex((d) => d.id === o.dayId), o.by) };
    case "removeDay":
      if (t.days.length <= 1) throw new TripError("A trip needs at least one day.");
      return dropDay(t, o.dayId);
    case "addStop": {
      const stop = cleanStop(o.stop);
      return allStops(t).some((s) => s.id === stop.id) ? t : insert(t, o.to, stop, o.at);
    }
    case "editStop": {
      const f = findStop(t, o.stopId);
      if (!f) throw gone();
      const next = cleanStop(o.stop ?? {}, f.stop);
      if (next.time && next.time !== f.stop.time && f.in !== MAYBE) return insert(without(t, next.id), f.in, next);
      return withList(t, f.in, (l) => l.map((s) => (s.id === next.id ? next : s)));
    }
    case "nudgeStop": {
      const f = findStop(t, o.stopId);
      if (!f) throw gone();
      return withList(t, f.in, (l) => swap(l, f.at, o.by));
    }
    case "moveStop": {
      const f = findStop(t, o.stopId);
      if (!f) throw gone();
      return f.in === o.to ? t : insert(without(t, f.stop.id), o.to, f.stop);
    }
    case "swapStop": {
      const f = findStop(t, o.stopId);
      if (!f) throw gone();
      const next = cleanStop({ ...o.stop, time: f.stop.time });
      if (f.stop.id === next.id) return t;
      // The one taken off waits in the ideas, in case they change their mind.
      return insert(insert(without(without(t, next.id), f.stop.id), f.in, next, f.at), MAYBE, f.stop, 0);
    }
    case "removeStop":
      return without(t, o.stopId);
    case "addLine": {
      const list = listOf(t, o.list);
      const text = tidy(o.text, 160);
      if (!text) throw new TripError("Type something first.");
      const id = goodId(o.id);
      if (list.some((l) => l.id === id)) return t;
      if (list.length >= LIMITS.lines) throw new TripError("That list is full.");
      return { ...t, [o.list]: [...list, { id, text, done: false }] };
    }
    case "editLine": {
      if (!listOf(t, o.list).some((l) => l.id === o.id)) throw gone();
      return { ...t, [o.list]: t[o.list].map((l) => (l.id === o.id ? { ...l, text: (o.text !== undefined && tidy(o.text, 160)) || l.text, done: typeof o.done === "boolean" ? o.done : l.done } : l)) };
    }
    case "removeLine":
      return { ...t, [o.list]: listOf(t, o.list).filter((l) => l.id !== o.id) };
    default:
      throw new TripError("Something went wrong. Try that again.");
  }
}
function listOf(t: TripData, list: TripList): TripLine[] {
  if (list !== "pack" && list !== "todo") throw new TripError("Something went wrong. Try that again.");
  return t[list];
}

/** What the days add up to for one person. Ideas that aren't on a day don't count. */
export function costOf(t: TripData): { each: number; priced: number; blank: number } {
  const stops = t.days.flatMap((d) => d.stops);
  const priced = stops.filter((s) => s.cost !== null);
  return { each: Math.round(priced.reduce((n, s) => n + s.cost!, 0) * 100) / 100, priced: priced.length, blank: stops.length - priced.length };
}
export const money = (n: number) => `$${n.toLocaleString("en-CA", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** "9:30 a.m." */
export function sayTime(t: string): string {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "a.m." : "p.m."}`;
}

/** A map search near the trip, for the places we don't list ourselves. */
export const mapSearch = (what: string, place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([what, place].filter(Boolean).join(" "))}`;

/** What the page gets. */
export interface TripPerson { id: string; username: string; name: string; avatarUrl?: string }
export interface Trip {
  id: string;
  title: string;
  place: string;
  startDate?: string;
  activityId?: string;
  data: TripData;
  owner: boolean;
  /** Changes with every save, so an old answer never replaces a newer one. */
  version: number;
  people: TripPerson[];
  ownerId: string;
  inviteCode: string;
}
/** Something we can suggest for a trip: a real place with its own page. */
export interface TripIdea { key: string; kind: TripStopKind; title: string; about: string; link: string; address: string; activityId?: string; photo?: string }
export const stopFromIdea = (i: TripIdea): Partial<TripStop> & { id: string } => ({ id: newTripId(), kind: i.kind, title: i.title, note: i.about, link: i.link, address: i.address, activityId: i.activityId });
const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/^the /, "").trim();
/** Whether a stop is already this place: "Kennedy Space Center day trip" is the Kennedy Space Center Visitor Complex. */
export function isSamePlace(s: Pick<TripStop, "title" | "link" | "activityId">, i: TripIdea): boolean {
  if (i.activityId ? s.activityId === i.activityId : !!i.link && s.link === i.link) return true;
  const start = plain(i.title).split(" ").slice(0, 3).join(" ");
  return start.length >= 3 && ` ${plain(s.title)} `.includes(` ${start} `);
}
/** Ideas that aren't on the trip already. */
export function freshIdeas(t: TripData, ideas: TripIdea[]): TripIdea[] {
  const have = allStops(t);
  return ideas.filter((i) => !have.some((s) => isSamePlace(s, i)));
}
