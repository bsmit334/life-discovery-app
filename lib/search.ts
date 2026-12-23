// Search over every listing in the city (not just what is in today's feed).
import { CATEGORY_LABELS, type Activity } from "./types";

const singular = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/** The words someone typed, lower case, with simple plurals folded ("cafes" finds "cafe"). */
export const searchTerms = (q: string) => q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean).map(singular).slice(0, 8);

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Every word has to appear at the start of a word somewhere in `text`. */
export const matchesTerms = (text: string, terms: string[]) => {
  const hay = ` ${plain(text).replace(/[^a-z0-9]+/g, " ")}`;
  return terms.every((t) => hay.includes(` ${t}`));
};

// Small words that say nothing about what someone is after ("how do I find a gym in London").
const FILLER = new Set(["a", "an", "the", "how", "do", "doe", "i", "to", "my", "me", "can", "where", "what", "is", "are", "for", "in", "at", "on", "of", "and", "or", "with", "near", "some", "s"]);
/** The words worth looking for. A search made only of small words ("What's on") keeps them all. */
export const keyTerms = (terms: string[]) => { const kept = terms.filter((t) => !FILLER.has(t)); return kept.length ? kept : terms; };
/** The same, without the city's own name when there's more to go on: everything we search is already in that city. */
export const withoutCity = (terms: string[], cityName: string) => {
  const city = searchTerms(cityName);
  const kept = terms.filter((t) => !city.includes(t));
  return kept.length ? kept : terms;
};

const folded = (s: string) => plain(s).split(/[^a-z0-9]+/).filter(Boolean).map(singular).join(" ");
const foldedKey = (s: string) => keyTerms(folded(s).split(" ")).join(" ");

/**
 * How well something answers a search, from 0 (not at all) to 100 (its exact name). `also` is other names
 * for it, `kind` what it is, `rest` everything else worth searching.
 */
export function matchScore(terms: string[], t: { title: string; also?: string[]; kind?: string; rest?: string }): number {
  if (!terms.length) return 0;
  const phrase = terms.join(" ");
  const title = foldedKey(t.title);
  const whole = folded(t.title);
  if (title === phrase || whole === phrase) return 100;
  if (t.also?.some((a) => folded(a) === phrase || foldedKey(a) === phrase)) return 95;
  if (title.startsWith(`${phrase} `) || whole.startsWith(`${phrase} `)) return 85;
  if (title.startsWith(phrase) || whole.startsWith(phrase)) return 80;
  if (matchesTerms(t.title, terms)) return 60;
  const also = (t.also ?? []).join(" ");
  if (matchesTerms(`${t.title} ${also}`, terms)) return 50;
  if (matchesTerms(`${t.title} ${also} ${t.kind ?? ""}`, terms)) return 40;
  return matchesTerms(`${t.title} ${also} ${t.kind ?? ""} ${t.rest ?? ""}`, terms) ? 20 : 0;
}

// Searching as someone types goes through every listing in the city each time, so the plain text is kept.
const texts = new WeakMap<Activity, { title: string; kind: string; all: string }>();
const flat = (s: string) => ` ${plain(s).replace(/[^a-z0-9]+/g, " ")}`;
function textOf(a: Activity) {
  let t = texts.get(a);
  if (!t) {
    const title = flat(a.title);
    const kind = flat(`${a.tags.join(" ")} ${CATEGORY_LABELS[a.category]} ${a.costText}`);
    texts.set(a, t = { title, kind, all: `${title}${kind}${flat(`${a.summary} ${a.location ?? ""} ${a.address ?? ""}`)}` });
  }
  return t;
}

/** Best matches first: names, then what kind of thing it is, then descriptions. */
export function searchActivities(all: Activity[], q: string | string[], limit = 120): Activity[] {
  const terms = keyTerms(typeof q === "string" ? searchTerms(q) : q).map((t) => ` ${t}`);
  if (!terms.length) return [];
  const found: { a: Activity; score: number }[] = [];
  for (const a of all) {
    const t = textOf(a);
    if (!terms.every((w) => t.all.includes(w))) continue;
    let score = a.quality * 0.5;
    for (const w of terms) score += t.title.includes(w) ? 3 : t.kind.includes(w) ? 2 : 0;
    if (terms.every((w) => t.title.includes(w))) score += 2;
    found.push({ a, score });
  }
  return found.sort((x, y) => y.score - x.score || x.a.title.localeCompare(y.a.title)).slice(0, limit).map((f) => f.a);
}
