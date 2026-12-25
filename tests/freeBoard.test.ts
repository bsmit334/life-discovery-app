import { beforeEach, describe, expect, it } from "vitest";
import { BOARD_THEMES, DEFAULT_STYLE, THEMES_BY_MOOD, cleanStyle, contrast } from "../lib/boardTheme";
import { covers, nameSpot, BOARD_ID, TITLE_ID, boardWidth, freeDefault, freeWidth, pull, turnTo, typeSize } from "../lib/freeBoard";
import { boardsForViewer, createBoard, foldBoard, updateBoard } from "../lib/boards";
import { getBoardStyle } from "../lib/boardStyle";
import { signup } from "../lib/services";

import { freshDB } from "./helpers";

const who = async (n: string) => ({ user: (await signup({ name: n, email: `${n}@test.dev`, password: "test-pass-1" })) as { id: string } });

describe("colour combinations", () => {
  it("keeps every combination readable", () => {
    for (const [k, t] of Object.entries(BOARD_THEMES)) {
      expect(contrast(t.ink, t.bg), `${k} text`).toBeGreaterThan(4.5);
      expect(contrast(t.sub, t.bg), `${k} small text`).toBeGreaterThan(3);
    }
    expect(Object.keys(BOARD_THEMES).length).toBeGreaterThanOrEqual(60);
  });
  it("puts every combination in exactly one group, under its own name", () => {
    expect([...THEMES_BY_MOOD].sort()).toEqual(Object.keys(BOARD_THEMES).sort());
    expect(new Set(Object.values(BOARD_THEMES).map((t) => t.label)).size).toBe(THEMES_BY_MOOD.length);
  });
  it("saves your own colours and drops anything that isn't one", () => {
    const s = cleanStyle({ inkColor: "#ABCDEF", accentColor: "red;}", paperColor: "#112233" });
    expect([s.inkColor, s.accentColor, s.paperColor]).toEqual(["#abcdef", null, "#112233"]);
    const c = cleanStyle({ cards: [{ id: "c_shape001", kind: "shape", text: "", color: "#13579b", photo: null }, { id: "c_words001", kind: "quote", text: "x", color: "url(x)", photo: null }] }).cards;
    expect(c[0].color).toBe("#13579b");
    expect(c[1].color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("arranging freely", () => {
  it("keeps shape, height, tape and turn, within limits", () => {
    const f = cleanStyle({ free: { a: { x: 1, y: 2, w: 20, h: 900, r: 170, z: 3, s: "star", t: 1, b: "#ff0000" }, "travel.b": { x: 1, y: 1, w: 9, r: 0, z: 0, s: "constructor", b: "x" } } }).free;
    expect(f.a).toEqual({ x: 1, y: 2, w: 20, h: 300, r: 170, z: 3, s: "star", t: 1, b: "#ff0000" });
    expect(f["travel.b"]).toEqual({ x: 1, y: 1, w: 9, r: 0, z: 0 });
  });
  it("still reads boards arranged before shapes and heights", () => {
    expect(cleanStyle({ free: { a: { x: 1, y: 2, w: 20, r: 0, z: 0 } } }).free.a.h).toBeUndefined();
    expect(freeWidth({})).toBe(1000);
    expect(freeWidth({ [BOARD_ID]: boardWidth(1240) })).toBe(1240);
  });
  it("resizes from the corner without moving the opposite one, even when turned", () => {
    const p = { x: 10, y: 10, w: 20, h: 10, r: 90, z: 0 };
    const q = pull(p, -5, 10, false);
    expect(q.w).toBeCloseTo(30);
    expect(q.h).toBeCloseTo(15);
    // Turned a quarter, the top left corner sits at the top right on screen.
    expect(q.x + q.w / 2 + q.h! / 2).toBeCloseTo(p.x + p.w / 2 + p.h / 2);
    expect(q.y + q.h! / 2 - q.w / 2).toBeCloseTo(p.y + p.h / 2 - p.w / 2);
    const c = pull({ ...p, h: 20, r: 0 }, 10, 0, true);
    expect(c.w).toBe(c.h);
  });
  it("sticks to straight", () => {
    expect(turnTo(1, -40)).toBe(0);
    expect(turnTo(40, 1)).toBe(90);
    expect(turnTo(20, -20)).toBe(45);
  });
  it("starts pieces inside the board, and sizes words to their box", () => {
    for (let n = 0; n < 9; n++) { const p = freeDefault("big", n, 20, 0); expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x + p.w).toBeLessThanOrEqual(104); expect(p.y).toBeGreaterThanOrEqual(20); }
    expect(typeSize("Go", 20, 20, 0.6)).toBeGreaterThan(typeSize("Say yes to more firsts this year", 20, 20, 0.6));
  });
});

describe("boards made from scratch", () => {
  beforeEach(freshDB);
  it("opens empty, and visitors see only places of things they can see", async () => {
    const { user } = await who("free");
    const b = await createBoard(user.id, { name: "Mine", visibility: "public", scratch: true, theme: "cobalt" });
    expect([b.style.layout, b.style.theme, b.style.cards.length]).toEqual(["free", "cobalt", 0]);
    await updateBoard(user.id, b.id, { style: { cards: [{ id: "c_aaaa0001", kind: "shape", text: "", color: "#ffffff", photo: null }], off: ["bb_secret", TITLE_ID], free: { c_aaaa0001: { x: 1, y: 1, w: 10, r: 0, z: 0 }, bb_secret: { x: 1, y: 1, w: 10, r: 0, z: 0 }, [TITLE_ID]: { x: 1, y: 1, w: 10, r: 0, z: 0 } } } });
    const [seen] = await boardsForViewer(user.id, (await who("guest2")).user.id);
    expect(Object.keys(seen.style.free).sort()).toEqual([TITLE_ID, "c_aaaa0001"].sort());
    expect(seen.style.off).toEqual([TITLE_ID]);
  });
  it("keeps its arrangement when it moves into the Life Board", async () => {
    const { user } = await who("fold");
    const b = await createBoard(user.id, { name: "Big trip", scratch: true });
    await updateBoard(user.id, b.id, { style: { cards: [{ id: "c_zzzz0001", kind: "shape", text: "", color: "#ffffff", photo: null }], free: { c_zzzz0001: { x: 7, y: 1, w: 10, r: 0, z: 0 } } } });
    const { section } = await foldBoard(user.id, b.id);
    const { style } = await getBoardStyle(user.id);
    expect(style.free[`${section.replace(/[^A-Za-z0-9_-]/g, "-")}.c_zzzz0001`].x).toBe(7);
    expect(style.sections.find((x) => x.key === section)?.layout).toBe("free");
    expect(style.layout).toBe(DEFAULT_STYLE.layout);
  });
});

describe("names on photos stay readable", () => {
  const photo = { x: 5, y: 5, w: 42, h: 45, r: -3, z: 1 };
  it("keeps a caption at the bottom when nothing is in front", () => {
    expect(nameSpot("a", { a: photo, b: { x: 50, y: 5, w: 42, h: 45, r: 2, z: 2 } })).toBe(86);
  });
  it("moves it when only the tape of the piece in front reaches it", () => {
    const front = { x: 5, y: 47.5, w: 46, h: 50, r: 0, z: 2 };
    expect(nameSpot("a", { a: { ...photo, r: 0 }, b: front })).toBe(86);
    expect(nameSpot("a", { a: { ...photo, r: 0 }, b: { ...front, t: 1 } })).toBe(12);
  });
  it("counts the tilt of the piece in front", () => {
    const front = { x: 5, y: 47, w: 46, h: 50, r: 0, z: 2 };
    expect(covers(front, 8, 46.5)).toBe(false);
    expect(covers({ ...front, r: 6 }, 8, 46.5)).toBe(true);
  });
});
