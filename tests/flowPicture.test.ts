import { describe, expect, it } from "vitest";
import { FLOW_BOX, FLOW_TEMPLATES, addNode, drawFlow, type Flow } from "@/lib/flow";
import { cleanStyle } from "@/lib/boardTheme";

const blank: Flow = { goal: "Run a marathon", why: "", targetDate: null, saves: [], href: null, nodes: [] };
const chain = (n: number) => {
  let f = blank, last: string | null = null;
  for (let k = 0; k < n; k++) { const r = addNode(f, last, `Step ${k + 1}`); f = r.flow; last = r.id; }
  return f;
};
const clash = (f: Flow) => {
  const { boxes } = drawFlow(f);
  return boxes.some((a, i) => boxes.some((b, j) => j > i && Math.abs(a.x - b.x) < FLOW_BOX.w && Math.abs(a.y - b.y) < FLOW_BOX.h));
};

describe("a flow chart drawn on the board", () => {
  it("shows just the goal when there are no steps", () => {
    const d = drawFlow(blank);
    expect(d.boxes).toEqual([]);
    expect(d.h).toBe(FLOW_BOX.goal);
  });
  it("never puts two steps on top of each other, or outside the picture", () => {
    for (const f of [...Object.values(FLOW_TEMPLATES).map((t) => t.flow), chain(1), chain(2), chain(9)]) {
      const d = drawFlow(f);
      expect(clash(f)).toBe(false);
      for (const b of d.boxes) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + FLOW_BOX.w).toBeLessThanOrEqual(d.w + 0.01);
        expect(b.y + FLOW_BOX.h).toBeLessThanOrEqual(d.h + 0.01);
      }
    }
  });
  it("snakes a plan with no branches down in two columns, each step beside or right under the last", () => {
    const { boxes } = drawFlow(chain(6));
    expect(boxes.map((b) => (b.x > 0 ? "R" : "L")).join("")).toBe("LRRLLR");
  });
  it("shows the first steps of a long plan and says how many are left", () => {
    const d = drawFlow(chain(30));
    expect(d.boxes).toHaveLength(FLOW_BOX.most);
    expect(d.more).toBe(30 - FLOW_BOX.most);
  });
  it("remembers which plan pieces were taken off the board, ids only", () => {
    expect(cleanStyle({ off: ["abc-1", "abc-1", 4, "<b>"] }).off).toEqual(["abc-1"]);
    expect(cleanStyle({ title: "x" }, cleanStyle({ off: ["abc-1"] })).off).toEqual(["abc-1"]);
  });
});
