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
