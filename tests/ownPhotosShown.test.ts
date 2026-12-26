import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { setBlock } from "@/lib/blocks";
import { saveBoardStyle } from "@/lib/boardStyle";
import { setBoardVisibility } from "@/lib/sharing";
import { createShareLink, getSharedPage } from "@/lib/growth";
import { addEditor, boardAccess, boardsForViewer, createBoard, deleteBoard, designedBoard, linkedBoard, linkedOther, previewBoard, updateBoard } from "@/lib/boards";
import { addPhoto, deletePhoto, openPhoto, updatePhoto } from "@/lib/boardPhotos";
import { boardPicture } from "@/lib/boardPicture";
import { reportPhoto } from "@/lib/sharedAlbums";

type U = { id: string; username: string };
const person = (n: string) => signup({ email: `${n}@pics.dev`, name: n, password: "test-pass-1" }) as unknown as Promise<U>;
const jpeg = (n = 200) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff, 0xe0]); return b; };
const pic = (more = {}) => ({ full: jpeg(500), small: jpeg(), section: "", w: 1200, h: 1600, takenOn: "2026-07-01", ...more });
const opens = (who: string | null, id: string) => openPhoto(who, id, "full").then((r) => (r.lasting ? "kept" : "visitor"), () => "no");
const all = { look: true, plans: false, pics: true };

describe("showing your own photos on a shared board", () => {
  let ann: U, bo: U, cy: U;
  beforeEach(async () => {
    await freshDB();
    ann = await person("Ann"); bo = await person("Bo"); cy = await person("Cy");
    await setFollow(ann.id, bo.username, true);
    await setFollow(bo.id, ann.username, true);
  });

  it("stays off until the owner turns it on, and ends when they turn it off or go private", async () => {
    const p = await addPhoto(ann.id, pic({ caption: "Beach" }));
    await setBoardVisibility(ann.id, "public", { look: true, plans: true });
    expect((await designedBoard(ann.id, cy.id))!.mine).toEqual([]);
    expect(await opens(cy.id, p.id)).toBe("no");

    await setBoardVisibility(ann.id, "public", all);
    const seen = (await designedBoard(ann.id, cy.id))!;
    expect(seen.mine).toEqual([{ id: p.id, section: "", caption: "Beach", w: 1200, h: 1600 }]);
    expect(JSON.stringify(seen)).not.toMatch(/2026-07-01|"pics"/);
    expect([await opens(ann.id, p.id), await opens(cy.id, p.id)]).toEqual(["kept", "visitor"]);
    // Changing the look keeps the choice, and can't make it.
    await saveBoardStyle(ann.id, { theme: "paper" });
    expect(await opens(cy.id, p.id)).toBe("visitor");

    await setBoardVisibility(ann.id, "friends");
    expect([await opens(bo.id, p.id), await opens(cy.id, p.id)]).toEqual(["visitor", "no"]);
    await setBoardVisibility(ann.id, "private");
    expect(await opens(bo.id, p.id)).toBe("no");
    await setBoardVisibility(ann.id, "public");
    await saveBoardStyle(ann.id, { pics: true, look: true });
    expect(await opens(cy.id, p.id)).toBe("no");
  });

  it("never shows a photo taken off the board, in a hidden section, on a journal page, or in the simple grid", async () => {
    const [on, off, tucked, page] = [await addPhoto(ann.id, pic()), await addPhoto(ann.id, pic()), await addPhoto(ann.id, pic({ section: "memories" })), await addPhoto(ann.id, pic({ filed: "jr:page1" }))];
    await saveBoardStyle(ann.id, { sections: [{ key: "memories", name: "Memories" }], off: [off.id] });
    const { sectionTileId } = await import("@/lib/boardTheme");
    await saveBoardStyle(ann.id, { off: [off.id, sectionTileId("memories")] });
    await setBoardVisibility(ann.id, "public", all);
    expect((await designedBoard(ann.id, cy.id))!.mine.map((p) => p.id)).toEqual([on.id]);
    expect(await Promise.all([on, off, tucked, page].map((p) => opens(cy.id, p.id)))).toEqual(["visitor", "no", "no", "no"]);
    expect((await boardAccess(ann.id)).boards[0]).toMatchObject({ photos: 1, pics: true, look: true });
    await setBoardVisibility(ann.id, "public", { ...all, look: false });
    expect(await opens(cy.id, on.id)).toBe("no");
  });

  it("without an account, only through a public link that's on", async () => {
    const p = await addPhoto(ann.id, pic());
    await setBoardVisibility(ann.id, "public", all);
    expect(await opens(null, p.id)).toBe("no");
    await createShareLink(ann.id, "board");
    expect((await linkedBoard(ann.id, null))!.mine).toHaveLength(1);
    expect(await opens(null, p.id)).toBe("visitor");
    await setBoardVisibility(ann.id, "friends");
    expect(await opens(null, p.id)).toBe("no");
  });

  it("a block closes them, visitors can report but never change them", async () => {
    const p = await addPhoto(ann.id, pic());
    await setBoardVisibility(ann.id, "public", all);
    await expect(updatePhoto(cy.id, p.id, { caption: "x" })).rejects.toThrow();
    await expect(deletePhoto(cy.id, p.id)).rejects.toThrow();
    expect(await reportPhoto(cy.id, p.id, { kind: "privacy" })).toEqual({ ok: true });
    await setBlock(ann.id, cy.username, true);
    expect(await opens(cy.id, p.id)).toBe("no");
  });

  it("on another board: each has its own setting, friends' photos never show, and only the owner chooses", async () => {
    const b = await createBoard(ann.id, { name: "Trip", visibility: "public" });
    await addEditor(ann.id, b.id, bo.id);
    const mine = await addPhoto(ann.id, pic({ boardId: b.id, shared: true })), theirs = await addPhoto(bo.id, pic({ boardId: b.id, shared: true })), home = await addPhoto(ann.id, pic());
    await updateBoard(bo.id, b.id, { pics: true, style: { pics: true } });
    expect(await opens(cy.id, mine.id)).toBe("no");
    await updateBoard(ann.id, b.id, { pics: true });
    expect((await boardsForViewer(ann.id, cy.id))[0].mine.map((p) => p.id)).toEqual([mine.id]);
    expect([await opens(cy.id, mine.id), await opens(cy.id, theirs.id), await opens(cy.id, home.id)]).toEqual(["visitor", "no", "no"]);
    await updateBoard(ann.id, b.id, { visibility: "private" });
    await updateBoard(ann.id, b.id, { visibility: "public" });
    expect(await opens(cy.id, mine.id)).toBe("no");
  });

  it("the preview tries it without turning it on, and pictures for other apps have them only once it's on", async () => {
    const p = await addPhoto(ann.id, pic());
    expect((await previewBoard(ann.id, null, false, true)).mine).toHaveLength(1);
    expect(await opens(cy.id, p.id)).toBe("no");
    expect(JSON.stringify(await boardPicture(ann.id, null))).not.toContain(p.id);
    await setBoardVisibility(ann.id, "public", all);
    expect((await boardPicture(ann.id, null)).pieces.map((x) => x.id)).toEqual([p.id]);
  });
});

describe("sharing several boards", () => {
  beforeEach(freshDB);

  it("any number of boards can be open to everyone, each with its own setting and its own link", async () => {
    const ann = await person("Ann"), bo = await person("Bo"), cy = await person("Cy");
    const [trip, food, quiet] = [await createBoard(ann.id, { name: "Trip", visibility: "public" }), await createBoard(ann.id, { name: "Food" }), await createBoard(ann.id, { name: "Quiet" })];
    await updateBoard(ann.id, food.id, { visibility: "public" });
    await setBoardVisibility(ann.id, "public", all);
    expect((await boardsForViewer(ann.id, cy.id)).map((b) => b.name).sort()).toEqual(["Food", "Trip"]);
    expect((await boardAccess(ann.id)).boards.map((b) => [b.name, b.visibility])).toEqual([["Life Board", "public"], ["Trip", "public"], ["Food", "public"], ["Quiet", "private"]]);

    const [main, a, b] = [await createShareLink(ann.id, "board"), await createShareLink(ann.id, "board", trip.id), await createShareLink(ann.id, "board", food.id)];
    expect(new Set([main.token, a.token, b.token]).size).toBe(3);
    expect(await getSharedPage(a.token)).toMatchObject({ kind: "board", boardId: trip.id, name: "Trip" });
    expect((await linkedOther(ann.id, trip.id, null))!.name).toBe("Trip");
    await expect(createShareLink(ann.id, "board", quiet.id)).rejects.toThrow(/everyone first/);
    await expect(createShareLink(bo.id, "board", trip.id)).rejects.toThrow();

    // Closing one ends its link and leaves the others alone.
    await updateBoard(ann.id, trip.id, { visibility: "friends" });
    expect(await getSharedPage(a.token)).toBeNull();
    await updateBoard(ann.id, trip.id, { visibility: "public" });
    expect(await getSharedPage(a.token)).toBeNull();
    await setBoardVisibility(ann.id, "private");
    expect(await getSharedPage(main.token)).toBeNull();
    expect(await getSharedPage(b.token)).not.toBeNull();
    await setBlock(ann.id, cy.username, true);
    expect(await linkedOther(ann.id, food.id, cy.id)).toBeNull();
    await deleteBoard(ann.id, food.id);
    expect(await getSharedPage(b.token)).toBeNull();
  });
});
