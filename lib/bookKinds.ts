// What workout plans, cookbooks and collections on a Life Board have in common: a name, a page colour, a kind
// of writing and a cover photo. Pure code, shared by the server and the browser.
import { JOURNAL_FONTS, isDay, type JournalFont } from "./journalKinds";
import { line, text, webLink } from "./flow";

export interface Look { /** The page's colour. null follows the board. */ color: string | null; font: JournalFont; cover: string | null }
export const BOOK_KINDS = ["workout", "cookbook", "collection"] as const;
export type BookKind = (typeof BOOK_KINDS)[number];
export const isBook = (k: string): k is BookKind => (BOOK_KINDS as readonly string[]).includes(k);

export const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const okId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v);
export const newId = (p = "k") => `${p}${Math.random().toString(36).slice(2, 10)}`;
/** Rows with an id each, no id twice, at most `max` of them. make returns null to leave one out. */
export function rows<T>(v: unknown, max: number, make: (x: Record<string, unknown>, id: string) => T | null): T[] {
  const seen = new Set<string>(), out: T[] = [];
  for (const raw of list(v)) {
    const x = obj(raw);
    if (!okId(x.id) || seen.has(x.id) || out.length >= max) continue;
    const y = make(x, x.id);
    if (y) { seen.add(x.id); out.push(y); }
  }
  return out;
}
/** A number from 0 to max typed by hand, or null. */
export function count(v: unknown, max: number, places = 2): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v.trim().replace(",", ".")) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  const k = 10 ** places;
  return Math.round(n * k) / k;
}
export const oneOf = <T extends object>(of: T, v: unknown, otherwise: keyof T): keyof T => (typeof v === "string" && Object.prototype.hasOwnProperty.call(of, v) ? (v as keyof T) : otherwise);
/** A photo's address, or where a new upload is kept until the server swaps it for its address. */
export const photoRef = (v: unknown): string | null => (typeof v === "string" && /^[\w./-]{3,300}$/.test(v) ? v : webLink(v));
/** Only a photo that already has an address can be shown. */
export const shown = (v: string | null | undefined): string | null => (v && /^https?:\/\/|^\/(?!\/)/.test(v) ? v : null);
export const cleanLook = (v: unknown): Look => {
  const i = obj(v);
  return { color: typeof i.color === "string" && /^#[0-9a-f]{6}$/i.test(i.color) ? i.color.toLowerCase() : null, font: oneOf(JOURNAL_FONTS, i.font, "clean"), cover: photoRef(i.cover) };
};
export const move = <T,>(xs: T[], from: number, to: number): T[] => {
  if (from < 0 || to < 0 || from >= xs.length || to >= xs.length || from === to) return xs;
  const out = [...xs];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
};
export { isDay, line, text, webLink };
