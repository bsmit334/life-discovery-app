import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { deleteBoardItem, exportMyData, saveToBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { cleanStyle, weave } from "@/lib/boardTheme";
import { boardsForViewer, createBoard, deleteBoard, listBoards, updateBoard } from "@/lib/boards";

const two = async () => {
  const a = await signup({ email: "lb1@test.dev", name: "Ann", password: "password1" });
  const b = await signup({ email: "lb2@test.dev", name: "Bo", password: "password1" });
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
