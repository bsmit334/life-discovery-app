// The food list behind the diary's search: USDA Standard Reference 28 (public domain), kept on the
// server so the page stays light. Made by scripts/build-foods.mjs.
import rows from "./data/foods.json";
import type { Food } from "./foodKinds";

type Row = [string, number, number, number, number, [string, number][], string | 0];
const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9%]+/).filter(Boolean);
const stem = (w: string) => (w.length > 3 ? w.replace(/(ies)$/, "y").replace(/(oes)$/, "o").replace(/s$/, "") : w);
const FOODS = (rows as unknown as Row[]).map((r) => ({ r, name: r[6] || r[0], words: words(`${r[6] || ""} ${r[0]}`), first: stem(words(r[6] || r[0])[0] ?? "") }));

export function searchFoods(q: string, max = 12): Food[] {
  const terms = words(q).slice(0, 6).map(stem);
  if (!terms.length || q.trim().length < 2) return [];
  const hits: { f: (typeof FOODS)[number]; score: number }[] = [];
  for (const f of FOODS) {
    let score = 0;
    for (const t of terms) {
      const w = f.words.find((x) => stem(x) === t) ? 3 : f.words.some((x) => x.startsWith(t)) ? 1 : 0;
      if (!w) { score = -1; break; }
      score += w;
    }
    if (score < 0) continue;
    // Everyday foods first, then names that start with what was typed, then shorter names.
    hits.push({ f, score: score * 10 + (f.r[6] ? 25 : 0) + (f.first === terms[0] ? 12 : f.first.startsWith(terms[0]) ? 6 : 0) - Math.min(20, f.name.length / 6) });
  }
  return hits.sort((a, b) => b.score - a.score || a.f.name.localeCompare(b.f.name)).slice(0, max)
    .map(({ f: { r, name } }) => ({ name, kcal: r[1], protein: r[2], carbs: r[3], fat: r[4], portions: r[5].map(([label, grams]) => ({ label, grams })) }));
}
