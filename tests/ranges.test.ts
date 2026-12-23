import { describe, expect, it } from "vitest";
import { dollarRange, readRange, readTime, sayTime, shortRange, twoBoxes } from "@/lib/ranges";
import { budgetLeft, budgetSum, cleanPiece, trackerGoal, trackerNow, type Budget, type Tracker } from "@/lib/boardPieces";
import { cleanFlow, flowCost, flowTime } from "@/lib/flow";

const r = (from: number, to = from) => ({ from, to });
const budget = (x: unknown) => cleanPiece("budget", x) as Budget;

describe("one value or a range", () => {
  it("reads amounts the way people write them", () => {
    for (const [s, want] of [
      ["250", r(250)], ["$1,250.50", r(1250.5)], ["$50 to $100", r(50, 100)], ["50-100", r(50, 100)], ["$50 – $100", r(50, 100)], ["100 or 50", r(50, 100)],
      ["up to 80", r(0, 80)], ["Under $80", r(0, 80)], ["about 40", r(40)], ["~$40", r(40)], ["2-3k", r(2000, 3000)], ["1.5k", r(1500)], ["500 to 1k", r(500, 1000)], ["-20", r(-20)], [".5", r(0.5)],
      ["", null], ["lots", null], ["50 to", null], ["50 100", null], ["1.2.3", null], [NaN, null], [null, null],
    ] as const) expect([s, readRange(s)]).toEqual([s, want]);
  });
  it("puts two boxes together", () => {
    expect(twoBoxes("50", "100")).toEqual(r(50, 100));
    expect(twoBoxes("100", "50")).toEqual(r(50, 100));
    expect(twoBoxes("50-100", "")).toEqual(r(50, 100));
    expect(twoBoxes("", "100")).toEqual(r(0, 100));
    expect(twoBoxes(40, undefined)).toEqual(r(40));
    expect(twoBoxes("", null)).toBeNull();
    expect(twoBoxes("50", "lots")).toBe("bad");
  });
  it("says them", () => {
    expect([dollarRange(50, 100), dollarRange(50, 50), dollarRange(50), shortRange(1000, 1500.5)]).toEqual(["$50 to $100", "$50", "$50", "$1,000–$1,500.50"]);
  });
  it("reads times, and leaves alone what isn't one", () => {
    for (const [s, want] of [
      ["1 to 2 hours", "1 to 2 hours"], ["1-2 hrs", "1 to 2 hours"], ["30 min to 1 hour", "30 to 60 minutes"], ["about a week", "1 week"], ["3 months", "3 months"], ["2 – 3 weeks", "2 to 3 weeks"], ["18 months", "18 months"], ["45 minutes", "45 minutes"], ["1 day", "1 day"],
    ]) expect([s, sayTime(readTime(s)!)]).toEqual([s, want]);
    for (const s of ["", undefined, "every Sunday", "1 hour a day for 3 months", "2 to 3", "soon"]) expect(readTime(s)).toBeNull();
  });
});

describe("budgets with ranges", () => {
  const b = budget({ targetFrom: "800", target: "1000", items: [
    { id: "a", text: "Flights", amount: "300", amountMax: "500" }, { id: "b", text: "Hotel", amount: 400 }, { id: "c", text: "Food", amount: "50 to 150", paid: true, spent: 90 }, { id: "d", text: "Tips", amount: "oops" },
  ] });
  it("adds up both ends, and uses what a range really came to", () => {
    expect(b).toMatchObject({ target: 1000, targetFrom: 800 });
    expect(b.items[1]).toEqual({ id: "b", text: "Hotel", amount: 400, paid: false });
    expect(budgetSum(b)).toEqual({ total: 790, totalMax: 990, paid: 90, paidMax: 90, left: 210, leftMin: 10 });
    expect(cleanPiece("budget", b)).toEqual(b);
  });
  it("says what's left, and warns when it could go over", () => {
    expect(budgetLeft(budgetSum(b))).toBe("$10 to $210 left");
    expect(budgetLeft(budgetSum({ ...b, target: 900 }))).toBe("could go $90 over");
    expect(budgetLeft(budgetSum({ ...b, target: 700 }))).toBe("$90 to $290 over");
    expect(budgetLeft(budgetSum({ ...b, target: null }))).toBe("");
  });
  it("forgets what it came to when it isn't paid or isn't a range", () => {
    const x = budget({ items: [{ id: "a", text: "A", amount: 1, amountMax: 2, spent: 2 }, { id: "b", text: "B", amount: 5, paid: true, spent: 9 }] });
    expect(x.items.map((i) => i.spent)).toEqual([undefined, undefined]);
    expect(x.target).toBeNull();
  });
});

describe("progress goals with a range", () => {
  const t = (x: object) => cleanPiece("tracker", { title: "x", log: [], ...x }) as Tracker;
  it("gets there at the nearer end, going up or down", () => {
    const down = t({ start: 180, goal: 150, goalTo: 155, log: [{ at: "2026-12-01", value: 155 }] });
    expect([down.goal, down.goalTo, trackerNow(down).pct, trackerGoal(down)]).toEqual([155, 150, 100, [150, 155]]);
    expect(t({ start: 0, goal: "10-12" })).toMatchObject({ goal: 10, goalTo: 12 });
    expect(t({ start: 0, goal: 10 })).not.toHaveProperty("goalTo");
    expect(cleanPiece("tracker", down)).toEqual(down);
    expect(cleanPiece("tracker", { start: 152, goal: 150, goalTo: 155 })).toHaveProperty("error");
  });
});

describe("flow charts with ranges", () => {
  const step = (id: string, parent: string | null, x: object = {}) => ({ id, parent, title: id, done: false, tasks: [], ...x });
  const flow = (...nodes: object[]) => cleanFlow({ goal: "G", nodes });
  it("adds up costs at both ends", () => {
    const f = flow(step("a", null, { cost: 50, costMax: 100, done: true }), step("b", "a", { cost: 20 }), step("c", "b", { cost: 9, costMax: 5 }), step("d", "c", { costMax: 7 }));
    expect(f.nodes.map((n) => n.costMax)).toEqual([100, undefined, undefined, undefined]);
    expect(flowCost(f)).toEqual({ total: 79, totalMax: 129, done: 50, doneMax: 100 });
  });
  it("follows the longest way through for time, and leaves out paths not picked", () => {
    const steps = [step("a", null, { time: "1 to 2 months" }), step("b", "a", { time: "3 months" }), step("c", "a", { time: "1 week" }), step("d", "c", { time: "2-4 months" }), step("e", null, { time: "a year", state: "skipped" })];
    expect(sayTime(flowTime(flow(...steps))!)).toBe("4 to 6 months");
    expect(flowTime(flow(...steps))!.some).toBe(false);
    expect(flowTime(flow(...steps, step("f", null)))!.some).toBe(true);
    expect(flowTime(flow(step("a", null, { time: "whenever" })))).toBeNull();
    // Waiting on another step counts too, and a loop doesn't hang.
    expect(sayTime(flowTime(flow(step("a", null, { time: "2 days" }), step("b", null, { time: "3 days", needs: ["a"] })))!)).toBe("5 days");
    expect(flowTime(flow(step("a", null, { time: "2 days", needs: ["b"] }), step("b", null, { time: "3 days", needs: ["a"] })))).not.toBeNull();
  });
});
