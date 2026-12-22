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

/** Best matches first: names, then what kind of thing it is, then descriptions. */
export function searchActivities(all: Activity[], q: string, limit = 120): Activity[] {
  const terms = searchTerms(q);
  if (!terms.length) return [];
  const found: { a: Activity; score: number }[] = [];
  for (const a of all) {
    const title = a.title;
    const kind = `${a.tags.join(" ")} ${CATEGORY_LABELS[a.category]} ${a.costText}`;
    const rest = `${a.summary} ${a.location ?? ""} ${a.address ?? ""}`;
    if (!matchesTerms(`${title} ${kind} ${rest}`, terms)) continue;
    let score = a.quality * 0.5;
    for (const t of terms) score += matchesTerms(title, [t]) ? 3 : matchesTerms(kind, [t]) ? 2 : 0;
    if (matchesTerms(title, terms)) score += 2;
    found.push({ a, score });
  }
  return found.sort((x, y) => y.score - x.score || x.a.title.localeCompare(y.a.title)).slice(0, limit).map((f) => f.a);
}
