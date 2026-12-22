import type { Records } from "@/lib/records";
import { beforeAll, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { signup } from "../lib/services";
import { addEditor, createBoard, updateBoard } from "../lib/boards";
import { listPieces } from "../lib/boardBlocks";
import { isVideo, youtubeId } from "../lib/boardPieces";
import { BOARD_TYPES, boardSetup, nextOn, type BoardTypeId } from "../lib/boardTypes";
import { cleanStyle } from "../lib/boardTheme";
import { setFollow } from "../lib/social";

let ann: string, bo: string, boName: string, annName: string;
beforeAll(async () => {
  await freshDB();
  const join = (n: string) => signup({ email: `${n}@types.dev`, name: n, password: "test-pass-123" });
  const a = await join("ann"), b = await join("bo");
  ann = a.id; bo = b.id; annName = a.username!; boName = b.username!;
});

describe("kinds of boards", () => {
  it("sets every kind up with sections, a look and pieces that survive saving", () => {
    for (const id of Object.keys(BOARD_TYPES) as BoardTypeId[]) {
      const s = boardSetup(id, { name: "Mine", today: "2026-12-22", photosOn: true });
      const saved = cleanStyle(s.style);
      expect(saved.sections.map((x) => x.name)).toEqual(BOARD_TYPES[id].sections.map((x) => x.name));
      expect(saved.sections.every((x) => x.cover)).toBe(true);
      expect(saved.layout).toBe(BOARD_TYPES[id].look.layout);
      expect(s.pieces.length).toBe(BOARD_TYPES[id].pieces.length + (id === "gym" ? 1 : 0));
    }
  });
  it("starts a gym board's records with your lifts, never invents a number, and leaves out photo albums that aren't on", () => {
    const s = boardSetup("gym", { name: "Gym", today: "2026-12-22", photosOn: false, answers: { unit: "kg", lifts: [{ name: "Bench press", now: "60" }, { name: "Squat", now: "" }, { name: "", now: "5" }, { name: "Row", now: "x" }] } });
    const records = s.pieces.filter((p) => p.kind === "records").map((p) => p.data as Records);
    expect(records).toHaveLength(1);
    expect(records[0].items.map((x) => [x.name, x.unit, x.log])).toEqual([["Bench press", "kg", [{ at: "2026-12-22", value: 60, reps: null }]], ["Squat", "kg", []], ["Row", "kg", []]]);
    expect(s.style.sections!.some((x) => x.key === "progress")).toBe(false);
  });
  it("counts down to the next anniversary, leap days included", () => {
    expect(nextOn("2023-06-14", "2026-12-22")).toBe("2027-06-14");
    expect(nextOn("2020-12-22", "2026-12-22")).toBe("2026-12-22");
    expect(nextOn("2024-02-29", "2026-12-22")).toBe("2028-02-29");
    expect(nextOn("nope", "2026-12-22")).toBeNull();
  });
  it("shares a couple board's pieces with the person invited and nobody else; a gym board's stay yours", async () => {
    await setFollow(ann, boName, true); await setFollow(bo, annName, true);
    const us = await createBoard(ann, { name: "Us", type: "couple", answers: { date: "2023-06-14" } });
    expect(us.visibility).toBe("private");
    await expect(listPieces(bo, us.id)).rejects.toThrow();
    await addEditor(ann, us.id, bo);
    expect((await listPieces(bo, us.id)).pieces.map((p) => p.kind)).toEqual(["booking", "list"]);
    const gym = await createBoard(ann, { name: "Gym", type: "gym" });
    await addEditor(ann, gym.id, bo);
    expect((await listPieces(bo, gym.id)).pieces).toEqual([]);
    expect((await updateBoard(ann, gym.id, { name: "Lifting" })).style.sections.length).toBeGreaterThan(2);
  });
  it("makes a plain board for an unknown kind", async () => {
    const b = await createBoard(ann, { name: "Plain", type: "constructor" });
    expect(b.style.sections).toEqual([]);
  });
});

describe("video links", () => {
  it("finds the video in every kind of YouTube address and in nothing else", () => {
    for (const u of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://youtu.be/dQw4w9WgXcQ?si=x", "https://m.youtube.com/shorts/dQw4w9WgXcQ"]) expect(youtubeId(u)).toBe("dQw4w9WgXcQ");
    for (const u of ["https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/watch?v=\"><script>", "https://www.youtube.com/@someone", "nope"]) expect(youtubeId(u)).toBeNull();
    expect(isVideo("https://www.instagram.com/reel/abc/")).toBe(true);
    expect(isVideo("https://www.instagram.com/someone/")).toBe(false);
  });
});
