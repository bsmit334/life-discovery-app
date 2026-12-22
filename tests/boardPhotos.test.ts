import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { addEditor, boardsForViewer, createBoard, deleteBoard, foldBoard, removeEditor } from "@/lib/boards";
import { addPhoto, deletePhoto, listPhotos, photoFiles, readPhoto, updatePhoto } from "@/lib/boardPhotos";
import { getPrivate } from "@/lib/storage";
import { albums, apart, takenDay, thenAndNow, type AlbumPhoto } from "@/lib/albums";

const jpeg = (n = 200) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; };
const pic = (more = {}) => ({ full: jpeg(500), small: jpeg(), section: "memories", w: 1200, h: 1600, ...more });
const names: Record<string, string> = {};
const join = async (name: string) => {
  const u = (await signup({ email: `${name}@test.dev`, name, password: "test-pass-123" })) as { id: string; username: string };
  names[u.id] = u.username;
  return u.id;
};

describe("your own photos on a board", () => {
  let ann: string, bo: string;
  beforeEach(async () => {
    await freshDB();
    ann = await join("ann"); bo = await join("bo");
    await setFollow(ann, names[bo], true); await setFollow(bo, names[ann], true);
  });

  it("only ever opens for the person who added it", async () => {
    const p = await addPhoto(ann, pic({ caption: " Beach  day ", takenOn: "2026-07-01" }));
    expect(p).toMatchObject({ section: "memories", takenOn: "2026-07-01", shared: false, mine: true });
    expect((await readPhoto(ann, p.id, "small")).length).toBe(200);
    expect((await readPhoto(ann, p.id, "full")).length).toBe(500);
    await expect(readPhoto(bo, p.id, "full")).rejects.toMatchObject({ status: 404 });
    await expect(updatePhoto(bo, p.id, { caption: "x" })).rejects.toMatchObject({ status: 404 });
    await expect(deletePhoto(bo, p.id)).rejects.toMatchObject({ status: 404 });
    expect((await listPhotos(bo, null)).photos).toEqual([]);
  });
  it("on a board with friends, stays private until you share it, and closes again when you leave or stop", async () => {
    const b = await createBoard(ann, { name: "Lisbon", visibility: "public" });
    await addEditor(ann, b.id, bo);
    const mine = await addPhoto(ann, pic({ boardId: b.id })), theirs = await addPhoto(bo, pic({ boardId: b.id, shared: true }));
    expect((await listPhotos(bo, b.id)).photos.map((p) => p.id)).toEqual([theirs.id]);
    await expect(readPhoto(bo, mine.id, "full")).rejects.toMatchObject({ status: 404 });
    await updatePhoto(ann, mine.id, { shared: true });
    expect((await readPhoto(bo, mine.id, "full")).length).toBe(500);
    await expect(updatePhoto(bo, mine.id, { caption: "x" })).rejects.toMatchObject({ status: 403 });
    await expect(deletePhoto(bo, mine.id)).rejects.toMatchObject({ status: 403 });
    // Someone who can only look at the board gets nothing at all about them.
    const cy = await join("cy");
    await expect(readPhoto(cy, mine.id, "full")).rejects.toMatchObject({ status: 404 });
    expect(JSON.stringify(await boardsForViewer(ann, cy))).not.toContain(mine.id);
    await removeEditor(ann, b.id, bo);
    await expect(readPhoto(ann, theirs.id, "full")).rejects.toMatchObject({ status: 404 });
    await expect(readPhoto(bo, mine.id, "full")).rejects.toMatchObject({ status: 404 });
    expect((await listPhotos(bo, null)).photos[0]).toMatchObject({ id: theirs.id, shared: false });
  });
  it("can't be shared from your personal board, and refuses files that aren't photos", async () => {
    expect((await addPhoto(ann, pic({ shared: true }))).shared).toBe(false);
    await expect(addPhoto(ann, pic({ full: new TextEncoder().encode("<html>".repeat(50)) }))).rejects.toMatchObject({ status: 400 });
    await expect(addPhoto(ann, pic({ small: jpeg(500_000) }))).rejects.toMatchObject({ status: 400 });
    expect((await addPhoto(ann, pic({ takenOn: "2026-02-31" }))).takenOn).toBeNull();
  });
  it("stays when a board is deleted, moves in when it's folded", async () => {
    const a = await createBoard(ann, { name: "Old" }), f = await createBoard(ann, { name: "Pets" });
    const one = await addPhoto(ann, pic({ boardId: a.id })), two = await addPhoto(ann, pic({ boardId: f.id, section: "" }));
    await deleteBoard(ann, a.id);
    await foldBoard(ann, f.id);
    const all = Object.fromEntries((await listPhotos(ann, null)).photos.map((p) => [p.id, p.section]));
    expect(all).toEqual({ [one.id]: "memories", [two.id]: "pets" });
  });
  it("deletes the files with the photo and with the account, and is in your data download", async () => {
    const p = await addPhoto(ann, pic()), q = await addPhoto(ann, pic());
    expect((await exportMyData(ann)).boardPhotos).toHaveLength(2);
    const files = await photoFiles(ann);
    expect(await getPrivate(files[0])).not.toBeNull();
    await deletePhoto(ann, p.id);
    await expect(readPhoto(ann, p.id, "full")).rejects.toMatchObject({ status: 404 });
    await readPhoto(ann, q.id, "full");
    await deleteMyAccount(ann);
    for (const f of files) expect(await getPrivate(f)).toBeNull();
  });
  it("waits quietly for the database update", async () => {
    await (await db()).query("drop table board_photos");
    expect(await listPhotos(ann, null)).toEqual({ available: false, photos: [] });
    await expect(addPhoto(ann, pic())).rejects.toMatchObject({ status: 503 });
    await expect(exportMyData(ann)).resolves.toBeTruthy();
    const b = await createBoard(ann, { name: "Old" });
    await deleteBoard(ann, b.id);
  });
});

describe("album details", () => {
  const p = (id: string, takenOn: string | null, mine = true) => ({ id, takenOn, mine, createdAt: "2026-06-01T10:00:00Z" }) as AlbumPhoto;
  it("puts your first and latest side by side, never a friend's", () => {
    expect(thenAndNow([p("a", "2026-05-01")])).toBeNull();
    expect(thenAndNow([p("c", "2020-01-01", false), p("b", null), p("a", "2026-05-01")])?.map((x) => x.id)).toEqual(["a", "b"]);
    expect([apart("2026-01-01", "2026-01-02"), apart("2026-01-01", "2026-02-01"), apart("2026-01-01", "2026-07-01"), apart("2024-01-01", "2026-01-01")]).toEqual(["1 day apart", "4 weeks apart", "6 months apart", "2 years apart"]);
  });
  it("names the trip for next year", () => {
    expect(albums(2026).map((a) => a.name)).toEqual(expect.arrayContaining(["Trip 2027", "My 2026", "Memories", "Progress photos"]));
  });
  it("reads the day from a camera's file and shrugs at anything else", () => {
    const b = new Uint8Array(120), v = new DataView(b.buffer);
    v.setUint16(0, 0xffd8); v.setUint16(2, 0xffe1); v.setUint16(4, 100); v.setUint32(6, 0x45786966);
    v.setUint16(12, 0x4d4d); v.setUint16(14, 42); v.setUint32(16, 8); v.setUint16(20, 1); v.setUint16(22, 0x0132); v.setUint16(24, 2); v.setUint32(26, 20); v.setUint32(30, 40);
    b.set(new TextEncoder().encode("2025:03:09 10:00:00"), 52);
    expect(takenDay(b)).toBe("2025-03-09");
    expect(takenDay(b.subarray(0, 40))).toBeNull();
    expect(takenDay(jpeg())).toBeNull();
    expect(takenDay(new Uint8Array(0))).toBeNull();
  });
});
