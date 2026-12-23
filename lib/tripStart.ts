// The first draft of a trip: our own day-by-day guide, taken apart into stops people can move, change or remove.
import { extrasFor } from "./tripExtras";
import { daysIn } from "./ownRange";
import type { BigTrip, Guide } from "./guides/types";
import type { TripMeta } from "./trips";
import { applyOp, isSamePlace, cleanLink, cleanPeople, cleanStop, cleanTripBudget, LIMITS, newTripId, type TripData, type TripDay, type TripLine, type TripStop, type TripStopKind } from "./tripPlan";

export const emptyTrip = (days = 1): TripData => ({
  days: Array.from({ length: Math.max(1, Math.min(LIMITS.days, days)) }, () => ({ id: newTripId(), title: "", stops: [] })),
  maybe: [], pack: [], todo: [], people: 1, budget: "", notes: "",
});

const lines = (items: string[]): TripLine[] => items.map((text) => ({ id: newTripId(), text, done: false }));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const EAT = /\b(dinner|lunch|brunch|breakfast|tacos?|food|coffee|cafés|pizza|sandwich(es)?|seafood|pie|pastéis|jerk chicken|bourbon|market hall|rooftop drinks)\b/i;
const STAY = /\bcheck in\b/i;
const TRAVEL = /^(land\b|arrive\b|drive\b|fly\b|bus to|back to|transfer\b|morning train|afternoon train|.*\bairport\b)/i;
export const kindOf = (s: string): TripStopKind => (STAY.test(s) ? "stay" : TRAVEL.test(s) ? "travel" : EAT.test(s) ? "eat" : "do");

const stop = (title: string, more: Partial<TripStop> = {}): TripStop => cleanStop({ id: newTripId(), title, kind: kindOf(title), ...more });

/** Splits on commas and full stops, but not inside brackets, "St. Pete" or "Hidden Falls (free, all year)". */
export function pieces(text: string): string[] {
  const out: string[] = [];
  let deep = 0;
  let now = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "(") deep++;
    if (c === ")") deep--;
    const stopHere = c === "." && (i === text.length - 1 || text[i + 1] === " ") && !/\b(St|Mt|[ap]\.m)$/.test(now);
    if (!deep && (c === "," || stopHere)) { out.push(now); now = ""; } else now += c;
  }
  return [...out, now].map((s) => s.trim()).filter(Boolean);
}

/** One line of a guide's plan. "X, or Y" keeps X on the day and offers Y as an idea. */
export function readDay(line: string): { days: number; title: string; stops: string[]; maybe: string[] } | null {
  const m = /^Days? (\d+)(?:\s?[–-]\s?(\d+))?:\s*(.+)$/.exec(line);
  if (!m) return null;
  let text = m[3];
  let title = "";
  const head = /^([^:,(]{2,40}):\s+(.+)$/.exec(text);
  if (head) [title, text] = [cap(head[1]), head[2]];
  const stops: string[] = [];
  const maybe: string[] = [];
  for (const p of pieces(text)) {
    const other = /^or (?:a |an |the )?(.+)$/i.exec(p);
    if (other && stops.length) maybe.push(cap(other[1]));
    else stops.push(cap(p.replace(/^(then|and) (?:a |an )?/i, "")));
  }
  return { days: m[2] ? Number(m[2]) - Number(m[1]) + 1 : 1, title, stops, maybe };
}

/** Written by hand where the guide's sentences don't come apart cleanly. */
const BY_HAND: Record<string, { days: [title: string, stops: string[]][]; maybe: string[] }> = {
  "gd_trip-toronto-weekend": {
    days: [
      ["Markets and a big night", ["Morning train", "Peameal bacon sandwich at St. Lawrence Market", "Wander the Distillery District", "A Leafs, Raptors or Jays game"]],
      ["Kensington to the tower", ["Kensington Market and Chinatown for lunch", "Art Gallery of Ontario", "CN Tower at sunset", "Late night on Ossington or Queen West"]],
      ["Easy last day", ["Brunch", "Toronto Island ferry", "Afternoon train home"]],
    ],
    maybe: ["A show in the Entertainment District", "Casa Loma"],
  },
};

const isBig = (g: Guide): g is BigTrip => g.kind === "bigtrip";
/** How many days our guide runs for. */
export function guideDays(g: Guide): number {
  const plan = BY_HAND[g.id]?.days.length ?? planLines(g).reduce((n, d) => n + d.days, 0);
  return plan || (isBig(g) ? daysIn(g.days)?.min : 0) || 1;
}
const planLines = (g: Guide) => g.sections.filter((s) => s.ordered).flatMap((s) => s.items ?? []).map(readDay).filter((d) => !!d);

/** A big trip's guide as a trip. */
export function fromGuide(g: Guide): TripData {
  const byHand = BY_HAND[g.id];
  const days: TripDay[] = [];
  const maybe: TripStop[] = [];
  if (byHand) {
    for (const [title, stops] of byHand.days) days.push({ id: newTripId(), title, stops: stops.map((s) => stop(s)) });
    maybe.push(...byHand.maybe.map((s) => stop(s)));
  } else {
    for (const d of planLines(g)) {
      // "Days 1–3" shares its stops out over the three days.
      const each = Math.ceil(d.stops.length / d.days);
      for (let i = 0; i < d.days; i++) days.push({ id: newTripId(), title: d.title, stops: d.stops.slice(i * each, (i + 1) * each).map((s) => stop(s)) });
      maybe.push(...d.maybe.map((s) => stop(s)));
    }
  }
  const items = (heading: RegExp) => g.sections.find((s) => heading.test(s.heading))?.items ?? [];
  maybe.push(...items(/^Eat this/).map((s) => stop(s, { kind: "eat" })), ...items(/^Make it more/).map((s) => stop(s.replace(/\.$/, ""), { kind: "do" })));
  const base = emptyTrip(guideDays(g));
  // A stop we know the official page for gets its link from the start.
  const extras = extrasFor(g.id);
  for (const s of [...days.flatMap((d) => d.stops), ...maybe]) s.link ||= extras.find((x) => isSamePlace(s, x))?.link ?? "";
  return { ...base, days: days.length ? days : base.days, maybe, pack: lines(items(/^Pack$/)), todo: lines(g.steps) };
}

/** A day or weekend trip: the way there, the place itself, and our tips as things to sort out first. */
export function fromDayTrip(a: { id: string; title: string; address?: string; website?: string; howToBegin: string[] }, m: TripMeta, from: string): TripData {
  const base = emptyTrip(m.length === "Weekend" ? 2 : 1);
  const mins = m.driveMins < 60 ? `${m.driveMins} min` : `${Math.floor(m.driveMins / 60)} h${m.driveMins % 60 ? ` ${m.driveMins % 60} min` : ""}`;
  const by = m.how === "Drive" ? "drive" : m.how === "Train" ? "train ride" : "trip";
  base.days[0].stops = [
    stop(`Leave ${from}`, { kind: "travel", note: `About a ${mins} ${by}.` }),
    stop(a.title.replace(/^Day trip: /, ""), { kind: "do", address: a.address, link: cleanLink(a.website), activityId: a.id }),
  ];
  base.days[base.days.length - 1].stops.push(stop("Head home", { kind: "travel" }));
  return { ...base, todo: lines(a.howToBegin) };
}

/** The draft with the days, people and budget they picked before starting. */
export function withChoices(t: TripData, c: { days?: unknown; people?: unknown; budget?: unknown }): TripData {
  const n = Math.round(Number(c.days));
  const sized = n >= 1 && n !== t.days.length ? applyOp(t, { op: "days", count: n, ids: Array.from({ length: LIMITS.days }, newTripId) }) : t;
  return { ...sized, people: cleanPeople(c.people), budget: cleanTripBudget(c.budget) };
}
