import { todayIn } from "./cities";

// Dates people pick (plans, countdowns) are days in the city, not in the server's time zone.
// The server runs on UTC, so counting from its clock was a day off for part of every day.

/** Today (YYYY-MM-DD) where Lively is. Safe on the server and in the browser. */
export const cityToday = (now = new Date()) => todayIn("london", now);

/** Today in SQL. The database runs on UTC, so its own `current_date` turns over at 7 or 8 in the evening here. */
export const TODAY_SQL = "(now() at time zone 'America/Toronto')::date";

/** Whole days from today until a YYYY-MM-DD date: 0 today, 1 tomorrow, negative once it has passed. */
export function daysUntil(date: string, now = new Date()): number {
  const at = (d: string) => Date.parse(`${d}T12:00:00Z`);
  return Math.round((at(date) - at(cityToday(now))) / 86400000);
}

/** The date n days after a YYYY-MM-DD date. */
export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" }) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return d.toLocaleDateString("en-CA", opts);
}
