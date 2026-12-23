// Short names for tiles. A photo's own title can be a whole caption, so the board shows the start of it,
// stopping where the phrase does: "Old Squat PR for a few years ago" becomes "Old Squat PR".

/** The longest a name on a photo gets. */
export const NAME_MAX = 28;
/** The longest name someone can type for a tile themselves. */
export const LABEL_MAX = 40;

/** Words a name can stop before, and words it never ends on. */
const JOINS = new Set("and or for with without in at on from to into about after before during near by that because while when where which who as is are was were than until since using through".split(" "));
const LOOSE = new Set([...JOINS, ..."a an the and or but of my your our his her their this these those some very so & + | - –".split(" ")]);
const bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}&+|–-]/gu, "");
const tidy = (words: string[]) => {
  const w = [...words];
  while (w.length > 1 && LOOSE.has(bare(w[w.length - 1]))) w.pop();
  return w.join(" ").replace(/[\s,;:.–—|&(+-]+$/u, "");
};

/** A name that fits, cut only where it still reads as a whole. Never ends in dots. */
export function shortName(title: string, max = NAME_MAX): string {
  const all = title.replace(/\s+/g, " ").trim();
  if (all.length <= max) return all;
  // Tags and brackets go first, then everything after the first part of the sentence.
  const plain = all.replace(/\s*[([][^)\]]*[)\]]/g, "").replace(/(\s+#[^\s#]+)+\s*$/u, "").trim() || all;
  if (plain.length <= max) return plain;
  const part = plain.split(/(?<=[!?])\s|[.:;|]\s|\s[-–—]\s|,\s/u)[0].replace(/[.,;:]+$/, "").trim();
  if (part.length >= 4 && part.length <= max) return part;
  const words = (part.length >= 4 ? part : plain).split(" ");
  // Then stop before a joining word, keeping as much as fits.
  for (let n = words.length - 1; n >= 2; n--) {
    const s = tidy(words.slice(0, n));
    if (JOINS.has(bare(words[n])) && s.length <= max && s.includes(" ")) return s;
  }
  let n = words.length;
  while (n > 1 && tidy(words.slice(0, n)).length > max) n--;
  return tidy(words.slice(0, n));
}

/** The biggest letters that fit all of a text in a w by h box, between min and most. Same units as the box. */
export function fitText(text: string, w: number, h: number, most: number, min: number): number {
  const words = text.split(/\s+/);
  for (let s = most; s > min; s -= 0.5) {
    const per = w / (s * 0.56);
    let lines = 1, at = 0;
    for (const x of words) {
      if (at && at + 1 + x.length > per) { lines++; at = 0; }
      at += (at ? 1 : 0) + x.length;
    }
    if (words.every((x) => x.length <= per) && lines * s * 1.15 <= h) return s;
  }
  return min;
}
