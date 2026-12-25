// "Your 2026 in Lively": what goes in the recap and on which page. No database here, so the browser can use it.
// lib/yearRecap.ts collects it, components/year/paint.ts draws the pages.
import { shortName } from "./shortName";

/** What someone can say a moment was when they add it. The note is saved in front of their Journey entry, so no new column was needed. */
export const MOMENT_KINDS = [
  { id: "memory", label: "A memory", note: "A memory." },
  { id: "first", label: "A first", note: "" },
  { id: "place", label: "New place", note: "A new place." },
  { id: "night", label: "Night out", note: "A night out." },
  { id: "trip", label: "Trip", note: "A trip." },
] as const;
export type MomentKind = (typeof MOMENT_KINDS)[number]["id"];
/** Entries are "first" unless their note opens with one of the lines above. */
export const kindOfNote = (note: string): MomentKind => MOMENT_KINDS.find((k) => k.note && note.startsWith(k.note))?.id ?? "first";
/** Something you typed in yourself is kept as "name: note". */
export function splitEntry(text: string): { title: string; note: string } {
  const at = text.indexOf(": ");
  return at < 0 ? { title: "", note: text } : { title: text.slice(0, at), note: text.slice(at + 2) };
}
/** What a memory added without a name is called in the Journey: "April 22". On the recap it's just a photo. */
export const isDayName = (title: string) => /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}$/.test(title);
/** Does this Journey entry count as a first? Memories, nights out and trips added for a recap don't. */
export const isFirst = (r: { text: string; boardItemId?: string; activityId?: string }) => !!r.boardItemId || !!r.activityId || kindOfNote(splitEntry(r.text).note) === "first";

export interface YearMoment {
  id: string;
  from: "journey" | "post" | "going";
  title: string;
  /** YYYY-MM-DD, in the city's time. */
  day: string;
  first: boolean; place: boolean; night: boolean; trip: boolean;
  rating?: number;
  /** Your own photos. */
  photos: string[];
  /** A free stock photo of the idea, used only when there's none of yours. */
  stock?: string;
}
export interface YearData { year: number; name: string; moments: YearMoment[]; /** Different friends who were in on your plans. Only ever a number. */ friends: number }

/** The year being looked back on: this one from December, last year's until the end of January. Null the rest of the year. */
export function recapYear(today: string): number | null {
  const y = Number(today.slice(0, 4)), m = today.slice(5, 7);
  return m === "12" ? y : m === "01" ? y - 1 : null;
}
/** When Home shows it: the last days of December and the first two weeks of January. */
export const onHome = (today: string) => { const d = today.slice(5); return d >= "12-24" || d <= "01-14"; };
export const cleanYear = (v: unknown, today: string): number | null => {
  const y = /^20\d\d$/.test(String(v)) ? Number(v) : 0;
  return y >= 2020 && y <= Number(today.slice(0, 4)) ? y : null;
};

export interface Stat { n: number; label: string }
export interface Tile { title: string; photo?: string; rating?: number }
export type YearPage =
  | { id: "cover"; photos: string[] }
  | { id: "numbers"; stats: Stat[] }
  | { id: "firsts"; n: number; tiles: Tile[] }
  | { id: "favourites"; tiles: Tile[] }
  | { id: "nights"; n: number; friends: number; tiles: Tile[] }
  | { id: "months"; months: { n: number; photo?: string }[]; busiest: string }
  | { id: "photos"; photos: string[] }
  | { id: "end"; stats: Stat[]; best: string[]; photo?: string };

export const PAGE_NAMES: Record<YearPage["id"], string> = { cover: "Cover", numbers: "Your numbers", firsts: "Your firsts", favourites: "Your favourites", nights: "Nights out", months: "Month by month", photos: "Your photos", end: "The whole year" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const say = (n: number, one: string, many = `${one}s`): Stat => ({ n, label: n === 1 ? one : many });

/** One photo from every moment before a second from any, so one big day doesn't fill the page. */
export function spread(moments: YearMoment[]): string[] {
  const most = Math.max(0, ...moments.map((m) => m.photos.length)), out: string[] = [];
  for (let i = 0; i < most; i++) for (const m of moments) if (m.photos[i]) out.push(m.photos[i]);
  return [...new Set(out)];
}
const tile = (m: YearMoment): Tile => ({ title: shortName(m.title, 70), photo: m.photos[0] ?? m.stock, rating: m.rating });
const best = (xs: YearMoment[]) => [...xs].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || Number(!!b.photos.length) - Number(!!a.photos.length) || a.day.localeCompare(b.day));

export function yearStats(ms: YearMoment[]): Stat[] {
  const count = (f: (m: YearMoment) => boolean) => ms.filter(f).length;
  return [
    say(count((m) => m.first), "first"), say(count((m) => m.place), "new place"), say(count((m) => m.night), "night out", "nights out"),
    say(count((m) => m.trip), "trip"), say(new Set(ms.flatMap((m) => m.photos)).size, "photo"),
  ].filter((s) => s.n > 0);
}

/** The pages, in order. A page with too little to say is left out. `off` holds the moments someone chose to leave out. */
export function yearPages(d: YearData, off: string[] = []): YearPage[] {
  const ms = d.moments.filter((m) => !off.includes(m.id)).sort((a, b) => a.day.localeCompare(b.day));
  if (!ms.length) return [];
  const own = spread(best(ms)), stats = yearStats(ms), named = ms.filter((m) => m.title);
  const firsts = best(named.filter((m) => m.first)), nights = best(ms.filter((m) => m.night)), loved = best(named.filter((m) => (m.rating ?? 0) >= 4));
  const stock = best(ms).flatMap((m) => (!m.photos.length && m.stock ? [m.stock] : []));
  const months = MONTHS.map((_, i) => {
    const here = best(ms.filter((m) => Number(m.day.slice(5, 7)) === i + 1));
    return { n: here.length, photo: spread(here)[0] ?? here.find((m) => m.stock)?.stock };
  });
  const top = Math.max(...months.map((m) => m.n)), leaders = months.filter((m) => m.n === top).length;
  const cover = [...own, ...stock.filter((x, i) => stock.indexOf(x) === i)];
  const pages: YearPage[] = [{ id: "cover", photos: cover.slice(0, 3) }];
  if (stats.length) pages.push({ id: "numbers", stats: stats.slice(0, 5) });
  if (firsts.length >= 2) pages.push({ id: "firsts", n: firsts.length, tiles: firsts.slice(0, 6).map(tile) });
  if (loved.length >= 3) pages.push({ id: "favourites", tiles: loved.slice(0, 5).map(tile) });
  if (nights.length) pages.push({ id: "nights", n: nights.length, friends: d.moments.some((m) => m.from === "going" && off.includes(m.id)) ? 0 : d.friends, tiles: nights.filter((m) => m.title).slice(0, 4).map(tile) });
  if (months.filter((m) => m.n).length >= 3) pages.push({ id: "months", months, busiest: leaders === 1 ? MONTHS[months.findIndex((m) => m.n === top)] : "" });
  if (own.length >= 5) pages.push({ id: "photos", photos: own.slice(0, 12) });
  pages.push({ id: "end", stats: stats.slice(0, 4), best: (loved.length ? loved : best(named)).slice(0, 3).map((m) => shortName(m.title, 40)), photo: cover[0] });
  return pages;
}
