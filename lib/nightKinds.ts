// The words and shapes of a night out, shared by the server and the browser. No database here.
import type { Media, Profile } from "./types";

export const STOP_KINDS = ["food", "activity", "drinks", "dance", "sweet", "other"] as const;
export type StopKind = (typeof STOP_KINDS)[number];

export const STOP_LABELS: Record<StopKind, string> = {
  food: "Food", activity: "Something to do", drinks: "Drinks", dance: "Late night", sweet: "Something sweet", other: "Another stop",
};
/** Stops with this kind get suggestions. "Another stop" is whatever the group types or searches for. */
export const hasIdeas = (k: StopKind) => k !== "other";

export const VIBES = [
  { id: "dinner", label: "Dinner and drinks", hint: "Eat, then somewhere close for a drink", stops: ["food", "drinks"] },
  { id: "fun", label: "Do something fun", hint: "Bowling, comedy, a game or a show, then food", stops: ["activity", "food"] },
  { id: "big", label: "Big night out", hint: "Food, something to do, then out late", stops: ["food", "activity", "dance"] },
] as const satisfies readonly { id: string; label: string; hint: string; stops: readonly StopKind[] }[];
export type VibeId = (typeof VIBES)[number]["id"];

/** Half-hour times for a night, 4 pm to 2 am, as minutes from midnight (past midnight keeps counting). */
export const TIMES = Array.from({ length: 21 }, (_, i) => 16 * 60 + i * 30);
export function clock(min: number): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}
/** "7:30 pm" back to minutes from midnight. Early-morning times count as the end of the same night. */
export function minutesOf(text: string): number | null {
  const m = text.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i);
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12 || Number(m[2] ?? 0) > 59) return null;
  const v = ((Number(m[1]) % 12) + (m[3].toLowerCase() === "p" ? 12 : 0)) * 60 + Number(m[2] ?? 0);
  return v < 5 * 60 ? v + 24 * 60 : v;
}

/** The most stops one night can have. */
export const MAX_STOPS = 8;

/** "7:30 pm" as a time box wants it ("19:30"), and back. Empty means any time. */
export function toTimeInput(text: string): string {
  const v = minutesOf(text);
  return v === null ? "" : `${String(Math.floor(v / 60) % 24).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
}
export function fromTimeInput(v: string): string {
  const m = v.match(/^(\d{2}):(\d{2})/);
  return m ? clock(Number(m[1]) * 60 + Number(m[2])) : "";
}

/** The start time in an event's listing, from its time or its title: "Steve Patterson (7:30 pm)". */
export function startOf(...texts: string[]): string | undefined {
  for (const t of texts) {
    const m = t.match(/\b(\d{1,2}(?::\d{2})?)\s*([ap])\.?m\b/i);
    const at = m ? minutesOf(`${m[1]} ${m[2]}m`) : null;
    if (at !== null) return clock(at);
  }
  return undefined;
}

/**
 * Times for the final night. A show can't wait, so its stop takes the show's own time and the stops
 * around it move only as far as they must: an hour and a half before it, two hours after it.
 */
export function finalTimes(stops: { timeText: string; startsAt?: string }[]): string[] {
  const fixed = stops.map((s) => (s.startsAt ? minutesOf(s.startsAt) : null));
  const at = stops.map((s, i) => fixed[i] ?? minutesOf(s.timeText));
  if (fixed.every((f) => f === null)) return stops.map((s) => s.timeText);
  for (let i = at.length - 2; i >= 0; i--) if (fixed[i] === null && at[i] !== null && at[i + 1] !== null) at[i] = Math.min(at[i]!, at[i + 1]! - 90);
  for (let i = 1; i < at.length; i++) if (fixed[i] === null && at[i] !== null && at[i - 1] !== null) at[i] = Math.max(at[i]!, at[i - 1]! + (fixed[i - 1] !== null ? 120 : 60));
  return stops.map((s, i) => (at[i] === null ? s.timeText : clock(at[i]!)));
}

export interface StopOption {
  id: string;
  kind: "place" | "event" | "custom";
  refId?: string;
  title: string;
  /** What it is and where, e.g. "Vietnamese · Downtown". */
  sub: string;
  href?: string;
  media?: Media;
  lat?: number;
  lng?: number;
  address?: string;
  /** When an event starts ("7:30 pm"), if its listing says. */
  startsAt?: string;
  /** The friend who added it. Empty when Lively suggested it. */
  addedBy?: string;
  canRemove: boolean;
  votes: number;
  voters: Profile[];
  mine: boolean;
  /** The address of a spot someone typed in. Only sent to people who may see it. */
  own?: SpotAddress;
}
export interface SpotAddress {
  home: boolean;
  /** Missing when this person can't see it yet. */
  address?: string;
  unit?: string;
  detail?: string;
  /** This person added it, so they can change it and choose who sees it. */
  canEdit: boolean;
  /** For whoever added a home: people in the plan who need their yes, and whether they have it. */
  others: { username: string; name: string; shown: boolean }[];
}
export interface NightStop {
  id: string;
  kind: StopKind;
  /** The name the group gave it, or what kind of stop it is. */
  label: string;
  note: string;
  timeText: string;
  options: StopOption[];
  /** The spot that wins right now: the one that was picked, or the most votes. */
  leadId?: string;
  picked: boolean;
  /** Someone with only the link: a spot a friend typed in is on this stop, and we don't say which. */
  private?: boolean;
}
export interface NightChoice { optionId: string; date: string; votes: number; voters: Profile[]; mine: boolean }
export interface Night {
  stops: NightStop[];
  /** The nights being voted on. Empty when the day is already set. */
  nights: NightChoice[];
  settled: boolean;
  /** Stops can be named and spots can have an address. False until supabase/041 has run. */
  custom: boolean;
  /** How many people have voted on anything. */
  voted: number;
}

/** An idea that can be added to a stop. */
export interface SpotIdea { kind: "place" | "event"; id: string; title: string; sub: string; media?: Media; near?: string }
export interface Area { id: string; label: string; lat: number; lng: number }

/** Straight-line distance turned into something you'd say out loud. Streets add about a third. */
export function hop(km: number): string {
  const real = km * 1.3;
  if (real < 0.08) return "Right there";
  if (real <= 1.8) return `About ${Math.max(1, Math.round((real / 4.8) * 60))} min walk`;
  return `About ${real < 10 ? real.toFixed(1) : Math.round(real)} km away`;
}

/** What the plan comes to so far: the leading spot at each stop. */
export const leads = (n: Pick<Night, "stops">) => n.stops.map((s) => ({ stop: s, option: s.options.find((o) => o.id === s.leadId) }));

/** A calendar entry for the whole night, in local time, with every stop in the notes. */
export function nightCalendar(title: string, date: string, n: Pick<Night, "stops">, url: string): string {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
  const list = leads(n).filter((x) => x.option);
  const times = list.map((x) => minutesOf(x.stop.timeText)).filter((x): x is number => x !== null);
  const at = (min: number) => {
    const d = new Date(`${date}T00:00:00Z`);
    d.setUTCMinutes(min);
    return d.toISOString().replace(/[-:]/g, "").slice(0, 15);
  };
  const day = date.replace(/-/g, "");
  const when = times.length ? [`DTSTART:${at(Math.min(...times))}`, `DTEND:${at(Math.max(...times) + 120)}`] : [`DTSTART;VALUE=DATE:${day}`];
  const where = list[0]?.option?.address ?? list[0]?.option?.title ?? "";
  const notes = [...list.map((x) => [[x.stop.timeText, x.option!.title, x.option!.address].filter(Boolean).join(", "), x.option!.own?.detail, x.stop.note].filter(Boolean).join(". ")), url].join("\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lively//EN", "BEGIN:VEVENT", `UID:${day}-${url.split("/").pop()}@lively`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    ...when, `SUMMARY:${esc(title)}`, ...(where ? [`LOCATION:${esc(where)}`] : []), `DESCRIPTION:${esc(notes)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
