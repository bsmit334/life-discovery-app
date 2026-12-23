import { describe, expect, it } from "vitest";
import { choosePath, cleanFlow, couldNeed, flowCost, flowProgress, removeNode, skippedIn } from "@/lib/flow";

const step = (id: string, parent: string | null, more: object = {}) => ({ id, parent, title: id.toUpperCase(), note: "", done: false, due: null, link: null, tasks: [], ...more });
const flow = (...nodes: object[]) => cleanFlow({ goal: "g", nodes });

describe("detail on flow chart steps", () => {
  it("keeps good detail and drops the rest", () => {
    const [a, b] = flow(
      step("a", null, { kind: "decision", state: "doing", branch: " If   yes ", start: "2027-01-05", cost: 12.345, time: "3 months", who: "Aunt Lisa", where: "Fanshawe", color: "sky", saves: ["bi_1", "bi_1", "bad id!"],
        links: [{ id: "l1", url: "example.com/form", title: "Form" }, { id: "l2", url: "javascript:alert(1)", title: "x" }, { id: "l1", url: "https://a.ca", title: "same id" }] }),
      step("b", null, { kind: "party", state: "toString", color: "constructor", cost: -4, start: "soon", who: 7, links: "no", needs: ["nope", "b"] }),
    ).nodes;
    expect(a).toMatchObject({ kind: "decision", state: "doing", branch: "If yes", start: "2027-01-05", cost: 12.35, time: "3 months", who: "Aunt Lisa", where: "Fanshawe", color: "sky", saves: ["bi_1"], links: [{ id: "l1", url: "https://example.com/form", title: "Form" }] });
    expect(a.links).toHaveLength(1);
    // An old, plain step stays exactly as it was.
    expect(b).toEqual(step("b", null));
  });

  it("never waits in a circle, and forgets steps that are gone", () => {
    const f = flow(step("a", null, { needs: ["b"] }), step("b", null, { needs: ["a"] }), step("c", "b", { needs: ["b", "a"] }));
    expect(f.nodes.map((n) => n.needs)).toEqual([undefined, ["a"], ["a"]]);
    expect(couldNeed(f, "a", null)).toEqual([]);
    expect(couldNeed(f, "", "c").map((n) => n.id)).toEqual(["a", "b"]);
    expect("needs" in removeNode(f, "a").nodes[1]).toBe(false);
  });

  it("the next step waits for everything it needs", () => {
    const f = flow(step("a", null, { needs: ["b"] }), step("b", null), step("c", null, { state: "waiting" }));
    expect(flowProgress(f).next?.id).toBe("b");
    f.nodes[1].done = true;
    expect(flowProgress(f).next?.id).toBe("a");
    f.nodes[0].done = true;
    expect(flowProgress(f).next?.id).toBe("c");
  });

  it("picking an answer sets the other paths aside, and can be undone", () => {
    let f = flow(step("q", null, { kind: "decision" }), step("yes", "q", { cost: 100 }), step("no", "q", { cost: 40 }), step("after", "no", { cost: 60.1 }));
    expect(flowCost(f)).toEqual({ total: 200.1, totalMax: 200.1, done: 0, doneMax: 0 });
    f = choosePath(f, "q", "yes");
    expect([...skippedIn(f)].sort()).toEqual(["after", "no"]);
    expect(flowProgress(f)).toMatchObject({ done: 1, total: 2, next: { id: "yes" } });
    expect(flowCost(f)).toEqual({ total: 100, totalMax: 100, done: 0, doneMax: 0 });
    f = choosePath(f, "q", "no");
    expect([...skippedIn(f)]).toEqual(["yes"]);
    f = choosePath(f, "q", null);
    expect(skippedIn(f).size).toBe(0);
    expect(flowProgress(f)).toMatchObject({ done: 0, total: 4, next: { id: "q" } });
    expect(flowCost(flow(step("a", null)))).toBeNull();
  });
});
