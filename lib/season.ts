import type { Activity } from "./types";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const SEASONS: Record<string, number[]> = { spring: [2, 3, 4, 5], summer: [5, 6, 7, 8], fall: [8, 9, 10], winter: [11, 0, 1, 2] };

const SEASON_WORDS = Object.keys(SEASONS).map((s) => [s, new RegExp(`\\b${s}\\b`)] as const);

/** False when a listing says it runs at another time of year ("Late Aug–Nov", "summer evenings"). Month is 0 to 11. */
export function inSeason(a: Pick<Activity, "timeText" | "tags"> & Partial<Pick<Activity, "title" | "placeKind">>, month: number): boolean {
  const t = (a.timeText ?? "").toLowerCase();
  const range = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(?:-|–|to)\s*(?:the )?(?:early |mid |late )?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  if (range) {
    const from = MONTHS.indexOf(range[1]), to = MONTHS.indexOf(range[2]);
    return from <= to ? month >= from && month <= to : month >= from || month <= to;
  }
  // One month on its own: "Late July". Only at the start, so "Dec 25 closed" in opening hours doesn't count.
  const one = t.match(/^(?:early |mid[- ]|late )?(january|february|march|april|may|june|july|august|september|october|november|december)\b/);
  if (one) return MONTHS.indexOf(one[1].slice(0, 3)) === month;
  const named = SEASON_WORDS.filter(([, word]) => word.test(t)).map(([s]) => s);
  if (named.length) return named.some((s) => SEASONS[s].includes(month));
  if (a.tags.some((x) => ["winter", "skiing", "snowboarding"].includes(x))) return SEASONS.winter.includes(month);
  // Nobody wants a canoe or an outdoor court as their first plan in January.
  const warm = a.placeKind === "court" || /\b(camping|fishing|kayak|canoe|paddle|paddling|paddleboard|beach|splash pad|disc golf|outdoor pool)/i.test(`${a.title ?? ""} ${a.tags.join(" ")}`);
  if (warm && !a.tags.includes("indoor")) return month >= 4 && month <= 9;
  return true;
}
