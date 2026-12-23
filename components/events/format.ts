// Small date helpers for What's on (dates are YYYY-MM-DD in London time).
export function dateLabel(startsOn: string, endsOn?: string): string {
  const f = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", opts);
  if (!endsOn || endsOn === startsOn) return f(startsOn, { weekday: "short", month: "short", day: "numeric" });
  return `${f(startsOn, { month: "short", day: "numeric" })} – ${f(endsOn, { month: "short", day: "numeric" })}`;
}
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Friday to Sunday of this weekend (from today on, if it's already the weekend). */
export function weekendRange(today: string): [string, string] {
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 Sun .. 6 Sat
  if (dow === 0) return [today, today];
  if (dow === 6) return [today, addDays(today, 1)];
  const fri = addDays(today, 5 - dow);
  return [fri, addDays(fri, 2)];
}
export function monthLabel(day: string): string {
  return new Date(`${day}T12:00:00`).toLocaleDateString("en-CA", { month: "long", year: "numeric" });
}
export const KIND_LABEL = { event: "Event", promotion: "Promotion", class: "Class" } as const;
export const SOURCE_LABEL = { curated: "Researched listing", feed: "Official feed", member: "Posted by a member" } as const;

/** "Saturday, January 3, 2027", or "Thursday, Jan 15 to Saturday, Jan 17, 2027" for a run. */
export function longDateLabel(startsOn: string, endsOn?: string): string {
  const f = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", opts);
  if (!endsOn || endsOn === startsOn) return f(startsOn, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return `${f(startsOn, { weekday: "short", month: "short", day: "numeric" })} to ${f(endsOn, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}`;
}

/** A plain description built only from the listing's own facts, for events without a written one. */
export function factualDescription(e: { title: string; venue: string; startsOn: string; endsOn?: string; timeText: string }, city: string): string {
  const where = e.venue ? ` at ${e.venue}` : "";
  const when = e.endsOn && e.endsOn !== e.startsOn ? `runs ${longDateLabel(e.startsOn, e.endsOn)}` : `is on ${longDateLabel(e.startsOn)}${e.timeText ? ` at ${e.timeText}` : ""}`;
  return `${e.title}${where} in ${city} ${when}. Open the official page for the full lineup, prices and tickets.`;
}

/** An .ics calendar file for one event (all-day, since most listings don't give a reliable time). */
export function icsFor(e: { id: string; title: string; venue: string; address?: string; startsOn: string; endsOn?: string; url?: string; timeText: string }, city: string): string {
  const d = (day: string) => day.replace(/-/g, "");
  const end = addDays(e.endsOn ?? e.startsOn, 1);
  const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\n/g, "\\n");
  const desc = [e.timeText && `Time: ${e.timeText}`, e.url].filter(Boolean).join("\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lively//What's on//EN", "BEGIN:VEVENT",
    `UID:${e.id}@lively`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d(e.startsOn)}`, `DTEND;VALUE=DATE:${d(end)}`,
    `SUMMARY:${esc(e.title)}`, `LOCATION:${esc([e.venue, e.address, /, ON\b/.test(e.address ?? "") ? "" : city].filter(Boolean).join(", "))}`,
    desc && `DESCRIPTION:${esc(desc)}`, e.url && `URL:${e.url}`,
    "END:VEVENT", "END:VCALENDAR",
  ].filter(Boolean).join("\r\n");
}
