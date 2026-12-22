import type { Entry, Week } from "./types";

/** Weeks for a gym-style plan: `rotation` repeats week by week, `phases` says how many weeks each phase lasts. */
export function lift(weeks: number, rotation: Entry[][], phases: number[], notes: Record<number, string> = {}): Week[] {
  const ends = phases.map((_, i) => phases.slice(0, i + 1).reduce((a, b) => a + b, 0));
  if (ends[ends.length - 1] !== weeks) throw new Error("Program phases don't add up to its weeks");
  return Array.from({ length: weeks }, (_, i) => {
    const phase = ends.findIndex((e) => i < e);
    return { phase, focus: notes[i + 1] ?? "", days: rotation[i % rotation.length] };
  });
}
/** Weeks written out by hand: [phase, focus, ...days]. A day is [title, detail] or a session id. */
export function byHand(rows: [number, string, ...(string | [string, string])[]][]): Week[] {
  return rows.map(([phase, focus, ...days]) => ({ phase, focus, days: days.map((d) => (typeof d === "string" ? d : { title: d[0], detail: d[1] })) }));
}
