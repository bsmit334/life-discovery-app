// A board arranged by hand can hold things visitors don't get to see. Leaving their places empty looks
// broken and hints that something is hidden, so the rest closes up before the board leaves the server.
import type { FreePos } from "./boardTheme";
import { SQUARE_SHAPES, covers } from "./freeBoard";

type Places = Record<string, FreePos>;
const tall = (q: FreePos) => q.h ?? q.w * 1.25;
const box = (q: FreePos) => ({ ...q, h: tall(q), tape: false });
const foot = (q: FreePos) => q.y + tall(q);
/** The space left between two pieces when an empty strip is closed. */
const GAP = 3;

/** How much of a place shows as empty once its piece is gone, from 0 to 1. */
function emptiness(hole: FreePos, others: FreePos[]): number {
  let n = 0;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
    const x = hole.x + (hole.w * (i + 0.5)) / 10, y = hole.y + (tall(hole) * (j + 0.5)) / 10;
    if (!others.some((q) => covers(box(q), x, y))) n++;
  }
  return n / 100;
}

/**
 * The places of what's `shown`, closed up around what's `gone`. The lowest photo that nothing sits under
 * takes an empty place, with anything stuck on it. A place nothing can fill has its empty strip closed.
 * `movable`: pieces that look right at any size (photos and sections, never words or charts).
 */
export function closeGaps(places: Places, shown: string[], movable: Set<string>, gone: string[]): Places {
  const out: Places = Object.fromEntries(shown.filter((id) => places[id]).map((id) => [id, places[id]]));
  const holes = gone.flatMap((id) => places[id] ?? []).sort((a, b) => a.y - b.y);
  const left: FreePos[] = [];
  for (const hole of holes) {
    const ids = Object.keys(out);
    if (emptiness(hole, ids.map((k) => out[k])) < 0.4) continue;
    const pick = ids.filter((id) => {
      const q = out[id], size = (q.w * tall(q)) / (hole.w * tall(hole));
      return movable.has(id) && !(q.s && SQUARE_SHAPES.includes(q.s)) && size > 0.3 && size < 3 && q.y + tall(q) / 2 > foot(hole)
        && !ids.some((k) => k !== id && out[k].y > q.y + tall(q) / 2 && out[k].x < q.x + q.w - 2 && out[k].x + out[k].w > q.x + 2);
    }).sort((a, b) => foot(out[b]) - foot(out[a]))[0];
    if (!pick) { left.push(hole); continue; }
    const from = out[pick], to: FreePos = { ...from, x: hole.x, y: hole.y, w: hole.w, h: tall(hole), r: hole.r, z: hole.z };
    for (const id of ids) {
      const q = out[id], cx = q.x + q.w / 2, cy = q.y + tall(q) / 2;
      if (id === pick || q.z < from.z || q.w * tall(q) > from.w * tall(from) * 0.5 || !covers(box(from), cx, cy)) continue;
      // Stuck on the photo that moves: it goes along, at the same spot on it.
      out[id] = { ...q, x: to.x + ((cx - from.x) / from.w) * to.w - q.w / 2, y: to.y + ((cy - from.y) / tall(from)) * tall(to) - tall(q) / 2, z: to.z + 0.5 };
    }
    out[pick] = to;
  }
  // Nothing could fill these: close the strip they leave across the whole board.
  for (const hole of left.reverse()) {
    const all = Object.values(out), above = all.filter((q) => q.y < foot(hole) && foot(q) <= hole.y + tall(hole) / 2), below = all.filter((q) => !above.includes(q));
    if (!below.length) continue;
    const up = Math.min(...below.map((q) => q.y)) - Math.max(...(above.length ? above.map(foot) : [0])) - GAP;
    // Only what the hole itself took up: on a spread-out board, the space around it was left on purpose.
    if (up > GAP) for (const id of Object.keys(out)) if (below.includes(out[id])) out[id] = { ...out[id], y: out[id].y - Math.min(up, tall(hole) + GAP * 2) };
  }
  return out;
}
