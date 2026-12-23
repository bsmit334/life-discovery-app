// What someone typed, matched as phrases instead of loose words. "Live music" is about music: a bait shop
// called Live Bait shares a word with it and nothing else. Same idea as fits() in lib/guide.ts, but the text is
// read once and then checked against thousands of listings.
const FILLER = new Set("the and for you your are was were with from that this have has had not but all any can our out who what when where which how why its into onto than then them they their there these those just like more most some very really much many also get got about after before over under again only own same too will would could should been being doing does did its i'm im day days week weeks time times work working job jobs stuff thing things lot lots try want need make made making going go new one two three something anything fun good love learning getting".split(" "));
const stem = (w: string) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
const split = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export interface Phrase { words: { word: string; stem: string }[] }

export const phrasesIn = (text: string): Phrase[] => text
  .split(/[,.;:!?\n/&…]+|\b(?:and|or|then)\b/i)
  .map((part) => ({ words: split(part).filter((w) => w.length > 2 && !FILLER.has(w)).map((word) => ({ word, stem: stem(word) })) }))
  .filter((p) => p.words.length > 0);

/** The words of theirs a listing answers, or undefined. All of a phrase, its main (last) word, or two words of a sentence. */
export function matchPhrase(phrases: Phrase[], text: string): string | undefined {
  if (!phrases.length) return undefined;
  const have = new Set(split(text).map(stem));
  let partly: string | undefined;
  for (const { words } of phrases) {
    const hit = words.filter((w) => have.has(w.stem));
    if (hit.length === words.length) return words.slice(0, 3).map((w) => w.word).join(" ");
    if (words.length > 3 ? hit.length > 1 : have.has(words.at(-1)!.stem)) partly ??= hit.slice(0, 3).map((w) => w.word).join(" ");
  }
  return partly;
}
