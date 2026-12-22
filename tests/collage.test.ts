import { describe, expect, it } from "vitest";
import { intoSpreads } from "../components/board/Collage";
import type { Piece } from "../components/board/Looks";

const photo = (id: string) => ({ kind: "item", id, item: { id } }) as unknown as Piece;
const plan = (id: string, kind: string) => ({ kind: "item", id, item: { id, piece: { of: { id, kind } } } }) as unknown as Piece;
const ids = (g: Piece[][]) => g.map((x) => x.map((p) => p.id).join(" "));

describe("sharing pieces out over a collage", () => {
  const many = (n: number) => Array.from({ length: n }, (_, k) => photo(`p${k}`));
  it("keeps a flow chart with the photos, even when it was added after a board full of them", () => {
    expect(ids(intoSpreads([...many(4), plan("f", "flow")]))).toEqual(["f p0 p1 p2 p3"]);
    expect(ids(intoSpreads([...many(8), plan("f", "flow")]))).toEqual(["f p0 p1 p2 p3", "p4 p5 p6 p7"]);
  });
  it("never puts two charts on one spread, never overfills one, and loses nothing", () => {
    for (let photos = 0; photos < 20; photos++) for (let charts = 0; charts < 4; charts++) for (let notes = 0; notes < 9; notes++) {
      const all = [...many(photos), ...Array.from({ length: charts }, (_, k) => plan(`f${k}`, "flow")), ...Array.from({ length: notes }, (_, k) => plan(`n${k}`, "note"))];
      const out = intoSpreads(all);
      expect(out.flat().map((p) => p.id).sort()).toEqual(all.map((p) => p.id).sort());
      for (const g of out) {
        expect(g.length).toBeLessThanOrEqual(6);
        expect(g.filter((p) => p.id.startsWith("f")).length).toBeLessThanOrEqual(1);
      }
    }
  });
  it("leaves a board of only photos as it was, and copes with an empty one", () => {
    expect(intoSpreads(many(8)).map((g) => g.length)).toEqual([6, 2]);
    expect(intoSpreads([])).toEqual([[]]);
  });
});
