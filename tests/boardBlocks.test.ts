import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { addEditor, boardsForViewer, createBoard, deleteBoard, listBoards, removeEditor } from "@/lib/boards";
import { addPiece, listPieces, removePiece, updatePiece } from "@/lib/boardBlocks";
import { cleanPiece, linkInfo, trackerNow, budgetSum } from "@/lib/boardPieces";
import { addNode, afterNode, childrenOf, cleanFlow, flowFromPhases, flowProgress, FLOW_TEMPLATES, removeNode, shiftNode, webLink } from "@/lib/flow";

const node = (id: string, parent: string | null, more = {}) => ({ id, parent, title: id, ...more });

describe("flow charts", () => {
  it("cleans steps, and brings loops and lost steps back to the goal", () => {
    const f = cleanFlow({ goal: "  Be   great ", nodes: [node("a", "b"), node("b", "a"), node("c", "nope"), node("c", null), { id: "d", title: " " }, node("e", "e"), node("f", "c", { link: "javascript:alert(1)", due: "2027-02-31" })] });
    expect(f.goal).toBe("Be great");
    expect(f.nodes.map((n) => n.id)).toEqual(["a", "b", "c", "e", "f"]);
    const reach = (p: string | null): number => childrenOf(f, p).reduce((n, x) => n + 1 + reach(x.id), 0);
    expect(reach(null)).toBe(5);
    expect(f.nodes[4]).toMatchObject({ parent: "c", link: null, due: null });
  });
  it("adds, inserts, removes and moves steps without losing any", () => {
    let f = cleanFlow({ goal: "g", nodes: [node("a", null), node("b", "a"), node("c", "a")] });
    const mid = addNode(f, "a", "mid", true);
    expect(childrenOf(mid.flow, "a").map((n) => n.title)).toEqual(["mid"]);
    expect(childrenOf(mid.flow, mid.id).map((n) => n.id)).toEqual(["b", "c"]);
    expect(afterNode(mid.flow, "a").size).toBe(4);
    expect(childrenOf(removeNode(mid.flow, mid.id), "a").map((n) => n.id)).toEqual(["b", "c"]);
    f = shiftNode(f, "c", -1);
    expect(childrenOf(f, "a").map((n) => n.id)).toEqual(["c", "b"]);
  });
  it("knows the next step and turns a roadmap into a chain", () => {
    const f = flowFromPhases({ goal: "Electrician", href: "/careers/electrician", phases: [{ title: "Explore", steps: [{ title: "x", done: true }] }, { title: "Qualify", steps: [{ title: "y" }] }] });
    expect(f.nodes[1].parent).toBe(f.nodes[0].id);
    expect(flowProgress(f)).toMatchObject({ done: 1, total: 2, pct: 50, next: { title: "Qualify" } });
    for (const t of Object.values(FLOW_TEMPLATES)) expect(cleanFlow(t.flow)).toEqual(t.flow);
  });
});

describe("pieces", () => {
  it("only keeps web links and names spreadsheets", () => {
    expect(webLink("docs.google.com/spreadsheets/d/1")).toBe("https://docs.google.com/spreadsheets/d/1");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "https://user:pw@bank.com", "hello", "file:///etc/passwd"]) expect(webLink(bad)).toBeNull();
    expect(cleanPiece("link", { url: "https://x.sharepoint.com/:x:/g/abc" })).toMatchObject({ title: "Spreadsheet" });
    expect(linkInfo("https://docs.google.com/spreadsheets/d/1").label).toBe("Google Sheet");
    expect(cleanPiece("link", { url: "nope" })).toHaveProperty("error");
  });
  it("does the sums, also when the goal is to go down", () => {
    const t = cleanPiece("tracker", { title: "Mile", start: "10", goal: 7, log: [{ at: "2027-01-02", value: 8.5 }, { at: "2027-01-01", value: 9 }] });
    expect("error" in t ? null : trackerNow(t)).toEqual({ now: 8.5, pct: 50 });
    const b = cleanPiece("budget", { target: "$1,000", items: [{ id: "a", text: "Flight", amount: "600.10", paid: true }, { id: "b", text: "Hotel", amount: 500 }] });
    expect("error" in b ? null : budgetSum(b)).toEqual({ total: 1100.1, totalMax: 1100.1, paid: 600.1, paidMax: 600.1, left: -100.1, leftMin: -100.1 });
  });
});

describe("who sees a plan", () => {
  beforeEach(freshDB);
  const people = async () => {
    const [a, b, c] = await Promise.all(["ann", "bo", "cy"].map((n) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" }))) as unknown as { id: string; username: string }[];
    for (const [x, y] of [[a, b], [b, a], [a, c], [c, a]]) await setFollow(x.id, y.username, true);
    return { a, b, c };
  };
  const booking = { type: "hotel", title: "Hotel", start: "2027-03-01", end: "2027-03-04", code: "SECRET99" };

  it("keeps your pieces yours, and in your download", async () => {
    const { a, b } = await people();
    const p = await addPiece(a.id, { kind: "booking", section: "Travel", data: booking, shared: true });
    expect(p).toMatchObject({ section: "travel", shared: false, mine: true });
    expect((await listPieces(b.id, null)).pieces).toEqual([]);
    await expect(updatePiece(b.id, p.id, { data: booking })).rejects.toThrow();
    await expect(removePiece(b.id, p.id)).rejects.toThrow();
    expect(JSON.stringify((await exportMyData(a.id)).boardPieces)).toContain("SECRET99");
  });

  it("shares only what you choose with people editing, never with visitors", async () => {
    const { a, b, c } = await people();
    const lb = await createBoard(a.id, { name: "Europe", visibility: "public" });
    await addEditor(a.id, lb.id, b.id);
    const secret = await addPiece(a.id, { kind: "booking", boardId: lb.id, data: booking });
    const open = await addPiece(a.id, { kind: "list", boardId: lb.id, data: { title: "Pack", items: [] }, shared: true });
    expect((await listPieces(b.id, lb.id)).pieces.map((p) => p.id)).toEqual([open.id]);
    await expect(updatePiece(b.id, secret.id, { data: booking })).rejects.toThrow();
    const edited = await updatePiece(b.id, open.id, { data: { title: "Pack light", items: [] } });
    expect(edited).toMatchObject({ mine: false, by: "ann", data: { title: "Pack light" } });
    await expect(updatePiece(b.id, open.id, { shared: false })).rejects.toThrow();
    await expect(removePiece(b.id, open.id)).rejects.toThrow();
    // Someone who can only view the board can't reach the pieces, and the shared view has none.
    await expect(listPieces(c.id, lb.id)).rejects.toThrow();
    await expect(addPiece(c.id, { kind: "note", boardId: lb.id, data: { text: "hi" } })).rejects.toThrow();
    const seen = JSON.stringify(await boardsForViewer(a.id, c.id));
    expect(seen).toContain("Europe");
    expect(seen).not.toMatch(/SECRET99|Pack light/);
    // Leaving takes your pieces home, private again.
    const bs = await addPiece(b.id, { kind: "note", boardId: lb.id, data: { text: "mine" }, shared: true });
    await removeEditor(a.id, lb.id, b.id);
    expect((await listPieces(a.id, lb.id)).pieces.some((p) => p.id === bs.id)).toBe(false);
    expect((await listPieces(b.id, null)).pieces).toMatchObject([{ id: bs.id, shared: false, boardId: null }]);
    await expect(updatePiece(b.id, open.id, { data: { title: "x", items: [] } })).rejects.toThrow();
  });

  it("keeps plans when a board is deleted, and won't overwrite a newer change", async () => {
    const { a, b } = await people();
    const lb = await createBoard(a.id, { name: "Trip" });
    const p = await addPiece(a.id, { kind: "note", boardId: lb.id, data: { text: "one" } });
    const two = await updatePiece(a.id, p.id, { data: { text: "two" }, base: p.updatedAt });
    await expect(updatePiece(a.id, p.id, { data: { text: "stale" }, base: p.updatedAt })).rejects.toMatchObject({ status: 409 });
    expect((await updatePiece(a.id, p.id, { data: { text: "three" }, base: two.updatedAt })).data).toMatchObject({ text: "three" });
    await deleteBoard(a.id, lb.id);
    expect((await listPieces(a.id, null)).pieces).toMatchObject([{ id: p.id, data: { text: "three" } }]);
    // A link to a board only works for boards you can open, and never to itself.
    const mine = await createBoard(a.id, { name: "Mine" });
    await expect(addPiece(b.id, { kind: "board", data: { boardId: mine.id } })).rejects.toThrow();
    await expect(addPiece(a.id, { kind: "board", boardId: mine.id, data: { boardId: mine.id } })).rejects.toThrow();
    await addPiece(a.id, { kind: "board", section: "travel", data: { boardId: mine.id } });
  });

  it("works before the table exists online", async () => {
    const { a } = await people();
    await (await db()).query("drop table board_blocks cascade");
    expect(await listPieces(a.id, null)).toEqual({ available: false, pieces: [] });
    await expect(addPiece(a.id, { kind: "note", data: { text: "x" } })).rejects.toMatchObject({ status: 503 });
    const lb = await createBoard(a.id, { name: "Trip" });
    await deleteBoard(a.id, lb.id);
    expect((await listBoards(a.id)).boards).toEqual([]);
    expect((await exportMyData(a.id)).boardPieces).toEqual([]);
  });
});
