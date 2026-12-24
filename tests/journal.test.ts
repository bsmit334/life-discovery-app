import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { addDays, cityToday } from "@/lib/dates";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { addEditor, createBoard, removeEditor } from "@/lib/boards";
import { addPiece, listPieces, removePiece, updatePiece } from "@/lib/boardBlocks";
import { listPhotos, myPhotos, readPhoto } from "@/lib/boardPhotos";
import { getPrivate } from "@/lib/storage";
import { addPagePhoto, deletePage, goalLog, journalPeeks, listPages, readPage, savePage } from "@/lib/journalStore";
import { JOURNAL_KITS, PAGE_COLOURS, cleanJournal, goalNow, inkOn, mondayOf, pageName, peekWith, relog, type JournalPage } from "@/lib/journalKinds";
import { contrast } from "@/lib/boardTheme";

const jpeg = (n = 200) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; };
const today = cityToday();
const names: Record<string, string> = {};
const join = async (name: string) => {
  const u = (await signup({ email: `${name}@test.dev`, name, password: "test-pass-123" })) as { id: string; username: string };
  names[u.id] = u.username;
  return u.id;
};
const saved = (r: Awaited<ReturnType<typeof savePage>>): JournalPage => { if (!("page" in r)) throw new Error("conflict"); return r.page; };

describe("what a journal is made of", () => {
  it("cleans what's sent, and the ready-made ones are already clean", () => {
    expect(cleanJournal({ every: "week", color: "red", font: "constructor", paper: "x", questions: [{ id: "a", text: " Best  part " }, { id: "a", text: "again" }, { id: "b", text: " " }] }))
      .toEqual({ title: "Weekly journal", every: "week", color: null, font: "clean", paper: "plain", questions: [{ id: "a", text: "Best part" }], goals: [], words: true, mood: true, photos: true, did: true, cover: false });
    for (const k of JOURNAL_KITS) expect(cleanJournal(k.journal)).toEqual(k.journal);
  });
  it("files weeks under their Monday and names pages", () => {
    expect(["2026-12-20", "2026-12-21", "2026-12-27"].map(mondayOf)).toEqual(["2026-12-14", "2026-12-21", "2026-12-21"]);
    expect(pageName("day", "2026-12-22", "2026-12-23").big).toBe("Yesterday");
    expect(pageName("week", "2026-12-28", "2027-01-02")).toMatchObject({ big: "This week", small: expect.stringContaining("2027") });
  });
  it("always writes in an ink you can read", () => {
    for (const c of [...PAGE_COLOURS, "#808080", "#ff0000", "#00ff00", "#777777"]) expect(contrast(inkOn(c), c), c).toBeGreaterThanOrEqual(4.5);
  });
  it("keeps the tile's count right", () => {
    const pg = { every: "day" as const, day: today, mood: 4, photos: [], goals: [] };
    const one = peekWith(undefined, false, pg, true);
    expect(one).toMatchObject({ count: 1, recent: [{ day: today, mood: 4 }] });
    expect(peekWith(one, true, { ...pg, mood: 2 }, true)).toMatchObject({ count: 1, recent: [{ mood: 2 }] });
    expect(peekWith(one, true, pg, false)).toMatchObject({ count: 0, recent: [] });
  });
});

describe("the pages", () => {
  let ann: string, bo: string, j: string;
  beforeEach(async () => {
    await freshDB();
    ann = await join("ann"); bo = await join("bo");
    j = (await addPiece(ann, { kind: "journal", data: JOURNAL_KITS[0].journal })).id;
  });
  const write = (text: string, more = {}) => savePage(ann, j, { every: "day", day: today, text, ...more });

  it("saves, reads back, and takes out a page with nothing left on it", async () => {
    expect((await readPage(ann, j, "day", today)).updatedAt).toBeNull();
    saved(await write("  "));
    expect((await listPages(ann, j)).pages).toEqual([]);
    const p = saved(await write("Snow today\nCold", { mood: 4, answers: [{ id: "q1", q: "Best part?", text: "Skating" }] }));
    expect(await readPage(ann, j, "day", today)).toEqual(p);
    expect(p).toMatchObject({ text: "Snow today\nCold", mood: 4, answers: [{ id: "q1", q: "Best part?", text: "Skating" }] });
    expect((await listPages(ann, j)).pages).toEqual([{ every: "day", day: today, mood: 4, peek: "Snow today Cold", photos: 0, goals: 0 }]);
    expect((await journalPeeks(ann)).peeks[j]).toEqual({ count: 1, recent: [{ every: "day", day: today, mood: 4, goals: [] }], photo: null });
    saved(await write("", { base: p.updatedAt }));
    expect((await listPages(ann, j)).pages).toEqual([]);
  });
  it("never saves over something newer, unless you say so", async () => {
    const p = saved(await write("one"));
    const two = saved(await write("two", { base: p.updatedAt }));
    expect(await write("old phone", { base: p.updatedAt })).toMatchObject({ conflict: { text: "two", updatedAt: two.updatedAt } });
    expect(await write("never opened", { base: null })).toHaveProperty("conflict");
    expect(saved(await write("mine", { base: p.updatedAt, force: true })).text).toBe("mine");
  });
  it("tracks goals across days and weeks, and a page can be only goals", async () => {
    const [move, read] = JOURNAL_KITS.find((k) => k.id === "goals")!.journal.goals, mon = mondayOf(addDays(today, -7));
    for (const [d, goals] of [[mon, [{ id: "move", value: 1 }, { id: "read", value: "1.5" }]], [addDays(mon, 6), [{ id: "move", value: 1 }]], [today, [{ id: "read", value: 2 }, { id: "read", value: 9 }, { id: "x y", value: 1 }, { id: "bad", value: -4 }]]] as const)
      saved(await savePage(ann, j, { every: "day", day: d, goals }));
    saved(await savePage(ann, j, { every: "week", day: mon, goals: [{ id: "move", value: 2 }] }));
    const { weeks } = await goalLog(ann, j);
    expect(goalNow(move, weeks, mon)).toMatchObject({ now: 4, done: true });
    expect(goalNow(move, weeks, mondayOf(today))).toMatchObject({ now: 0, done: false });
    expect(goalNow(read, weeks, mon)).toMatchObject({ now: 3.5, words: "3.5 of 12 books" });
    expect(goalNow(read, relog(weeks, "read", mondayOf(today), -2), mon).now).toBe(1.5);
    expect((await readPage(ann, j, "day", today)).goals).toEqual([{ id: "read", value: 2 }]);
    expect((await journalPeeks(ann)).peeks[j].recent.find((r) => r.every === "day" && r.day === today)?.goals).toEqual(["read"]);
    await expect(goalLog(bo, j)).rejects.toMatchObject({ status: 404 });
    // Unticking the only thing on a page takes the page out.
    const p = await readPage(ann, j, "day", today);
    saved(await savePage(ann, j, { every: "day", day: today, goals: [], base: p.updatedAt }));
    expect((await listPages(ann, j)).pages.map((x) => x.day)).not.toContain(today);
  });
  it("refuses days to come, odd days, and writing that would be cut short", async () => {
    await expect(savePage(ann, j, { every: "day", day: addDays(today, 1), text: "x" })).rejects.toMatchObject({ status: 400 });
    await expect(savePage(ann, j, { every: "day", day: "2026-02-31", text: "x" })).rejects.toMatchObject({ status: 400 });
    await expect(write("x".repeat(20_001))).rejects.toMatchObject({ status: 400 });
    expect(saved(await savePage(ann, j, { every: "week", day: today, text: "w" })).day).toBe(mondayOf(today));
  });
  it("only opens for the person who wrote it, also on a board with friends", async () => {
    await setFollow(ann, names[bo], true); await setFollow(bo, names[ann], true);
    const b = await createBoard(ann, { name: "Us", visibility: "public" });
    await addEditor(ann, b.id, bo);
    const mine = await addPiece(bo, { kind: "journal", boardId: b.id, shared: true, data: {} });
    expect(mine.shared).toBe(false);
    expect((await updatePiece(bo, mine.id, { shared: true })).shared).toBe(false);
    expect((await listPieces(ann, b.id)).pieces).toEqual([]);
    await savePage(bo, mine.id, { every: "day", day: today, text: "secret" });
    for (const go of [() => readPage(ann, mine.id, "day", today), () => listPages(ann, mine.id), () => savePage(ann, mine.id, { every: "day", day: today, text: "x", force: true }), () => deletePage(ann, mine.id, "day", today), () => addPagePhoto(ann, mine.id, "day", today, { full: jpeg(), small: jpeg() })]) await expect(go()).rejects.toMatchObject({ status: 404 });
    // Leaving the board takes it home with everything in it.
    await removeEditor(ann, b.id, bo);
    expect((await listPieces(bo, null)).pieces.map((p) => p.id)).toEqual([mine.id]);
    expect((await readPage(bo, mine.id, "day", today)).text).toBe("secret");
  });
  it("keeps page photos off the board and out of stories, and deletes them with the page", async () => {
    const { page } = await addPagePhoto(ann, j, "day", today, { full: jpeg(500), small: jpeg(), w: 10, h: 10 });
    expect(page.photos).toHaveLength(1);
    const id = page.photos[0].id;
    expect((await listPhotos(ann, null)).photos).toEqual([]);
    expect((await myPhotos(ann)).photos).toEqual([]);
    expect((await readPhoto(ann, id, "full")).length).toBe(500);
    await expect(readPhoto(bo, id, "full")).rejects.toMatchObject({ status: 404 });
    expect((await journalPeeks(ann)).peeks[j].photo).toBe(id);
    // Words can go while the photo keeps the page.
    expect(saved(await write("", { base: page.updatedAt })).photos).toHaveLength(1);
    await deletePage(ann, j, "day", today);
    await expect(readPhoto(ann, id, "full")).rejects.toMatchObject({ status: 404 });
    // A photo that can't be read leaves no empty page behind.
    await expect(addPagePhoto(ann, j, "day", today, { full: new Uint8Array(5), small: jpeg() })).rejects.toMatchObject({ status: 400 });
    expect((await listPages(ann, j)).pages).toEqual([]);
  });
  it("goes with the journal and the account, and is in your data", async () => {
    await write("keep me");
    const { page } = await addPagePhoto(ann, j, "day", today, { full: jpeg(), small: jpeg() });
    expect(JSON.stringify(await exportMyData(ann))).toContain("keep me");
    await removePiece(ann, j);
    const count = async () => (await (await db()).query("select (select count(*)::int from journal_entries) as e, (select count(*)::int from board_photos) as p"))[0];
    expect(await count()).toEqual({ e: 0, p: 0 });
    const k = (await addPiece(ann, { kind: "journal", data: {} })).id;
    await savePage(ann, k, { every: "day", day: today, text: "x" });
    await deleteMyAccount(ann);
    expect(await count()).toEqual({ e: 0, p: 0 });
    expect(await getPrivate(`u/${ann.replace(/[^a-z0-9_]/gi, "")}/${page.photos[0].id}-full.jpg`)).toBeNull();
  });
  it("stays hidden until its table exists, and the board still works", async () => {
    await (await db()).query("drop table journal_entries");
    expect(await journalPeeks(ann)).toEqual({ available: false, peeks: {} });
    expect((await listPieces(ann, null)).available).toBe(true);
    await expect(readPage(ann, j, "day", today)).rejects.toMatchObject({ status: 503 });
    await exportMyData(ann);
  });
});
