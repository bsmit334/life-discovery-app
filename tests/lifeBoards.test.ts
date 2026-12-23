import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { deleteBoardItem, exportMyData, listBoard, saveToBoard, signup } from "@/lib/services";
import { addPiece, listPieces } from "@/lib/boardBlocks";
import { getBoardStyle } from "@/lib/boardStyle";
import { setFollow } from "@/lib/social";
import { cleanStyle, weave } from "@/lib/boardTheme";
import { addEditor, boardsForViewer, createBoard, deleteBoard, foldBoard, inviteOptions, listBoards, othersOnBoard, removeEditor, updateBoard } from "@/lib/boards";

const two = async () => {
  const a = await signup({ email: "lb1@test.dev", name: "Ann", password: "test-pass-1" });
  const b = await signup({ email: "lb2@test.dev", name: "Bo", password: "test-pass-1" });
  return { a, b } as Record<"a" | "b", { id: string; username: string }>;
};
const someIdeas = async (n: number) => (await (await db()).query("select id from activities where status = 'published' order by id limit $1", [n])).map((r) => r.id as string);

describe("your own words and photos", () => {
  it("keeps clean cards and drops junk", () => {
    const s = cleanStyle({
      cards: [
        { id: "c_good0001", kind: "quote", text: "  Say yes  ", color: "#EFE9E1", section: "Travel" },
        { id: "c_good0001", kind: "label", text: "duplicate id" },
        { id: "bad id", kind: "quote", text: "bad id" },
        { id: "c_kind0001", kind: "banner", text: "unknown kind" },
        { id: "c_empty001", kind: "big", text: "   " },
        { id: "c_photo001", kind: "photo", text: "", photo: "javascript:alert(1)" },
        { id: "c_photo002", kind: "photo", text: "Me", photo: "https://images.unsplash.com/photo-1?w=400", color: "red" },
        { id: "c_long0001", kind: "hand", text: "x".repeat(500) },
      ],
    });
    expect(s.cards.map((c) => c.id)).toEqual(["c_good0001", "c_photo002", "c_long0001"]);
    expect(s.cards[0]).toMatchObject({ text: "Say yes", color: "#efe9e1", section: "travel" });
    expect(s.cards[1].color).toBe("#efe9e1");
    expect(s.cards[2].text.length).toBe(160);
  });

  it("new looks and layouts are accepted", () => {
    const s = cleanStyle({ theme: "studio", layout: "vision" });
    expect([s.theme, s.layout]).toEqual(["studio", "vision"]);
    expect(cleanStyle({ layout: "scrapbook", theme: "afterdark" }).layout).toBe("scrapbook");
  });

  it("spreads new cards through the board instead of piling them on top", () => {
    const items = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id }));
    const out = weave(items, [{ id: "c_1" }, { id: "c_2" }], []).map((x) => x.id);
    expect(out).toHaveLength(8);
    expect(out[0]).not.toBe("c_1");
    expect(out.indexOf("c_2")).toBeGreaterThan(out.indexOf("c_1"));
    // A card you've placed stays where you put it.
    expect(weave(items, [{ id: "c_1" }], ["c_1", "a"]).map((x) => x.id)[0]).not.toBe("c_1");
    expect(weave(items, [{ id: "c_1" }], ["c_1", "a"]).map((x) => x.id).indexOf("c_1")).toBe(items.length - 1);
  });
});

describe("more than one board", () => {
  beforeEach(freshDB);

  it("makes private boards by default and only takes your own saves", async () => {
    const { a, b } = await two();
    const ideas = await someIdeas(3);
    const mine = await Promise.all(ideas.map((id) => saveToBoard(a.id, id)));
    const theirs = await saveToBoard(b.id, ideas[0]);
    const lb = await createBoard(a.id, { name: "Summer", itemIds: [mine[0].id, theirs.id] });
    expect(lb.visibility).toBe("private");
    expect(lb.itemIds).toEqual([mine[0].id]);
    await expect(updateBoard(a.id, lb.id, { add: theirs.id })).rejects.toThrow();
    await expect(updateBoard(b.id, lb.id, { name: "Hijack" })).rejects.toThrow();
    const up = await updateBoard(a.id, lb.id, { add: mine[1].id, style: { layout: "scrapbook", cards: [{ id: "c_abcd1234", kind: "quote", text: "Hi" }] } });
    expect(up.itemIds).toEqual([mine[1].id, mine[0].id]);
    expect(up.style.layout).toBe("scrapbook");
    expect((await listBoards(b.id)).boards).toHaveLength(0);
  });

  it("shows a board only to who it's for, and never notes", async () => {
    const { a, b } = await two();
    const [idea] = await someIdeas(1);
    const item = await saveToBoard(a.id, idea);
    await (await db()).query("update board_items set notes = 'secret plan' where id = $1", [item.id]);
    const lb = await createBoard(a.id, { name: "Public one", itemIds: [item.id] });
    expect(await boardsForViewer(a.id, b.id)).toHaveLength(0);
    await updateBoard(a.id, lb.id, { visibility: "friends" });
    expect(await boardsForViewer(a.id, b.id)).toHaveLength(0);
    await setFollow(a.id, b.username, true);
    await setFollow(b.id, a.username, true);
    const seen = await boardsForViewer(a.id, b.id);
    expect(seen).toHaveLength(1);
    expect(JSON.stringify(seen)).not.toContain("secret plan");
    expect(seen[0].tiles[0].title).toBe(item.title);
    await updateBoard(a.id, lb.id, { visibility: "public" });
    expect(await boardsForViewer(a.id, "guest")).toHaveLength(0);
  });

  it("removing a save takes it off your other boards; export and delete include boards", async () => {
    const { a } = await two();
    const [idea] = await someIdeas(1);
    const item = await saveToBoard(a.id, idea);
    const lb = await createBoard(a.id, { name: "One", itemIds: [item.id] });
    await deleteBoardItem(a.id, item.id);
    expect((await listBoards(a.id)).boards[0].itemIds).toEqual([]);
    const data = (await exportMyData(a.id)) as Record<string, unknown>;
    expect((data.otherBoards as unknown[]).length).toBe(1);
    await deleteBoard(a.id, lb.id);
    expect((await listBoards(a.id)).boards).toHaveLength(0);
  });
});

describe("boards you make together", () => {
  beforeEach(freshDB);

  it("lets invited friends add their own saves and change the look, but not rename, share or delete", async () => {
    const { a, b } = await two();
    const c = await signup({ email: "lb3@test.dev", name: "Cy", password: "test-pass-1" }) as unknown as { id: string; username: string };
    const ideas = await someIdeas(3);
    const aItem = await saveToBoard(a.id, ideas[0]);
    const bItem = await saveToBoard(b.id, ideas[1]);
    const cItem = await saveToBoard(c.id, ideas[2]);
    await (await db()).query("update board_items set notes = 'bo secret' where id = $1", [bItem.id]);
    const lb = await createBoard(a.id, { name: "Summer", visibility: "public", itemIds: [aItem.id] });
    // Only friends can be invited.
    await expect(addEditor(a.id, lb.id, b.id)).rejects.toThrow(/friends/);
    await setFollow(a.id, b.username, true);
    await setFollow(b.id, a.username, true);
    expect((await inviteOptions(a.id, lb.id)).map((p) => p.id)).toEqual([b.id]);
    const withB = await addEditor(a.id, lb.id, b.id);
    expect(withB.editors.map((e) => e.id)).toEqual([b.id]);
    // Bo sees it among their boards, as an editor.
    const hers = (await listBoards(b.id)).boards;
    expect(hers).toHaveLength(1);
    expect(hers[0]).toMatchObject({ role: "editor", owner: { id: a.id } });
    // Bo adds their own save and changes the look; can't add someone else's, rename, share or delete.
    const up = await updateBoard(b.id, lb.id, { add: bItem.id, style: { layout: "torn" } });
    expect(up.itemIds).toEqual([bItem.id, aItem.id]);
    expect(up.style.layout).toBe("torn");
    await expect(updateBoard(b.id, lb.id, { add: aItem.id })).rejects.toThrow();
    await expect(updateBoard(b.id, lb.id, { add: cItem.id })).rejects.toThrow();
    await expect(updateBoard(b.id, lb.id, { name: "Mine now" })).rejects.toThrow();
    // The title on the board is its name, whatever an editor's look says, and it follows a rename.
    expect((await updateBoard(b.id, lb.id, { style: { title: "Mine now" } })).style.title).toBe("Summer");
    await updateBoard(a.id, lb.id, { name: "  Summer   2027 " });
    expect((await listBoards(b.id)).boards[0]).toMatchObject({ name: "Summer 2027", style: { title: "Summer 2027", layout: "torn" } });
    expect((await updateBoard(a.id, lb.id, { name: "  " })).name).toBe("Summer 2027");
    await expect(updateBoard(b.id, lb.id, { visibility: "private" })).rejects.toThrow();
    await expect(deleteBoard(b.id, lb.id)).rejects.toThrow();
    await expect(addEditor(b.id, lb.id, c.id)).rejects.toThrow();
    // Strangers can't edit.
    await expect(updateBoard(c.id, lb.id, { style: { layout: "grid" } })).rejects.toThrow();
    // Ann replacing her own saves keeps Bo's.
    expect((await updateBoard(a.id, lb.id, { itemIds: [] })).itemIds).toEqual([bItem.id]);
    // Ann gets Bo's save to show, without Bo's notes.
    const others = await othersOnBoard(a.id, (await listBoards(a.id)).boards[0]);
    expect(others.map((r) => r.id)).toEqual([bItem.id]);
    expect(JSON.stringify(others)).not.toContain("bo secret");
    // Visitors see both people's saves, never notes.
    const seen = await boardsForViewer(a.id, c.id);
    expect(seen[0].tiles.map((t) => t.id)).toEqual([bItem.id]);
    expect(JSON.stringify(seen)).not.toContain("bo secret");
    // Bo leaves: their saves come off, and the board leaves their list.
    await removeEditor(b.id, lb.id, undefined);
    expect((await listBoards(b.id)).boards).toHaveLength(0);
    expect((await listBoards(a.id)).boards[0].itemIds).toEqual([]);
    expect(await boardsForViewer(a.id, c.id).then((x) => x[0].tiles)).toEqual([]);
  });

  it("a deleted save leaves shared boards too, and the owner can remove an editor", async () => {
    const { a, b } = await two();
    await setFollow(a.id, b.username, true);
    await setFollow(b.id, a.username, true);
    const [idea] = await someIdeas(1);
    const bItem = await saveToBoard(b.id, idea);
    const lb = await createBoard(a.id, { name: "Us" });
    await addEditor(a.id, lb.id, b.id);
    await updateBoard(b.id, lb.id, { add: bItem.id });
    await deleteBoardItem(b.id, bItem.id);
    expect((await listBoards(a.id)).boards[0].itemIds).toEqual([]);
    await removeEditor(a.id, lb.id, b.id);
    expect((await listBoards(a.id)).boards[0].editors).toEqual([]);
    await expect(removeEditor(b.id, lb.id, a.id)).rejects.toThrow();
  });
});

describe("your own shapes and folders", () => {
  it("keeps shapes you add, with an optional short word", () => {
    const s = cleanStyle({ cards: [
      { id: "c_shape001", kind: "shape", shape: "star", text: "2027", color: "#f4d35e" },
      { id: "c_shape002", kind: "shape", shape: "hexagon", text: "", color: "#e86a4a" },
      { id: "c_shape003", kind: "shape", text: "x".repeat(60) },
    ] });
    expect(s.cards.map((c) => [c.shape, c.text, c.color])).toEqual([["star", "2027", "#f4d35e"], ["circle", "", "#e86a4a"], ["circle", "x".repeat(24), "#efe9e1"]]);
  });

  it("nests sections as folders, without loops or going too deep", () => {
    const s = cleanStyle({ sections: [
      { key: "travel", name: "Travel" },
      { key: "europe", name: "Europe", parent: "travel", font: "serif", bgColor: "#E3EEFA", overlap: 2 },
      { key: "italy", name: "Italy", parent: "europe" },
      { key: "rome", name: "Rome", parent: "italy" },
      { key: "a", name: "A", parent: "b" },
      { key: "b", name: "B", parent: "a" },
      { key: "lost", name: "Lost", parent: "nowhere" },
    ] });
    const by = Object.fromEntries(s.sections.map((x) => [x.key, x]));
    expect(by.europe).toMatchObject({ parent: "travel", font: "serif", bgColor: "#e3eefa", overlap: 2 });
    expect(by.italy.parent).toBe("europe");
    expect(by.rome.parent).toBeNull();
    expect([by.a.parent, by.b.parent].filter(Boolean).length).toBeLessThan(2);
    expect(by.lost.parent).toBeNull();
  });
});

describe("collage layouts", () => {
  it("keeps known shapes and overlap, drops the rest", async () => {
    const { cleanStyle } = await import("@/lib/boardTheme");
    const s = cleanStyle({ layout: "torn", overlap: 2, shapes: { brd_1: "circle", brd_2: "hexagon", "bad id!": "arch" } });
    expect(s.layout).toBe("torn");
    expect(s.overlap).toBe(2);
    expect(s.shapes).toEqual({ brd_1: "circle" });
    expect(cleanStyle({ overlap: 7 }).overlap).toBe(1);
  });
});

describe("one board for everything", () => {
  it("moves a separate board into the Life Board with its saves, words, plans and look, and removes links to it", async () => {
    await freshDB();
    const { a, b } = await two();
    const [x, y] = await someIdeas(2);
    const s1 = await saveToBoard(a.id, x, "want_to_try"), s2 = await saveToBoard(a.id, y, "want_to_try");
    const lb = await createBoard(a.id, { name: "Career", itemIds: [s1.id] });
    await updateBoard(a.id, lb.id, { style: { theme: "night", layout: "pinned", cards: [{ id: "c_good0001", kind: "quote", text: "Say yes" }] } });
    await addPiece(a.id, { kind: "note", section: "", boardId: lb.id, data: { text: "Call Sam" } });
    await addPiece(a.id, { kind: "board", section: "", data: { boardId: lb.id } });
    await expect(foldBoard(b.id, lb.id)).rejects.toThrow();
    expect(await foldBoard(a.id, lb.id)).toEqual({ section: "career" });
    const { style } = await getBoardStyle(a.id);
    expect(style.sections).toMatchObject([{ key: "career", name: "Career", theme: "night", layout: "pinned" }]);
    expect(style.cards[0]).toMatchObject({ text: "Say yes", section: "career" });
    const items = await listBoard(a.id);
    expect(items.find((i) => i.id === s1.id)!.theme).toBe("career");
    expect(items.find((i) => i.id === s2.id)!.theme).toBe(s2.theme);
    expect((await listPieces(a.id, null)).pieces.map((p) => [p.kind, p.section])).toEqual([["note", "career"]]);
    expect((await listBoards(a.id)).boards).toEqual([]);
  });
});
