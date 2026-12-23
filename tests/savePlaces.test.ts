import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { listBoard, saveToBoard, signup, updateBoardItem } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { boardForViewer, setBoardVisibility } from "@/lib/sharing";
import { getBoardStyle, saveBoardStyle } from "@/lib/boardStyle";
import { addEditor, createBoard, listBoards } from "@/lib/boards";
import { makeSavePlace, savePlaces, setSavePlaces } from "@/lib/savePlaces";

type U = { id: string; username: string };
const person = (n: string) => signup({ email: `${n}@sp.dev`, name: n, password: "test-pass-1" }) as unknown as Promise<U>;
const ideas = async (n: number) => (await (await db()).query("select id from activities where status = 'published' order by id limit $1", [n])).map((r) => r.id as string);
const on = async (u: U, name: string) => (await listBoards(u.id)).boards.find((b) => b.name === name)!.itemIds;

describe("picking the boards a save goes to", () => {
  beforeEach(freshDB);

  it("saves to several boards at once, once, and moves between them", async () => {
    const ann = await person("Ann"), [a] = await ideas(1);
    const [x, y] = [await createBoard(ann.id, { name: "Trip" }), await createBoard(ann.id, { name: "Gym" })];
    expect(await savePlaces(ann.id, { activityId: a })).toMatchObject({ itemId: null, main: true, section: null, boards: [{ name: "Trip", on: false }, { name: "Gym", on: false }], canMake: true });
    const r = await setSavePlaces(ann.id, { activityId: a }, { main: true, boards: [x.id, y.id] });
    expect(await listBoard(ann.id)).toHaveLength(1);
    expect([await on(ann, "Trip"), await on(ann, "Gym")]).toEqual([[r.itemId], [r.itemId]]);
    await setSavePlaces(ann.id, { activityId: a }, { main: true, boards: [y.id] });
    expect([await on(ann, "Trip"), await on(ann, "Gym")]).toEqual([[], [r.itemId]]);
    expect(await listBoard(ann.id)).toHaveLength(1);
  });

  it("can leave the Life Board out, and others don't see it there", async () => {
    const ann = await person("Ann"), bo = await person("Bo"), [a] = await ideas(1);
    const x = await createBoard(ann.id, { name: "Trip" });
    await setBoardVisibility(ann.id, "public");
    await setSavePlaces(ann.id, { activityId: a }, { main: false, boards: [x.id] });
    expect(await savePlaces(ann.id, { activityId: a })).toMatchObject({ main: false, boards: [{ on: true }] });
    expect(await boardForViewer(ann.id, bo.id)).toEqual([]);
    await setSavePlaces(ann.id, { activityId: a }, { main: true, boards: [x.id] });
    expect((await getBoardStyle(ann.id)).style.off).toEqual([]);
    expect(await boardForViewer(ann.id, bo.id)).toHaveLength(1);
  });

  it("nothing ticked removes the save; nothing ticked and nothing saved does nothing", async () => {
    const ann = await person("Ann"), [a, b] = await ideas(2);
    const x = await createBoard(ann.id, { name: "Trip" });
    const r = await setSavePlaces(ann.id, { activityId: a }, { main: true, boards: [x.id] });
    await updateBoardItem(ann.id, r.itemId!, { notes: "ask Sam" });
    expect((await savePlaces(ann.id, { activityId: a })).hasDetail).toBe(true);
    await setSavePlaces(ann.id, { activityId: b }, { main: false, boards: [] });
    expect(await listBoard(ann.id)).toHaveLength(1);
    await setSavePlaces(ann.id, { itemId: r.itemId! }, { main: false, boards: [] });
    expect([await listBoard(ann.id), await on(ann, "Trip")]).toEqual([[], []]);
  });

  it("puts it on a board inside the Life Board, and makes new ones", async () => {
    const ann = await person("Ann"), [a] = await ideas(1);
    const item = await saveToBoard(ann.id, a);
    const dream = await makeSavePlace(ann.id, { name: "  Dream   house ", inside: true });
    expect(dream).toMatchObject({ inside: true, name: "Dream house" });
    expect((await makeSavePlace(ann.id, { name: "dream house", inside: true })).id).toBe(dream.id);
    await saveBoardStyle(ann.id, { off: [item.id] });
    await setSavePlaces(ann.id, { activityId: a }, { main: true, section: dream.id, boards: [] });
    expect((await listBoard(ann.id))[0].theme).toBe(dream.id);
    expect(await savePlaces(ann.id, { activityId: a })).toMatchObject({ main: true, section: dream.id, sections: [{ key: dream.id, name: "Dream house" }] });
    // Leaving the board out hides it in that inner board too.
    const own = await makeSavePlace(ann.id, { name: "Own" });
    await setSavePlaces(ann.id, { activityId: a }, { main: false, boards: [own.id] });
    expect((await getBoardStyle(ann.id)).style.off).toHaveLength(2);
    await setSavePlaces(ann.id, { activityId: a }, { main: true, section: null, boards: [own.id] });
    expect(await savePlaces(ann.id, { activityId: a })).toMatchObject({ main: true, section: null });
    await expect(setSavePlaces(ann.id, { activityId: a }, { main: true, section: "nope", boards: [] })).rejects.toThrow();
    await expect(makeSavePlace(ann.id, { name: " " })).rejects.toThrow();
  });

  it("includes boards you were invited to, never anyone else's", async () => {
    const ann = await person("Ann"), bo = await person("Bo"), [a] = await ideas(1);
    await setFollow(ann.id, bo.username, true);
    await setFollow(bo.id, ann.username, true);
    const ours = await createBoard(ann.id, { name: "Us" }), hers = await createBoard(ann.id, { name: "Private" });
    await addEditor(ann.id, ours.id, bo.id);
    expect((await savePlaces(bo.id, { activityId: a })).boards).toMatchObject([{ id: ours.id, owner: "Ann" }]);
    const r = await setSavePlaces(bo.id, { activityId: a }, { main: false, boards: [ours.id] });
    expect(await on(ann, "Us")).toEqual([r.itemId]);
    await expect(setSavePlaces(bo.id, { activityId: a }, { main: true, boards: [hers.id] })).rejects.toThrow(/gone/);
    expect(await on(ann, "Private")).toEqual([]);
    // Someone else's save can't be reached by its id.
    await expect(setSavePlaces(ann.id, { itemId: r.itemId! }, { main: true, boards: [] })).rejects.toThrow(/gone/);
  });
});
