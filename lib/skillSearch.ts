// Finding a skill by typing, and guessing from a caption. Runs in the browser, so it takes the list it's given.
import type { SkillOption } from "./skills";

const plain = (s: string) => ` ${s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9&]+/g, " ").trim()} `;

/** Names that start with what was typed come first, then names that contain it, then other words for it. */
export function searchSkills<T extends SkillOption>(list: T[], q: string, max = 12): T[] {
  const w = plain(q).trim();
  if (!w) return [];
  const score = (s: T) => {
    const name = plain(s.name);
    if (name === ` ${w} `) return 0;
    if (s.also.some((a) => plain(a) === ` ${w} `)) return 1;
    if (name.startsWith(` ${w}`)) return 2;
    if (name.includes(` ${w}`)) return 3;
    return s.also.some((a) => plain(a).includes(` ${w}`)) ? 4 : 9;
  };
  return list.map((s) => ({ s, n: score(s) })).filter((x) => x.n < 9).sort((a, b) => a.n - b.n || a.s.name.length - b.s.name.length).slice(0, max).map((x) => x.s);
}

/** Skills named in a caption, longest name first ("Dumbbell bench press" before "Bench press"). Only offered, never added. */
export function guessSkills<T extends SkillOption>(list: T[], caption: string, max = 3): T[] {
  let text = plain(caption);
  const words = list.flatMap((s) => [s.name, ...s.also].map((n) => ({ s, w: plain(n) }))).filter((x) => x.w.trim().length > 2).sort((a, b) => b.w.length - a.w.length);
  const out: T[] = [];
  for (const { s, w } of words) {
    if (out.length >= max) break;
    if (!text.includes(w)) continue;
    text = text.replaceAll(w, " | ");
    if (!out.includes(s)) out.push(s);
  }
  return out;
}
