import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { saveToBoard, signup } from "@/lib/services";
import { saveBoardStyle } from "@/lib/boardStyle";
import { addPiece } from "@/lib/boardBlocks";
import { createBoard } from "@/lib/boards";
import { PICTURE_SIZE, boardPicture, choose, fitText, mayPost, placeAll, type PicturePiece } from "@/lib/boardPicture";
import { BOARD_LAYOUTS, type BoardLayoutId } from "@/lib/boardTheme";

const person = (n: string) => signup({ email: `${n}@pic.dev`, name: `${n} Test`, password: "test-pass-1" }) as unknown as Promise<{ id: string; username: string }>;
const STOCK = "https://images.unsplash.com/photo-1501761095094-94d36f57edbb?w=400";
const pieces = (n: number): PicturePiece[] => Array.from({ length: n }, (_, k) => ({ id: `p${k}`, label: `Thing ${k}`, photo: STOCK }));

describe("which photos may go in a picture posted outside Lively", () => {
  it("free stock photos and your own uploads only", () => {
    const file = `${"a".repeat(24)}.jpg`;
    expect(mayPost(STOCK, "usr_me")).toBe(true);
    expect(mayPost(`/api/media/u/usr_me/${file}`, "usr_me")).toBe(true);
    expect(mayPost(`/api/media/u/usr_other/${file}`, "usr_me")).toBe(false);
    for (const bad of ["https://a-restaurant.ca/photo.jpg", "https://images.unsplash.com.evil.dev/photo-1", "http://169.254.169.254/latest", "https://images.unsplash.com@evil.dev/photo-1", "/api/album/x", null]) expect(mayPost(bad, "usr_me")).toBe(false);
  });
});

describe("laying it out", () => {
  it("every layout and count stays inside the picture, on both shapes", () => {
    for (const layout of Object.keys(BOARD_LAYOUTS) as BoardLayoutId[]) for (const f of ["story", "post"] as const) for (let n = 1; n <= PICTURE_SIZE[f].max; n++) {
      const { board } = PICTURE_SIZE[f], spots = placeAll({ look: { layout }, free: {} }, pieces(n), 980, board);
      expect(spots).toHaveLength(n);
      for (const s of spots) {
        expect(s.w).toBeGreaterThan(80);
        expect(s.x).toBeGreaterThan(-50);
        expect(s.x + s.w).toBeLessThan(1030);
        expect(s.y + s.h).toBeLessThan(board + 50);
      }
    }
  });
  it("a board arranged by hand keeps its places", () => {
    const free = { p0: { x: 0, y: 0, w: 40, h: 40, r: 5, z: 2 }, p1: { x: 50, y: 0, w: 50, h: 50, r: 0, z: 1 }, p2: { x: 0, y: 60, w: 100, h: 40, r: 0, z: 3 }, far: { x: 0, y: 900, w: 50, h: 50, r: 0, z: 4 } };
    const spots = placeAll({ look: { layout: "free" }, free }, [...pieces(3), { id: "far", label: "Far", photo: STOCK }], 980, 1080);
    expect(spots.map((s) => s.piece.id)).toEqual(["p1", "p0", "p2"]);
    expect(spots[0].x).toBeGreaterThan(spots[1].x);
    expect(spots[1].r).toBe(5);
  });
  it("photos come before names without one, and what you leave out stays out", () => {
    const plain: PicturePiece = { id: "plain", label: "No photo" };
    expect(choose([plain, ...pieces(9)], new Set(), 9).some((p) => p.id === "plain")).toBe(false);
    expect(choose([plain, ...pieces(3)], new Set(["p1"]), 9).map((p) => p.id)).toEqual(["plain", "p0", "p2"]);
  });
  it("long words shrink to fit", () => {
    expect(fitText("Extraordinarily", 200, 200, 120)).toBeLessThan(25);
  });
});

describe("the picture of your board", () => {
  beforeEach(freshDB);
  async function mine() {
    const ann = await person("Ann");
    const [a] = await (await db()).query("select id from activities where status = 'published' limit 1");
    await saveToBoard(ann.id, a.id);
    return ann;
  }
  it("has its name, words and saves, and nothing private", async () => {
    const ann = await mine();
    await (await db()).query("update board_items set notes = 'secret note' where user_id = $1", [ann.id]);
    await addPiece(ann.id, { kind: "list", data: { title: "Secret list", items: [{ text: "hidden thing" }] } } as never);
    await saveBoardStyle(ann.id, { title: "My 2027", cards: [{ id: "c_word1", kind: "quote", text: "Be brave", color: "#ffffff", photo: null, section: null }] });
    const p = await boardPicture(ann.id, null);
    expect(p.title).toBe("My 2027");
    expect(p.pieces).toHaveLength(2);
    expect(JSON.stringify(p)).not.toMatch(/secret|hidden thing/i);
  });
  it("only the owner can make one", async () => {
    const ann = await mine(), bo = await person("Bo");
    const b = await createBoard(ann.id, { name: "Summer", scratch: true });
    expect((await boardPicture(ann.id, b.id)).title).toBe("Summer");
    await expect(boardPicture(bo.id, b.id)).rejects.toThrow();
  });
});
