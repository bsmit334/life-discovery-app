import { describe, expect, it } from "vitest";
import { lookOf, lookPatch } from "../components/board/CustomizePanel";
import { BOARD_LOOKS, cleanStyle, type BoardLookId } from "../lib/boardTheme";

describe("customizing a board", () => {
  const looks = Object.keys(BOARD_LOOKS) as BoardLookId[];
  it("a look you tap is the one shown as picked", () => {
    for (const k of looks) expect(lookOf(cleanStyle(lookPatch(k)))).toBe(k);
  });
  it("a look takes over from your own colours, and your own colours are no longer that look", () => {
    const mine = cleanStyle({ ...lookPatch("scrapbook"), bgColor: "#123456" });
    expect(lookOf(mine)).toBeNull();
    expect(cleanStyle(lookPatch("cover"), mine).bgColor).toBeNull();
  });
  it("undo puts the whole look back", () => {
    const before = cleanStyle({ theme: "lively", layout: "grid", font: "mono", inkColor: "#112233" });
    const after = cleanStyle(lookPatch("afterdark"), before);
    expect(cleanStyle(before, after)).toEqual(before);
  });
});
