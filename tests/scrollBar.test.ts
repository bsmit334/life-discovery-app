import { describe, expect, it } from "vitest";
import { nextBar, type BarState } from "@/lib/scrollBar";

/** Scrolls through these positions and says how the top bar looks at the end. */
const after = (ys: number[], max = 5000, start: BarState = { look: "top", y: 0, turn: 0 }) => ys.reduce((s, y) => nextBar(s, y, max), start).look;

describe("phone top bar while scrolling", () => {
  it("rests above the page at the start", () => expect(after([0, 4])).toBe("top"));
  it("stays until its own height has passed, then slides away", () => {
    expect(after([20, 40])).toBe("top");
    expect(after([20, 40, 80, 200])).toBe("away");
  });
  it("floats back as soon as you scroll up", () => expect(after([200, 600, 590, 580])).toBe("float"));
  it("adds up slow scrolling", () => {
    expect(after([200, 600, 597, 594, 591, 588, 585])).toBe("float");
    expect(after([200, 600, 560, 563, 566, 569, 572, 575])).toBe("away");
  });
  it("ignores a small wobble", () => {
    expect(after([200, 600, 595, 600])).toBe("away");
    expect(after([200, 600, 500, 505, 500])).toBe("float");
  });
  it("rests again at the top", () => expect(after([200, 600, 300, 0])).toBe("top"));
  it("ignores the iPhone bounce at both ends", () => {
    expect(after([0, -60, -20, 0])).toBe("top");
    expect(after([200, 1000, 1080, 1000], 1000)).toBe("away");
  });
  it("floats when a page opens part way down", () => expect(after([900], 5000, { look: "top", y: 900, turn: 900 })).toBe("float"));
});
