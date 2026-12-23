// Amounts and times that can be one value or a range: "$50 to $100", "2 to 3 weeks".
// Pure code, shared by the server and the browser. The low end keeps its old field, so
// anything saved before ranges existed reads the same.
export interface Range { from: number; to: number }

const cents = (n: number) => Math.round(n * 100) / 100;
const NUM = String.raw`\d+(?:\.\d+)?|\.\d+`;
const MONEY = new RegExp(String.raw`^(?:(up to|under|less than|max)|about|around|~)?(${NUM})(k)?(?:(?:-|–|—|to|or)(${NUM})(k)?)?$`);

/** Reads what someone typed: "250", "$50-100", "50 to 100", "up to 80", "2-3k". Null when it isn't a number. */
export function readRange(v: unknown): Range | null {
  if (typeof v === "number") return Number.isFinite(v) ? { from: cents(v), to: cents(v) } : null;
  if (typeof v !== "string") return null;
  const s = v.toLowerCase().replace(/[$,]/g, "").replace(/\s+/g, " ").trim();
  if (/^-(\d+(\.\d+)?|\.\d+)$/.test(s)) return { from: cents(Number(s)), to: cents(Number(s)) };
  const m = s.replace(/ ?(-|–|—|\bto\b|\bor\b) ?/g, (_, x) => x).replace(/^(upto|about|around|under|less than|max|~) ?/, (x) => (x.trim() === "upto" ? "up to" : x.trim())).replace(/ k\b/g, "k").match(MONEY);
  if (!m) return null;
  const big = Number(m[4] ?? m[2]) * (m[4] !== undefined ? (m[5] ? 1000 : 1) : m[3] ? 1000 : 1);
  if (m[1]) return m[4] === undefined ? { from: 0, to: cents(big) } : null;
  if (m[4] === undefined) return { from: cents(big), to: cents(big) };
  // "2-3k" means 2,000 to 3,000.
  const small = Number(m[2]) * (m[3] || (m[5] && Number(m[2]) < Number(m[4])) ? 1000 : 1);
  return { from: cents(Math.min(small, big)), to: cents(Math.max(small, big)) };
}
/** A "from" box and a "to" box as one range. Either one may hold it all. "bad" is something that isn't a number. */
export function twoBoxes(from: unknown, to: unknown): Range | null | "bad" {
  const has = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== "";
  if (!has(from) && !has(to)) return null;
  const a = has(from) ? readRange(from) : null, b = has(to) ? readRange(to) : null;
  if ((has(from) && !a) || (has(to) && !b)) return "bad";
  if (!a) return { from: 0, to: b!.to };
  return b ? { from: Math.min(a.from, b.from), to: Math.max(a.to, b.to) } : a;
}

export const dollars = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-CA", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const isRange = (from: number, to?: number): to is number => to !== undefined && to !== from;
/** "$50 to $100", or "$50" when both ends are the same. */
export const dollarRange = (from: number, to?: number) => (isRange(from, to) ? `${dollars(from)} to ${dollars(to)}` : dollars(from));
/** The same for tight spots: "$50–$100". */
export const shortRange = (from: number, to?: number) => (isRange(from, to) ? `${dollars(from)}–${dollars(to)}` : dollars(from));

const HOURS = { minute: 1 / 60, hour: 1, day: 24, week: 168, month: 730.5, year: 8766 } as const;
type Unit = keyof typeof HOURS;
const UNITS: [RegExp, Unit][] = [[/^(m|mins?|minutes?)$/, "minute"], [/^(h|hrs?|hours?)$/, "hour"], [/^(d|days?)$/, "day"], [/^(w|wks?|weeks?)$/, "week"], [/^(mos?|mths?|months?)$/, "month"], [/^(y|yrs?|years?)$/, "year"]];
const unitOf = (s: string) => UNITS.find(([r]) => r.test(s))?.[1];

/** "3 months", "1-2 hours", "30 min to 1 hour", "a week", in hours. Null when it's anything else, like "every Sunday". */
export function readTime(v: string | undefined): (Range & { unit: Unit }) | null {
  const s = (v ?? "").toLowerCase().replace(/\s+/g, " ").trim().replace(/^(about|around|~) ?/, "").replace(/\b(an?|one) (?=[a-z])/g, "1 ");
  const m = s.match(new RegExp(String.raw`^(${NUM}) ?([a-z]+)? ?(?:(?:-|–|—|to|or) ?(${NUM}) ?([a-z]+))?$`));
  if (!m) return null;
  const last = unitOf(m[4] ?? m[2] ?? ""), first = m[2] && m[4] ? unitOf(m[2]) : last;
  if (!last || !first) return null;
  const a = Number(m[1]) * HOURS[first], b = m[3] === undefined ? a : Number(m[3]) * HOURS[last];
  return { from: Math.min(a, b), to: Math.max(a, b), unit: last };
}
/** Hours back into words, in the unit that reads best: "4 to 6 months". */
export function sayTime(r: Range): string {
  const names = (Object.keys(HOURS) as Unit[]).reverse();
  const whole = (h: number, u: Unit) => Math.abs(h / HOURS[u] - Math.round(h / HOURS[u])) < 1e-6;
  // The biggest unit that comes out even. Otherwise weeks and years need at least two, so it doesn't say "1.5 weeks".
  const unit = names.find((u) => r.to >= HOURS[u] && r.to <= HOURS[u] * 90 && whole(r.from, u) && whole(r.to, u)) ?? names.find((u) => r.to >= HOURS[u] * (u === "week" || u === "year" ? 2 : 1)) ?? "minute";
  const n = (h: number) => { const x = h / HOURS[unit]; return x >= 10 || unit === "minute" ? Math.round(x) : Math.round(x * 2) / 2; };
  const a = n(r.from), b = n(r.to);
  if (a === 0 && r.from > 0) return `up to ${b} ${unit}${b === 1 ? "" : "s"}`;
  return `${a === b ? a : `${a} to ${b}`} ${unit}${b === 1 ? "" : "s"}`;
}
