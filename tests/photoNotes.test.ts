import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { addCustomBoardItem, deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { addEditor, boardsForViewer, createBoard, deleteBoard, foldBoard, listBoards, removeEditor, updateBoard } from "@/lib/boards";
import { addPhoto, deletePhoto, updatePhoto } from "@/lib/boardPhotos";
import { getBoardStyle, saveBoardStyle, setShown } from "@/lib/boardStyle";
import { listNotes, saveNote } from "@/lib/photoNotes";

const jpeg = (n = 200) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; };
const pic = (more = {}) => ({ full: jpeg(500), small: jpeg(), section: "", w: 1200, h: 1600, ...more });
const names: Record<string, string> = {};
const join = async (name: string) => {
  const u = (await signup({ email: `${name}@test.dev`, name, password: "test-pass-123" })) as { id: string; username: string };
  names[u.id] = u.username;
  return u.id;
};

describe("notes on single photos", () => {
  let ann: string, bo: string;
  beforeEach(async () => {
    await freshDB();
    ann = await join("ann"); bo = await join("bo");
    await setFollow(ann, names[bo], true); await setFollow(bo, names[ann], true);
  });

  it("writes, changes and removes one, and changing the look never touches it", async () => {
    const p = await addPhoto(ann, pic()), q = await addPhoto(ann, pic());
    await saveNote(ann, { id: p.id, text: "  First swim\n\n\n\nof the year " });
    await saveNote(ann, { id: q.id, text: "Two" });
    await saveBoardStyle(ann, { theme: "night", notes: { [p.id]: { text: "sneaky", by: ann } } });
    await setShown(ann, { look: true, plans: false, pics: false });
    expect(await listNotes(ann, null, [p.id, q.id])).toEqual({ [p.id]: { text: "First swim\n\nof the year" }, [q.id]: { text: "Two" } });
    expect((await getBoardStyle(ann)).style.look).toBe(true);
    expect(JSON.stringify(await getBoardStyle(ann))).not.toContain("First swim");
    await saveNote(ann, { id: q.id, text: " " });
    expect(Object.keys(await listNotes(ann, null, [p.id, q.id]))).toEqual([p.id]);
    expect((await exportMyData(ann)).photoNotes).toEqual([{ boardId: null, photo: p.id, text: "First swim\n\nof the year" }]);
    await expect(saveNote(bo, { id: p.id, text: "x" })).rejects.toMatchObject({ status: 404 });
    await expect(saveNote(ann, { id: "../x", text: "x" })).rejects.toMatchObject({ status: 400 });
  });

  it("is read by the people on a shared board, and by nobody else", async () => {
    const save = await addCustomBoardItem(ann, { title: "Tram 28" });
    const b = await createBoard(ann, { name: "Lisbon", visibility: "public", itemIds: [save.id] });
    await addEditor(ann, b.id, bo);
    const kept = await addPhoto(ann, pic({ boardId: b.id })), open = await addPhoto(ann, pic({ boardId: b.id, shared: true }));
    await saveNote(ann, { boardId: b.id, id: save.id, text: "secret tram" });
    await saveNote(ann, { boardId: b.id, id: kept.id, text: "secret kept" });
    await saveNote(bo, { boardId: b.id, id: open.id, text: "secret open" });
    await expect(saveNote(bo, { boardId: b.id, id: kept.id, text: "x" })).rejects.toMatchObject({ status: 404 });
    // The page gives only the ids each person can see.
    expect(await listNotes(bo, b.id, [save.id, open.id])).toEqual({ [save.id]: { text: "secret tram", by: "ann" }, [open.id]: { text: "secret open" } });
    await updateBoard(bo, b.id, { style: { theme: "night" } });
    expect(Object.keys(await listNotes(ann, b.id, [save.id, open.id, kept.id])).length).toBe(3);
    await updateBoard(ann, b.id, { visibility: "public", pics: true });
    const cy = await join("cy");
    expect(JSON.stringify(await boardsForViewer(ann, cy))).not.toContain("secret");
    expect(JSON.stringify(await listBoards(bo))).not.toContain("secret");
    await expect(listNotes(cy, b.id, [save.id])).rejects.toBeTruthy();
    await expect(saveNote(cy, { boardId: b.id, id: save.id, text: "x" })).rejects.toBeTruthy();
    await removeEditor(ann, b.id, bo);
    await expect(listNotes(bo, b.id, [save.id])).rejects.toBeTruthy();
  });

  it("goes home with its photo, and comes along when a board moves in", async () => {
    const b = await createBoard(ann, { name: "Trip" });
    await addEditor(ann, b.id, bo);
    const [one, two, three] = await Promise.all([addPhoto(bo, pic({ boardId: b.id, shared: true })), addPhoto(bo, pic({ boardId: b.id, shared: true })), addPhoto(ann, pic({ boardId: b.id }))]);
    for (const p of [one, two]) await saveNote(bo, { boardId: b.id, id: p.id, text: `note ${p.id}` });
    await saveNote(ann, { boardId: b.id, id: three.id, text: "three" });
    await deletePhoto(ann, one.id);
    expect(Object.keys(await listNotes(bo, null, [one.id, two.id]))).toEqual([one.id]);
    await deleteBoard(ann, b.id);
    expect(Object.keys(await listNotes(bo, null, [one.id, two.id])).sort()).toEqual([one.id, two.id].sort());
    expect(await listNotes(ann, null, [one.id, three.id])).toEqual({ [three.id]: { text: "three" } });
    const f = await createBoard(ann, { name: "Pets" }), cat = await addPhoto(ann, pic({ boardId: f.id }));
    await saveNote(ann, { boardId: f.id, id: cat.id, text: "cat" });
    await foldBoard(ann, f.id);
    expect(await listNotes(ann, null, [cat.id, three.id])).toEqual({ [three.id]: { text: "three" }, [cat.id]: { text: "cat" } });
  });

  it("leaves friends' boards when the person who wrote it deletes their account", async () => {
    const b = await createBoard(ann, { name: "Us" });
    await addEditor(ann, b.id, bo);
    const p = await addPhoto(ann, pic({ boardId: b.id, shared: true })), q = await addPhoto(ann, pic({ boardId: b.id }));
    await saveNote(bo, { boardId: b.id, id: p.id, text: "from bo" });
    await saveNote(ann, { boardId: b.id, id: q.id, text: "from ann" });
    await updatePhoto(ann, p.id, { caption: "still here" });
    await deleteMyAccount(bo);
    const [r] = await (await db()).query("select style from life_boards where id = $1", [b.id]);
    expect(JSON.stringify(r.style)).not.toContain("from bo");
    expect(await listNotes(ann, b.id, [p.id, q.id])).toEqual({ [q.id]: { text: "from ann" } });
  });
});
