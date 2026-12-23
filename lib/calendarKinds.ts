// Calendar entries: reading times people typed, writing calendar files, and links that open Google or Outlook
// with everything filled in. No database here, so the browser uses it too. lib/calendar.ts collects someone's plans.
import type { Booking } from "./boardPieces";
import { CITIES, cityOfId, DEFAULT_CITY } from "./cities";
import { addDays } from "./dates";
import { leads, minutesOf, type Night } from "./nightKinds";
import { looksLikeAddress, looksLikeHome } from "./ownPlace";
import { cityTimeToUtc, esc, fold, stamp } from "./pageKinds";

export interface CalendarEntry {
  /** Stays the same when the plan changes, so calendars move the entry instead of adding another. */
  uid: string;
  title: string;
  date: string;
  /** The last day, when it runs over more than one. */
  lastDate?: string;
  /** Minutes from midnight in the city. Past 24 hours means after midnight. Left out for the whole day. */
  start?: number;
  end?: number;
  /** Public places only. A home address never goes in a calendar. */
  place?: string;
  notes?: string[];
  /** A page on Lively, starting with a slash. */
  path: string;
  maybe?: boolean;
}

/** What someone can leave out of their calendar. */
export const INCLUDES = [
  { key: "maybe", label: "Plans and events you marked maybe", on: true },
  { key: "trips", label: "Trips", on: true },
  { key: "board", label: "Life Board days and bookings", on: true },
  { key: "schedules", label: "Games and dates from schedules you follow", on: false },
] as const;
export type IncludeKey = (typeof INCLUDES)[number]["key"];
export type Include = Record<IncludeKey, boolean>;
export const cleanInclude = (v: unknown): Include => {
  const given = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(INCLUDES.map((i) => [i.key, typeof given[i.key] === "boolean" ? given[i.key] : i.on])) as Include;
};

export type Reader = "apple" | "google" | "outlook" | "other";
export const READER_NAMES: Record<Reader, string> = { apple: "Apple Calendar", google: "Google Calendar", outlook: "Outlook", other: "Your calendar app" };
/** Which calendar is asking, from how it introduces itself. */
export function readerOf(agent: string): Reader | null {
  if (/google-calendar/i.test(agent)) return "google";
  if (/microsoft|outlook|exchange|office/i.test(agent)) return "outlook";
  if (/dataaccessd|CalendarAgent|remindd|calaccessd|(macOS|iOS|iPadOS|Mac OS X)\/[\d.]+.*(Calendar|\(\w+\))/i.test(agent)) return "apple";
  // Someone opening the address in a browser isn't a calendar.
  return !agent || /mozilla|curl|bot|preview/i.test(agent) ? null : "other";
}

const CLOCK = String.raw`(\d{1,2})(?::([0-5]\d))?\s*([ap])?\.?(?:m\b\.?)?`;
const RANGE = new RegExp(String.raw`\b${CLOCK}\s*(?:-|–|—|to|until|till)\s*(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\b`, "i");
const ONE = /\b(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\b/i;
const H24 = /\b([01]?\d|2[0-3]):([0-5]\d)\b/;
const at = (h: string, m: string | undefined, half: string) => (Number(h) < 1 || Number(h) > 12 ? null : ((Number(h) % 12) + (half.toLowerCase() === "p" ? 12 : 0)) * 60 + Number(m ?? 0));

/** "7 pm", "7:30-10 pm", "doors at 19:00". Nothing when it could be read two ways, like "7:30". */
export function timesIn(text: string): { start: number; end?: number } | null {
  const r = text.match(RANGE);
  const one = text.match(ONE);
  if (r && (r.index ?? 0) <= (one?.index ?? 0)) {
    const end = at(r[4], r[5], r[6]);
    let start = at(r[1], r[2], r[3] ?? r[6]);
    // "11-2 pm" starts in the morning.
    if (start !== null && end !== null && !r[3] && start >= end) start = at(r[1], r[2], r[6].toLowerCase() === "p" ? "a" : "p");
    if (start !== null && end !== null) return late({ start, end: end > start ? end : end + 1440 });
  }
  if (one) {
    const start = at(one[1], one[2], one[3]);
    return start === null ? null : late({ start });
  }
  const h = text.match(H24);
  return h && (Number(h[1]) >= 13 || h[1].startsWith("0")) ? late({ start: Number(h[1]) * 60 + Number(h[2]) }) : null;
}
/** 1 am on Friday's plan is the end of Friday night. */
const late = (t: { start: number; end?: number }) => (t.start < 5 * 60 ? { start: t.start + 1440, ...(t.end !== undefined ? { end: t.end + 1440 } : {}) } : t);

const moment = (date: string, min: number) => {
  const m = min % 1440;
  return cityTimeToUtc(addDays(date, Math.floor(min / 1440)), `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
};
const flat = (d: string) => d.replace(/-/g, "");
/** Two hours when nobody said how long. */
const span = (e: CalendarEntry) => (e.start === undefined ? null : [moment(e.date, e.start), moment(e.date, e.end ?? e.start + 120)] as const);
const about = (e: CalendarEntry, site: string) => [...(e.notes ?? []), `Open in Lively: ${site}${e.path}`].join("\n");

/** A calendar file. With a name it's a calendar that apps keep reading; without, entries to add once. */
export function calendarText(entries: CalendarEntry[], site: string, name?: string, now = new Date()): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lively//Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  if (name) lines.push(`X-WR-CALNAME:${esc(name)}`, "X-WR-TIMEZONE:America/Toronto", "X-APPLE-CALENDAR-COLOR:#164A3A", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H");
  for (const e of entries) {
    const t = span(e);
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@lively`, `DTSTAMP:${stamp(now)}`,
      ...(t ? [`DTSTART:${stamp(t[0])}`, `DTEND:${stamp(t[1])}`] : [`DTSTART;VALUE=DATE:${flat(e.date)}`, `DTEND;VALUE=DATE:${flat(addDays(e.lastDate ?? e.date, 1))}`, "TRANSP:TRANSPARENT"]),
      `SUMMARY:${esc(e.maybe ? `Maybe: ${e.title}` : e.title)}`);
    if (e.place) lines.push(`LOCATION:${esc(e.place)}`);
    lines.push(`DESCRIPTION:${esc(about(e, site))}`, `URL:${site}${e.path}`, `STATUS:${e.maybe ? "TENTATIVE" : "CONFIRMED"}`, "END:VEVENT");
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n");
}

// ---------- entries from what people have on Lively ----------

const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(", ") || undefined;
/** A run longer than this goes on one day only, so a two-month exhibit doesn't fill the calendar. */
const LONG_RUN = 4;

export function eventEntry(e: { id: string; title: string; startsOn: string; endsOn?: string; timeText: string; venue: string; address?: string }, answeredOn?: string): CalendarEntry {
  const base = { uid: `event-${e.id}`, path: `/events/${e.id}`, place: join(e.venue, e.address, /, ON\b/.test(e.address ?? "") ? "" : cityName(e.id)) };
  const last = e.endsOn && e.endsOn > e.startsOn ? e.endsOn : undefined;
  const notes = e.timeText ? [`Time: ${e.timeText}`] : [];
  if (!last) return { ...base, title: e.title, date: e.startsOn, ...timesIn(e.timeText), notes };
  if (last <= addDays(e.startsOn, LONG_RUN - 1)) return { ...base, title: e.title, date: e.startsOn, lastDate: last, notes };
  // Already on when they answered: that day, not the opening weeks ago.
  const date = answeredOn && answeredOn > e.startsOn && answeredOn <= last ? answeredOn : e.startsOn;
  return { ...base, title: `${e.title} (on until ${new Date(`${last}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" })})`, date, notes };
}
const cityName = (id: string) => { const c = cityOfId(id); return `${CITIES[c === "any" ? DEFAULT_CITY : c].name}, ON`; };

/** Booked travel happens in other time zones, so these keep their hour in the title. */
const AWAY = new Set<Booking["type"]>(["hotel", "flight", "train", "car"]);
export function bookingEntry(id: string, b: Booking): CalendarEntry | null {
  if (!b.start) return null;
  const at = b.time ? Number(b.time.slice(0, 2)) * 60 + Number(b.time.slice(3)) : undefined;
  const whole = AWAY.has(b.type) || !!b.end;
  const hour = at === undefined ? "" : `, ${Math.floor(at / 60) % 12 || 12}${at % 60 ? `:${b.time.slice(3)}` : ""} ${at < 720 ? "am" : "pm"}`;
  return {
    uid: `booking-${id}`, title: `${b.title}${whole ? hour : ""}`, date: b.start, lastDate: b.end ?? undefined, ...(!whole && at !== undefined ? { start: at } : {}),
    place: b.place && !looksLikeHome(b.place) ? b.place : undefined, path: "/board",
  };
}

export type NightParts = Pick<CalendarEntry, "start" | "end" | "place" | "notes"> & { about?: string[] };
/** The times, spots and first public place of a plan with stops. A home shows as its kind of stop, never by name or address. */
export function nightParts(n: Pick<Night, "stops" | "settled">): NightParts {
  const times = n.stops.map((s) => minutesOf(s.timeText)).filter((t): t is number => t !== null);
  const spots = leads(n).filter((x) => x.option && (n.settled || x.stop.picked)).map(({ stop, option }) => {
    const o = option!;
    const home = o.kind === "custom" && (o.own ? o.own.home : looksLikeHome(o.title) || looksLikeAddress(o.title));
    return { text: join(stop.timeText, home ? stop.label : o.title)!, at: home ? undefined : join(o.title, o.address), ref: o.refId };
  });
  return {
    ...(times.length ? { start: Math.min(...times), end: Math.max(...times) + 120 } : {}),
    place: spots.find((s) => s.at)?.at,
    notes: spots.length ? spots.map((s) => s.text) : n.stops.length ? ["Spots aren't picked yet."] : [],
    about: spots.flatMap((s) => (s.ref ? [s.ref] : [])),
  };
}

// ---------- one entry, added by hand ----------

export function googleLink(e: CalendarEntry, site: string): string {
  const t = span(e);
  const dates = t ? t.map(stamp).join("/") : `${flat(e.date)}/${flat(addDays(e.lastDate ?? e.date, 1))}`;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: e.title, dates, details: about(e, site), ...(e.place ? { location: e.place } : {}) })}`;
}
export function outlookLink(e: CalendarEntry, site: string): string {
  const t = span(e);
  const when: Record<string, string> = t ? { startdt: t[0].toISOString(), enddt: t[1].toISOString() } : { startdt: e.date, enddt: addDays(e.lastDate ?? e.date, 1), allday: "true" };
  return `https://outlook.live.com/calendar/0/deeplink/compose?${new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: e.title, ...when, body: about(e, site), ...(e.place ? { location: e.place } : {}) })}`;
}

/** The address of a calendar file holding one entry, which phones open with their own "Add to calendar" screen. */
export function fileLink(e: CalendarEntry): string {
  const q: Record<string, string> = { id: e.uid, title: e.title, date: e.date, path: e.path };
  if (e.lastDate) q.last = e.lastDate;
  if (e.start !== undefined) q.start = String(e.start);
  if (e.end !== undefined) q.end = String(e.end);
  if (e.place) q.place = e.place;
  return `/calendar/add.ics?${new URLSearchParams(q)}`;
}
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (v: string | null): v is string => !!v && DAY.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
/** Reads fileLink's address back. Null when it isn't one of ours. */
export function entryFrom(q: URLSearchParams): CalendarEntry | null {
  const line = (k: string, max: number) => (q.get(k) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const min = (k: string) => { const n = Number(q.get(k)); return q.get(k) && Number.isInteger(n) && n >= 0 && n <= 3 * 1440 ? n : undefined; };
  const title = line("title", 160), date = q.get("date"), last = q.get("last"), path = line("path", 200);
  if (!title || !isDay(date)) return null;
  const start = min("start"), end = min("end");
  return {
    uid: line("id", 80).replace(/[^\w-]/g, "") || `lively-${date}`, title, date,
    ...(isDay(last) && last > date ? { lastDate: last } : {}),
    ...(start !== undefined ? { start, ...(end !== undefined && end > start ? { end } : {}) } : {}),
    ...(line("place", 200) ? { place: line("place", 200) } : {}),
    path: /^\/[\w][\w/?=&.%-]*$/.test(path) ? path : "/home",
  };
}

// ---------- connecting ----------

/** The links that make each calendar follow a feed. `feed` is its https address. */
export function connectLinks(feed: string) {
  const webcal = feed.replace(/^https?:/, "webcal:");
  const outlook = (host: string) => `https://${host}/calendar/0/addfromweb?${new URLSearchParams({ url: feed, name: "Lively" })}`;
  return { apple: webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`, outlook: outlook("outlook.live.com"), work: outlook("outlook.office.com") };
}

/** "7 pm", "7 to 10 pm", "All day" for the list on Lively. */
export function whenText(e: Pick<CalendarEntry, "start" | "end" | "lastDate" | "date">): string {
  const say = (min: number) => { const h = Math.floor(min / 60) % 24, m = min % 60; return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`; };
  if (e.start === undefined) return e.lastDate && e.lastDate !== e.date ? "Several days" : "All day";
  return e.end === undefined ? say(e.start) : `${say(e.start)} to ${say(e.end)}`;
}
