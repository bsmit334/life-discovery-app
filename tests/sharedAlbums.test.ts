import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { saveToBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { addEditor, boardsForViewer, createBoard, foldBoard, listBoards, reach, removeEditor, updateBoard } from "@/lib/boards";
import { addPhoto, albumPeeks, deletePhoto, listPhotos, readPhoto, updatePhoto } from "@/lib/boardPhotos";
import { getBoardStyle, saveBoardStyle } from "@/lib/boardStyle";
import { listPieces } from "@/lib/boardBlocks";
import { adminResolveUserReport, adminSuspend, adminUserReports, setBlock } from "@/lib/blocks";
import { savePlaces } from "@/lib/savePlaces";
import { reportPhoto, startAlbum } from "@/lib/sharedAlbums";

const jpeg = (n = 200) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; };
const pic = (more = {}) => ({ full: jpeg(500), small: jpeg(), w: 1200, h: 1600, ...more });
const names: Record<string, string> = {};
const join = async (name: string) => {
  const u = (await signup({ email: `${name}@test.dev`, name, password: "test-pass-123" })) as { id: string; username: string };
  names[u.id] = u.username;
  return u.id;
};
const friends = async (a: string, b: string) => { await setFollow(a, names[b], true); await setFollow(b, names[a], true); };
const gone = { status: 404 };
const ids = async (u: string, b: string | null) => (await listPhotos(u, b)).photos.map((p) => p.id).sort();

describe("shared albums", () => {
  let ann: string, bo: string, cy: string;
  beforeEach(async () => {
    await freshDB();
    ann = await join("ann"); bo = await join("bo"); cy = await join("cy");
    await friends(ann, bo); await friends(ann, cy); await friends(bo, cy);
  });
  const album = async () => { const b = await createBoard(ann, { name: "Cottage", type: "album", visibility: "public" }); await addEditor(ann, b.id, bo); return b.id; };

  it("everyone in it sees everyone's photos, and nobody else sees any", async () => {
    const b = await album();
    const a1 = await addPhoto(ann, pic({ boardId: b })), b1 = await addPhoto(bo, pic({ boardId: b, shared: false }));
    expect(await ids(ann, b)).toEqual([a1.id, b1.id].sort());
    expect(await ids(bo, b)).toEqual([a1.id, b1.id].sort());
    expect((await readPhoto(ann, b1.id, "full")).length).toBe(500);
    // A friend of both who wasn't invited gets nothing, not even that it exists.
    await expect(readPhoto(cy, b1.id, "small")).rejects.toMatchObject(gone);
    await expect(listPhotos(cy, b)).rejects.toMatchObject(gone);
    expect(await boardsForViewer(ann, cy)).toEqual([]);
    // It can't be opened up, or stop being an album, and a photo in it can't be half hidden.
    expect((await reach(ann, b)).visibility).toBe("private");
    await expect(updateBoard(ann, b, { visibility: "friends" })).rejects.toMatchObject({ status: 400 });
    expect((await updateBoard(bo, b, { style: { album: false, tagline: "x" } })).style).toMatchObject({ album: true, tagline: "x" });
    expect((await updatePhoto(bo, b1.id, { shared: false })).shared).toBe(true);
    expect(await albumPeeks(ann, [b])).toMatchObject({ [b]: { count: 2 } });
    expect(await albumPeeks(cy, [b])).toEqual({});
  });

  it("a normal board can't be turned into one, so nobody's private photos open up", async () => {
    const b = await createBoard(ann, { name: "Trip" });
    await addEditor(ann, b.id, bo);
    const p = await addPhoto(ann, pic({ boardId: b.id }));
    expect((await updateBoard(bo, b.id, { style: { album: true } })).style.album).toBeUndefined();
    expect(await ids(bo, b.id)).toEqual([]);
    expect(p.shared).toBe(false);
  });

  it("you delete your own; the owner can hand someone's back; nobody else can touch them", async () => {
    const b = await album();
    await addEditor(ann, b, cy);
    const p = await addPhoto(bo, pic({ boardId: b })), q = await addPhoto(bo, pic({ boardId: b })), a = await addPhoto(ann, pic({ boardId: b }));
    await expect(deletePhoto(cy, p.id)).rejects.toMatchObject({ status: 403 });
    await expect(deletePhoto(bo, a.id)).rejects.toMatchObject({ status: 403 });
    await deletePhoto(ann, p.id);
    await expect(readPhoto(ann, p.id, "full")).rejects.toMatchObject(gone);
    expect((await listPhotos(bo, null)).photos).toMatchObject([{ id: p.id, shared: false }]);
    expect((await readPhoto(bo, p.id, "full")).length).toBe(500);
    await deletePhoto(bo, q.id);
    expect(await ids(cy, b)).toEqual([a.id]);
  });

  it("photos leave with the person, by leaving, being removed or being blocked", async () => {
    const b = await album();
    await addEditor(ann, b, cy);
    const p = await addPhoto(bo, pic({ boardId: b })), c = await addPhoto(cy, pic({ boardId: b })), a = await addPhoto(ann, pic({ boardId: b }));
    await setBlock(bo, names[cy], true);
    // Both are still in Ann's album, but don't see each other's photos.
    expect(await ids(bo, b)).toEqual([a.id, p.id].sort());
    expect(await ids(cy, b)).toEqual([a.id, c.id].sort());
    await expect(readPhoto(cy, p.id, "full")).rejects.toMatchObject(gone);
    await removeEditor(bo, b, bo);
    expect(await ids(ann, b)).toEqual([a.id, c.id].sort());
    expect(await ids(bo, null)).toEqual([p.id]);
    await setBlock(cy, names[ann], true);
    await expect(listPhotos(cy, b)).rejects.toMatchObject(gone);
    expect(await ids(ann, b)).toEqual([a.id]);
    expect(await ids(cy, null)).toEqual([c.id]);
  });

  it("tells the others once a day, not once a photo", async () => {
    const b = await album();
    for (let n = 0; n < 3; n++) await addPhoto(bo, pic({ boardId: b }));
    const rows = await (await db()).query("select user_id, title from notifications where title like '%added photos%'");
    expect(rows).toEqual([{ user_id: ann, title: "bo added photos to Cottage" }]);
    expect((await (await db()).query("select title from notifications where user_id = $1", [bo])).map((r) => r.title)).toContain("ann invited you to a shared album: Cottage");
  });

  it("starts from one of your own albums, only with your say-so, and can go back to being private", async () => {
    await saveBoardStyle(ann, { sections: [{ key: "memories", name: "Memories", theme: "sage", layout: "scrapbook", cover: null, parent: null }, { key: "trips", name: "Trips", theme: null, layout: null, cover: null, parent: null }] });
    const p = await addPhoto(ann, pic({ section: "memories" })), other = await addPhoto(ann, pic({ section: "trips" }));
    const empty = await startAlbum(ann, { name: "Just us", from: "memories", photos: false });
    expect(await ids(ann, empty.id)).toEqual([]);
    expect(await ids(ann, null)).toEqual([other.id, p.id].sort());
    const b = await startAlbum(ann, { name: "Memories", from: "memories", photos: true });
    expect(b.style).toMatchObject({ album: true, theme: "sage", layout: "scrapbook" });
    expect(await ids(ann, b.id)).toEqual([p.id]);
    expect(await ids(ann, null)).toEqual([other.id]);
    // The empty one it left behind is gone, and the shared one has its place on the board.
    expect((await getBoardStyle(ann)).style.sections.map((s) => s.key)).toEqual(["trips"]);
    expect((await listPieces(ann, null)).pieces.map((x) => x.data)).toContainEqual({ boardId: b.id });
    await addEditor(ann, b.id, bo);
    expect(await ids(bo, b.id)).toEqual([p.id]);
    await removeEditor(ann, b.id, bo);
    await foldBoard(ann, b.id);
    expect((await listPhotos(ann, null)).photos.find((x) => x.id === p.id)).toMatchObject({ section: "memories", shared: false });
    // With a save in it too, your own album stays.
    const [act] = await (await db()).query("select id from activities where status = 'published' limit 1");
    const s = await saveToBoard(ann, act.id);
    await (await db()).query("update board_items set theme = 'trips' where id = $1", [s.id]);
    await startAlbum(ann, { name: "Trips", from: "trips", photos: true });
    expect((await getBoardStyle(ann)).style.sections.map((x) => x.key)).toContain("trips");
    await expect(startAlbum(ann, { name: " " })).rejects.toMatchObject({ status: 400 });
    // Saves can't be filed into an album.
    expect((await savePlaces(ann, { activityId: act.id })).boards).toEqual([]);
  });

  it("a reported photo opens for a curator only while the report is open", async () => {
    const b = await album();
    const p = await addPhoto(bo, pic({ boardId: b })), a = await addPhoto(ann, pic({ boardId: b }));
    const boss = await join("boss");
    await (await db()).query("update users set role = 'admin' where id = $1", [boss]);
    await expect(readPhoto(boss, p.id, "full")).rejects.toMatchObject(gone);
    await expect(reportPhoto(cy, p.id, {})).rejects.toMatchObject(gone);
    await expect(reportPhoto(bo, p.id, {})).rejects.toMatchObject({ status: 400 });
    await reportPhoto(ann, p.id, { kind: "privacy" });
    const [r] = await adminUserReports(boss);
    expect(r).toMatchObject({ kind: "privacy", username: names[bo], reason: `Album photo /api/board/photos/${p.id}/full` });
    expect((await readPhoto(boss, p.id, "full")).length).toBe(500);
    await expect(readPhoto(boss, a.id, "full")).rejects.toMatchObject(gone);
    await expect(readPhoto(cy, p.id, "full")).rejects.toMatchObject(gone);
    await adminResolveUserReport(boss, r.id);
    await expect(readPhoto(boss, p.id, "full")).rejects.toMatchObject(gone);
    await adminSuspend(boss, names[bo], true);
    expect(await ids(ann, b)).toEqual([a.id]);
    expect((await listBoards(bo)).boards).toHaveLength(1);
  });
});
