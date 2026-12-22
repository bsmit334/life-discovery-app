import { describe, expect, it } from "vitest";
import { intoSpreads } from "../components/board/Collage";
import type { Piece } from "../components/board/Looks";

const photo = (id: string) => ({ kind: "item", id, item: { id } }) as unknown as Piece;
const plan = (id: string, kind: string) => ({ kind: "item", id, item: { id, piece: { of: { id, kind } } } }) as unknown as Piece;
const ids = (g: Piece[][]) => g.map((x) => x.map((p) => p.id).join(" "));

describe("sharing pieces out over a collage", () => {
  it("keeps a flow chart with the photos", () => {
    expect(ids(intoSpreads([photo("a"), photo("b"), photo("c"), photo("d"), plan("f", "flow")]))).toEqual(["a b c d f"]);
  });
  it("puts one flow chart and at most two notes on each spread, and loses nothing", () => {
    const all = [plan("f", "flow"), plan("g", "flow"), ...["n1", "n2", "n3"].map((x) => plan(x, "note")), ...["a", "b", "c", "d", "e"].map(photo)];
    expect(ids(intoSpreads(all))).toEqual(["f n1 n2 a b c", "g n3 d e"]);
  });
  it("lets notes share a spread when there are no photos, and copes with an empty board", () => {
    expect(ids(intoSpreads(["1", "2", "3"].map((x) => plan(x, "note"))))).toEqual(["1 2 3"]);
    expect(intoSpreads([])).toEqual([[]]);
  });
});
