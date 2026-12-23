import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { saveToBoard, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { setBlock } from "@/lib/blocks";
import { saveBoardStyle } from "@/lib/boardStyle";
import { addPiece } from "@/lib/boardBlocks";
import { boardForViewer, boardLinkOn, followingFeed, setBoardVisibility } from "@/lib/sharing";
import { createShareLink, getSharedPage } from "@/lib/growth";
import { addEditor, boardsForViewer, createBoard, listBoards, updateBoard } from "@/lib/boards";

type U = { id: string; username: string };
const person = (n: string) => signup({ email: `${n}@vis.dev`, name: n, password: "test-pass-1" }) as unknown as Promise<U>;
async function cast() {
  const [ann, bo, cy] = [await person("Ann"), await person("Bo"), await person("Cy")];
  await setFollow(ann.id, bo.username, true);
  await setFollow(bo.id, ann.username, true);
  const ids = (await (await db()).query("select id from activities where status = 'published' order by id limit 2")).map((r) => r.id as string);
  const one = await saveToBoard(ann.id, ids[0]);
  const two = await saveToBoard(ann.id, ids[1]);
  return { ann, bo, cy, one, two };
}
const notes = async (u: U) => (await (await db()).query("select title from notifications where user_id = $1", [u.id])).map((r) => r.title as string);

describe("switching who can see a board", () => {
  beforeEach(freshDB);

  it("moves the Life Board in every direction, right away", async () => {
    const { ann, bo, cy } = await cast();
    const seen = async () => [await boardForViewer(ann.id, bo.id), await boardForViewer(ann.id, cy.id), await boardForViewer(ann.id, "guest")].map((x) => x?.length ?? null);
    expect(await seen()).toEqual([null, null, null]);
    for (const [v, want] of [["public", [2, 2, null]], ["friends", [2, null, null]], ["private", [null, null, null]], ["friends", [2, null, null]], ["public", [2, 2, null]], ["private", [null, null, null]]] as const) {
      await setBoardVisibility(ann.id, v);
      expect(await seen()).toEqual(want);
    }
    await setBoardVisibility(ann.id, "public");
    await setBlock(ann.id, cy.username, true);
    expect(await boardForViewer(ann.id, cy.id)).toBeNull();
  });

  it("only me turns the public link off", async () => {
    const { ann } = await cast();
    const link = await createShareLink(ann.id, "board");
    await setBoardVisibility(ann.id, "friends");
    expect(await boardLinkOn(ann.id)).toBe(true);
    await setBoardVisibility(ann.id, "private");
    expect(await boardLinkOn(ann.id)).toBe(false);
    expect(await getSharedPage(link.token)).toBeNull();
  });

  it("what you take off the board, others stop seeing everywhere", async () => {
    const { ann, bo, one, two } = await cast();
    await setBoardVisibility(ann.id, "public");
    await saveBoardStyle(ann.id, { off: [one.id, `travel.${two.id}`] });
    expect(await boardForViewer(ann.id, bo.id)).toEqual([]);
    expect((await followingFeed(bo.id)).items.filter((i) => i.kind === "board")).toEqual([]);
    const page = await getSharedPage((await createShareLink(ann.id, "board")).token);
    expect(page?.kind === "board" && page.tiles).toEqual([]);
    await saveBoardStyle(ann.id, { off: [one.id] });
    expect((await boardForViewer(ann.id, bo.id))!.map((t) => t.id)).toEqual([two.id]);
  });

  it("moves a separate board both ways, and never shows its plans", async () => {
    const { ann, bo, cy, one } = await cast();
    const b = await createBoard(ann.id, { name: "Trip", itemIds: [one.id] });
    await addPiece(ann.id, { kind: "note", boardId: b.id, data: { title: "Secret", text: "Gate code 4411" } });
    const seen = async () => [(await boardsForViewer(ann.id, bo.id)).length, (await boardsForViewer(ann.id, cy.id)).length];
    for (const [v, want] of [["public", [1, 1]], ["friends", [1, 0]], ["private", [0, 0]], ["public", [1, 1]]] as const) {
      await updateBoard(ann.id, b.id, { visibility: v });
      expect(await seen()).toEqual(want);
    }
    expect(JSON.stringify(await boardsForViewer(ann.id, cy.id))).not.toMatch(/Secret|4411/);
  });

  it("only me on a board made together takes the others off it; people I pick keeps them", async () => {
    const { ann, bo, cy, one } = await cast();
    const b = await createBoard(ann.id, { name: "Us", itemIds: [one.id], visibility: "friends" });
    await addEditor(ann.id, b.id, bo.id);
    const [idea] = await (await db()).query("select id from activities where status = 'published' order by id desc limit 1");
    const theirs = await saveToBoard(bo.id, idea.id as string);
    await updateBoard(bo.id, b.id, { add: theirs.id });
    await expect(updateBoard(bo.id, b.id, { visibility: "public" })).rejects.toThrow(/Only the person/);
    await expect(updateBoard(bo.id, b.id, { visibility: "private", alone: true })).rejects.toThrow(/Only the person/);

    const kept = await updateBoard(ann.id, b.id, { visibility: "private" });
    expect(kept.editors.map((e) => e.id)).toEqual([bo.id]);
    await updateBoard(ann.id, b.id, { visibility: "public" });
    expect((await notes(bo)).some((t) => /Ann opened Us to everyone/.test(t))).toBe(true);
    expect((await boardsForViewer(ann.id, cy.id))[0].tiles).toHaveLength(2);

    const alone = await updateBoard(ann.id, b.id, { visibility: "private", alone: true });
    expect(alone).toMatchObject({ visibility: "private", editors: [], itemIds: [one.id] });
    expect((await listBoards(bo.id)).boards).toEqual([]);
    expect(await boardsForViewer(ann.id, bo.id)).toEqual([]);
  });
});
