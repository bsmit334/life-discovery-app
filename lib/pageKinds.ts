// Business page sections: what kinds there are, and the date and schedule helpers. Safe in the browser and on the server.
import { addDays } from "./dates";

export const SECTION_KINDS = ["schedule", "events", "products", "featured"] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

export const KIND_INFO: Record<SectionKind, { label: string; hint: string; one: string; add: string; dated: boolean; link: string; titleHint: string }> = {
  schedule: { label: "Schedule", hint: "Games, classes or anything on set dates. People can follow it, invite friends to one, or send it to a chat.", one: "game or date", add: "Add a date", dated: true, link: "Tickets", titleHint: "e.g. vs Rangers, or Beginner skate" },
  events: { label: "Events", hint: "One-off things you're putting on, with a photo, date and link.", one: "event", add: "Add an event", dated: true, link: "Details and tickets", titleHint: "e.g. Fan day" },
  products: { label: "Products", hint: "What you sell, with a photo, price and link to buy it on your own site.", one: "product", add: "Add a product", dated: false, link: "Buy on their site", titleHint: "e.g. Home jersey" },
  featured: { label: "Featured", hint: "Anything you want people to see first: a new menu, tryouts, a sign-up page.", one: "item", add: "Add an item", dated: false, link: "Learn more", titleHint: "e.g. Spring tryouts are open" },
};

export const MAX_SECTIONS = 8;
export const MAX_ITEMS = 200;

export interface PageItem {
  id: string;
  sectionId: string;
  title: string;
  detail: string;
  url?: string;
  priceText: string;
  imageUrl?: string;
  date?: string; // YYYY-MM-DD
  startTime?: string; // HH:MM, 24-hour, city time
  endTime?: string;
  venue: string;
  activityId?: string; // when the venue is a place on Lively
  side?: "home" | "away";
  result: string;
  status: "published" | "cancelled" | "hidden";
}
export interface PageSection {
  id: string;
  kind: SectionKind;
  title: string;
  status: "published" | "hidden";
  items: PageItem[];
  followers: number;
  following: boolean;
}

/** "7:30 pm" from "19:30". */
export function timeLabel(t?: string): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}
export const timeRange = (i: Pick<PageItem, "startTime" | "endTime">) => (i.startTime ? timeLabel(i.startTime) + (i.endTime ? ` to ${timeLabel(i.endTime)}` : "") : "");
export const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-CA", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
export const whenLabel = (i: Pick<PageItem, "date" | "startTime" | "endTime">) => [i.date && dayLabel(i.date), timeRange(i)].filter(Boolean).join(" · ");

/** Soonest first; what's over goes separately, latest first. */
export function splitDates(items: PageItem[], today: string) {
  const key = (i: PageItem) => `${i.date ?? "9999"} ${i.startTime ?? "99"}`;
  const sorted = [...items].sort((a, b) => key(a).localeCompare(key(b)));
  return { upcoming: sorted.filter((i) => !i.date || i.date >= today), past: sorted.filter((i) => i.date && i.date < today).reverse() };
}

// ---------- pasting a whole schedule ----------

export interface ParsedLine { line: string; item?: { title: string; date: string; startTime?: string; endTime?: string; venue: string; side?: "home" | "away" }; problem?: string }

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const pad = (n: number) => String(n).padStart(2, "0");

/** A real calendar date, or null (Feb 30 is not one). */
export function makeDate(y: number, m: number, d: number): string | null {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
}
/** With no year written, a season runs forward: pick the year that lands between two months ago and ten months ahead. */
function guessYear(m: number, d: number, today: string): string | null {
  const y = Number(today.slice(0, 4));
  const from = addDays(today, -60);
  for (const c of [y - 1, y, y + 1]) {
    const x = makeDate(c, m, d);
    if (x && x >= from) return x;
  }
  return null;
}

function to24(h: string, m: string | undefined, half: string | undefined): string | null {
  let n = Number(h);
  const min = Number(m ?? 0);
  if (n > 23 || min > 59) return null;
  if (half) {
    if (n < 1 || n > 12) return null;
    n = (n % 12) + (half[0].toLowerCase() === "p" ? 12 : 0);
  } else if (n >= 1 && n <= 8 && h.length === 1) n += 12; // "7:30" on a schedule is the evening; "07:30" isn't
  return `${pad(n)}:${pad(min)}`;
}

/** Read one schedule per line, such as "Sat Jan 9, 7:30 pm, vs Rangers, Thompson Arena". Nothing is saved from here: people check it first. */
export function parseSchedule(text: string, today: string): ParsedLine[] {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, MAX_ITEMS).map((line): ParsedLine => {
    let rest = line;
    let date: string | null = null;
    const take = (re: RegExp, fn: (m: RegExpMatchArray) => string | null) => {
      const m = date ? null : rest.match(re);
      if (!m) return;
      date = fn(m);
      if (date) rest = rest.replace(m[0], " , ");
    };
    take(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/, (m) => makeDate(+m[1], +m[2], +m[3]));
    take(new RegExp(`\\b${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d|:|\\s*[ap]\\.?m)(?:,?\\s+(20\\d{2})\\b)?`, "i"), (m) => {
      const mo = MONTHS.indexOf(m[1].toLowerCase()) + 1;
      return m[3] ? makeDate(+m[3], mo, +m[2]) : guessYear(mo, +m[2], today);
    });
    take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]+${MON}(?:,?[\\s-]+(20\\d{2})\\b)?`, "i"), (m) => {
      const mo = MONTHS.indexOf(m[2].toLowerCase()) + 1;
      return m[3] ? makeDate(+m[3], mo, +m[1]) : guessYear(mo, +m[1], today);
    });
    take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/, (m) => {
      const [mo, d] = +m[1] > 12 ? [+m[2], +m[1]] : [+m[1], +m[2]];
      return m[3] ? makeDate(+m[3] < 100 ? 2000 + +m[3] : +m[3], mo, d) : guessYear(mo, d, today);
    });
    if (!date) return { line, problem: "No date found" };

    let startTime: string | undefined;
    let endTime: string | undefined;
    const T = "(\\d{1,2})(?::(\\d{2}))?\\s*([ap]\\.?m\\b\\.?)?";
    const range = rest.match(new RegExp(`\\b${T}\\s*(?:-|–|to)\\s*${T}(?![\\d])`, "i"));
    const hasClock = (m: RegExpMatchArray, i: number) => m[i + 1] !== undefined || m[i + 2] !== undefined;
    if (range && (hasClock(range, 1) || hasClock(range, 4))) {
      startTime = to24(range[1], range[2], range[3] ?? range[6]) ?? undefined;
      endTime = to24(range[4], range[5], range[6]) ?? undefined;
      // "11 - 1 pm" starts in the morning.
      if (startTime && endTime && startTime > endTime && !range[3]) startTime = to24(range[1].padStart(2, "0"), range[2], "am") ?? undefined;
      rest = rest.replace(range[0], " , ");
    } else {
      const one = rest.match(/\b(\d{1,2}):(\d{2})\s*([ap]\.?m\b\.?)?/i) ?? rest.match(/\b(\d{1,2})()\s*([ap]\.?m\b\.?)/i);
      if (one) {
        startTime = to24(one[1], one[2] || undefined, one[3]) ?? undefined;
        rest = rest.replace(one[0], " , ");
      }
    }
    let side: "home" | "away" | undefined;
    const parts = rest
      .replace(/\b(?:mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun)(?:day|nesday|rsday|urday|sday)?\b\.?(?=\s*,|\s*$|\s+,)/gi, " ")
      .split(/[,;\t|]|\s[-–]\s/).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => /[\p{L}\p{N}]/u.test(p))
      .filter((p) => {
        const m = p.match(/^\(?(home|away)\)?$/i);
        if (m) side = m[1].toLowerCase() as "home" | "away";
        return !m;
      });
    let title = parts.shift() ?? "";
    const tagged = title.match(/\s*\((home|away)\)$/i);
    if (tagged) { side = tagged[1].toLowerCase() as "home" | "away"; title = title.slice(0, -tagged[0].length); }
    if (/^@\s*/.test(title)) { side ??= "away"; title = title.replace(/^@\s*/, "at "); }
    if (!title) return { line, problem: "No name or opponent found" };
    return { line, item: { title: title.slice(0, 100), date, startTime, endTime, venue: parts.join(", ").slice(0, 120), side } };
  });
}

// ---------- calendar files ----------

/** A city time as UTC, so calendars anywhere show the right hour, before and after the clocks change. */
export function cityTimeToUtc(date: string, time: string, tz = "America/Toronto"): Date {
  const guess = new Date(`${date}T${time}:00Z`);
  const offset = (at: Date) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(at).map((x) => [x.type, x.value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`) - at.getTime();
  };
  const first = new Date(guess.getTime() - offset(guess));
  return new Date(guess.getTime() - offset(first));
}

export const stamp = (d: Date) => `${d.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
export const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
/** Calendar lines may be 75 bytes at most; longer ones continue on the next line. */
export function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let n = 0;
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length;
    if (n + b > 73) { out.push(cur); cur = ""; n = 0; }
    cur += ch;
    n += b;
  }
  return [...out, cur].join("\r\n ");
}

export function calendarFile(name: string, owner: string, items: PageItem[], linkFor: (i: PageItem) => string, at = new Date()): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lively//Schedules//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(name)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"];
  for (const i of items) {
    if (!i.date || i.status === "hidden") continue;
    lines.push("BEGIN:VEVENT", `UID:${i.id}@lively`, `DTSTAMP:${stamp(at)}`);
    if (i.startTime) {
      const start = cityTimeToUtc(i.date, i.startTime);
      const end = i.endTime ? cityTimeToUtc(i.endTime > i.startTime ? i.date : addDays(i.date, 1), i.endTime) : null;
      lines.push(`DTSTART:${stamp(start)}`, end ? `DTEND:${stamp(end)}` : "DURATION:PT2H");
    } else lines.push(`DTSTART;VALUE=DATE:${i.date.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${addDays(i.date, 1).replace(/-/g, "")}`);
    lines.push(`SUMMARY:${esc(`${i.status === "cancelled" ? "Cancelled: " : ""}${owner}: ${i.title}`)}`);
    if (i.venue) lines.push(`LOCATION:${esc(i.venue)}`);
    if (i.detail) lines.push(`DESCRIPTION:${esc(i.detail)}`);
    lines.push(`URL:${linkFor(i)}`, `STATUS:${i.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`, "END:VEVENT");
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n");
}
