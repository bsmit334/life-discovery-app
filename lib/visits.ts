// Telling one visit from the next, and how much an idea steps back once it has been shown. Pure: see lib/freshness.ts.

/** Away this long and it's a new visit. */
export const VISIT_GAP_MS = 30 * 60_000;
/**
 * When this visit began, from the times things were shown (newest first): walk back until a gap of half an hour.
 * Someone just arriving has nothing recent, so their visit begins now.
 */
export function visitStart(times: number[], now: number): number {
  let start = now;
  for (const t of times) {
    if (start - t > VISIT_GAP_MS) break;
    start = Math.min(start, t);
  }
  return start;
}

const STEP_BACK = 1.5, HALF_DAYS = 4;
/** What an idea loses for having been shown on an earlier visit. It wears off, so good ones come round again. */
export const stepBack = (shownAt: number | undefined, now: number) => (shownAt ? STEP_BACK * 0.5 ** (Math.max(0, now - shownAt) / 864e5 / HALF_DAYS) : 0);
