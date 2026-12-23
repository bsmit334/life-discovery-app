// Which column each photo card goes in. Pure, so it can be tested.
import type { CardRec } from "./recommend";

/** Roughly how tall a card is, in column widths: square for a place's own photo or a plain tile, otherwise 10:13, plus the words. */
const tall = ({ activity: { media, title } }: CardRec) => (media.site || !media.url ? 1 : 1.3) + (title.length > 22 ? 0.38 : 0.28);

/** Fill the shortest column each time, left first, so they end close together. `at` is the card's place in the list. */
export function cardColumns(recs: CardRec[], n: number): { item: CardRec; at: number }[][] {
  const out = Array.from({ length: n }, () => ({ h: 0, cards: [] as { item: CardRec; at: number }[] }));
  recs.forEach((item, at) => {
    const c = out.reduce((a, b) => (b.h < a.h - 0.01 ? b : a));
    c.cards.push({ item, at });
    c.h += tall(item);
  });
  return out.map((c) => c.cards);
}
