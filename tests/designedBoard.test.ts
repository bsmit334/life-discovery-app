import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { saveToBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { getBoardStyle, saveBoardStyle } from "@/lib/boardStyle";
import { addPiece } from "@/lib/boardBlocks";
import { boardForViewer, followingFeed, setBoardVisibility } from "@/lib/sharing";
import { boardsForViewer, createBoard, designedBoard, previewBoard, updateBoard } from "@/lib/boards";
import { cleanStyle, sectionTileId } from "@/lib/boardTheme";
import { hiddenSections, isFolder, lookIn, placesIn } from "@/lib/boardView";

type U = { id: string; username: string };
const person = (n: string) => signup({ email: `${n}@look.dev`, name: `${n} Test`, password: "test-pass-1" }) as unknown as Promise<U>;
async function cast(saves = 3) {
  const [ann, bo] = [await person("Ann"), await person("Bo")];
  await setFollow(bo.id, ann.username, true);
  const ids = (await (await db()).query("select id from activities where status = 'published' order by id limit $1", [saves])).map((r) => r.id as string);
  const items = [];
  for (const i of ids) items.push(await saveToBoard(ann.id, i));
  const file = async (id: string, theme: string) => (await db()).query("update board_items set theme = $2 where id = $1", [id, theme]);
  return { ann, bo, items, file };
}
const card = (id: string, text: string, section: string | null = null) => ({ id, kind: "quote", text, color: "#ffffff", photo: null, section });

describe("your Life Board on your profile, the way you designed it", () => {
  beforeEach(freshDB);

  it("a board that was already open keeps the simple grid until its owner chooses", async () => {
    const { ann, bo } = await cast();
    await saveBoardStyle(ann.id, { layout: "torn", cards: [card("c_word1", "I am brave")] });
    await setBoardVisibility(ann.id, "public");
    expect(await designedBoard(ann.id, bo.id)).toBeNull();
    expect((await boardForViewer(ann.id, bo.id))!.length).toBe(3);
    await setBoardVisibility(ann.id, "public", { look: true, plans: false });
    const seen = (await designedBoard(ann.id, bo.id))!;
    expect(seen.style.layout).toBe("torn");
    expect(seen.style.cards.map((c) => c.text)).toEqual(["I am brave"]);
    expect(seen.tiles).toHaveLength(3);
    expect(await designedBoard(ann.id, "guest")).toBeNull();
  });

  it("saving how the board looks can't change what others see, and going private forgets the choice", async () => {
    const { ann, bo } = await cast();
    await setBoardVisibility(ann.id, "public");
    await saveBoardStyle(ann.id, { look: true, plans: true, theme: "night" });
    expect(await designedBoard(ann.id, bo.id)).toBeNull();
    await setBoardVisibility(ann.id, "public", { look: true, plans: true });
    await saveBoardStyle(ann.id, { theme: "sage" });
    expect((await getBoardStyle(ann.id)).style).toMatchObject({ look: true, plans: true, theme: "sage" });
    await setBoardVisibility(ann.id, "private");
    expect(await designedBoard(ann.id, bo.id)).toBeNull();
    await setBoardVisibility(ann.id, "public");
    expect(await designedBoard(ann.id, bo.id)).toBeNull();
  });

  it("goals and plans only show when asked for, without what's inside them", async () => {
    const { ann, bo, items } = await cast();
    await addPiece(ann.id, { kind: "flow", data: { goal: "Run a marathon", why: "WHYSECRET", targetDate: "2027-05-01", saves: [items[0].id, "someone-else"], href: null, nodes: [{ id: "n1", parent: null, title: "Buy shoes", note: "NOTESECRET", done: true, due: "2027-01-02", link: "https://secret.example/x", tasks: [{ id: "t1", text: "TASKSECRET", done: false }], cost: 180, who: "WHOSECRET", where: "WHERESECRET", start: "2027-01-01" }] } });
    await addPiece(ann.id, { kind: "note", data: { title: "Door", text: "CODESECRET" } });
    await addPiece(ann.id, { kind: "booking", data: { title: "HOTELSECRET", type: "hotel" } });
    await addPiece(ann.id, { kind: "tracker", data: { title: "Savings", unit: "$", start: 0, goal: 1000, log: [{ at: "2026-12-01", value: 50 }, { at: "2026-12-20", value: 400 }] } });
    await setBoardVisibility(ann.id, "public", { look: true, plans: false });
    expect((await designedBoard(ann.id, bo.id))!.pieces).toEqual([]);
    await setBoardVisibility(ann.id, "public", { look: true, plans: true });
    const seen = (await designedBoard(ann.id, bo.id))!, text = JSON.stringify(seen);
    expect(seen.pieces.map((p) => p.kind).sort()).toEqual(["flow", "tracker"]);
    expect(text).toContain("Buy shoes");
    expect(text).not.toMatch(/SECRET|secret\.example|2027-0|2026-12-(01|20)"|someone-else|180/);
    // Taken off the board: gone for others too.
    await saveBoardStyle(ann.id, { off: [seen.pieces[0].id] });
    expect((await designedBoard(ann.id, bo.id))!.pieces).toHaveLength(1);
  });

  it("a section taken off, or with nothing others can see in it, isn't mentioned anywhere", async () => {
    const { ann, bo, items, file } = await cast();
    await file(items[0].id, "career");
    await file(items[1].id, "ex stuff");
    await saveBoardStyle(ann.id, {
      sections: [{ key: "career", name: "My career" }, { key: "ex stuff", name: "Hidden thing" }, { key: "fitness progress", name: "Fitness photos" }],
      cards: [card("c_word2", "HIDDENWORDS", "ex stuff")], off: [sectionTileId("ex stuff")],
      free: { [sectionTileId("career")]: { x: 1, y: 2, w: 20 }, [sectionTileId("fitness progress")]: { x: 3, y: 2, w: 20 }, [`career.${items[0].id}`]: { x: 5, y: 5, w: 30 }, "ex-stuff.x1": { x: 1, y: 1, w: 9 } },
    });
    await setBoardVisibility(ann.id, "public", { look: true, plans: true });
    const seen = (await designedBoard(ann.id, bo.id))!, text = JSON.stringify(seen);
    expect(seen.folders).toEqual(["career"]);
    expect(seen.style.sections.map((x) => x.name)).toEqual(["My career"]);
    expect(Object.keys(seen.style.free).sort()).toEqual([sectionTileId("career"), `career.${items[0].id}`].sort());
    expect(text).not.toMatch(/ex.stuff|Hidden thing|HIDDENWORDS|Fitness photos|fitness.progress/);
    expect(seen.tiles.map((t) => t.id)).not.toContain(items[1].id);
    // The grid and the feed leave it out as well.
    expect((await boardForViewer(ann.id, bo.id))!.map((t) => t.id)).not.toContain(items[1].id);
    expect(JSON.stringify((await followingFeed(bo.id)).items)).not.toContain(items[1].id);
  });

  it("previews are only for your own boards, and don't open anything", async () => {
    const { ann, bo, items } = await cast();
    const b = await createBoard(ann.id, { name: "Trip", itemIds: [items[0].id] });
    await addPiece(ann.id, { kind: "list", boardId: b.id, data: { title: "Pack", items: [{ id: "a1", text: "Boots", done: true }] } });
    expect((await previewBoard(ann.id, null, true)).tiles).toHaveLength(3);
    expect((await previewBoard(ann.id, b.id, true)).pieces).toHaveLength(1);
    expect((await previewBoard(ann.id, b.id, false)).pieces).toHaveLength(0);
    await expect(previewBoard(bo.id, b.id, true)).rejects.toThrow();
    expect(await designedBoard(ann.id, bo.id, { plans: true })).toBeNull();
    expect(await boardsForViewer(ann.id, bo.id)).toEqual([]);
    await updateBoard(ann.id, b.id, { visibility: "public" });
    await updateBoard(ann.id, b.id, { style: { plans: true } });
    expect((await boardsForViewer(ann.id, bo.id))[0].pieces).toEqual([]);
    await updateBoard(ann.id, b.id, { plans: true });
    expect((await boardsForViewer(ann.id, bo.id))[0].pieces).toHaveLength(1);
    await updateBoard(ann.id, b.id, { visibility: "private" });
    await updateBoard(ann.id, b.id, { visibility: "public" });
    expect((await boardsForViewer(ann.id, bo.id))[0].pieces).toEqual([]);
  });
});

describe("putting a board together", () => {
  it("sections follow the board, then what they set themselves", () => {
    const s = cleanStyle({ theme: "night", layout: "free", bgColor: "#112233", sections: [{ key: "gym", name: "Gym", theme: "mint" }, { key: "legs", name: "Legs", parent: "gym", layout: "grid" }], free: { "gym.a": { x: 1, y: 1, w: 10 }, b: { x: 2, y: 2, w: 10 } } });
    expect(lookIn(s, null)).toBe(s);
    expect(lookIn(s, "gym")).toMatchObject({ theme: "mint", layout: "free", bgColor: null });
    expect(lookIn(s, "legs")).toMatchObject({ theme: "mint", layout: "grid" });
    expect(lookIn(s, "food")).toMatchObject({ theme: "night", layout: "layered", bgColor: "#112233" });
    expect(Object.keys(placesIn(s, "gym"))).toEqual(["a"]);
    expect(Object.keys(placesIn(s, null))).toEqual(["b"]);
    expect([...hiddenSections({ ...s, off: [sectionTileId("gym")] })].sort()).toEqual(["gym", "legs"]);
  });
  it("kinds of saves gather only on a fuller board", () => {
    const s = cleanStyle({}), n = (k: number) => Array.from({ length: k }, () => ({ theme: "food" }));
    expect(isFolder(s, "food", n(8))).toBe(false);
    expect(isFolder(s, "food", n(9))).toBe(true);
    expect(isFolder(s, "my ideas", n(9))).toBe(false);
    expect(isFolder({ ...s, flat: ["food"] }, "food", n(9))).toBe(false);
  });
});
