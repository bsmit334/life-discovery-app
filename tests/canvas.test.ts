import { describe, expect, it } from "vitest";
import { MAX_ZOOM, fitAll, keepInside, layBoard, minZoom, FARTHEST, lookingAt, onPiece, openView, roam, steppedBack, tether, touches, zoomAt } from "../lib/canvas";
import { cleanStyle, DEFAULT_STYLE, sectionTileId } from "../lib/boardTheme";

const phone = { w: 390, h: 664 }, desk = { w: 1280, h: 728 }, room = { top: 62, right: 14, bottom: 150, left: 14 };

describe("full-screen Life Board", () => {
  it("lays a board out wider on a computer than on a phone, and never leaves a hole after the section photos", () => {
    const many = { squares: 60, pieces: 20 };
    expect(layBoard("collage", many, desk).cols).toBeGreaterThan(layBoard("collage", many, phone).cols);
    const six = layBoard("collage", { squares: 24, blocks: 6, pieces: 6 }, desk);
    expect(6 % (six.cols / 2)).toBe(0);
  });
  it("opens at the top left, readable, and lets you see all of it when zoomed out", () => {
    const board = { w: 1440, h: 1600 };
    const v = openView(board, phone, room);
    expect([v.x, v.y]).toEqual([room.left, room.top]);
    expect(v.s).toBeGreaterThanOrEqual(0.62);
    expect(minZoom(board, phone, room)).toBeLessThanOrEqual(fitAll(board, phone, room));
  });
  it("opens lined up with the screen", () => {
    const board = { w: 1440, h: 1600 };
    const far = keepInside({ x: -9999, y: -9999, s: 1 }, board, phone, room);
    expect(far.x).toBe(phone.w - room.right - board.w);
    expect(far.y).toBe(phone.h - room.bottom - board.h);
    expect(keepInside({ x: 500, y: 500, s: 1 }, board, phone, room)).toEqual({ x: room.left, y: room.top, s: 1 });
    const small = keepInside({ x: 0, y: 0, s: 1 }, { w: 100, h: 100 }, phone, room);
    expect(small.x).toBe((phone.w - 100) / 2);
  });
  it("has no edges to run into when you move around", () => {
    for (const [x, y] of [[-90000, -90000], [90000, 4000], [12, -350000]]) expect(roam({ x, y, s: 1 }, phone)).toEqual({ x, y, s: 1 });
    const end = roam({ x: 1e9, y: -1e9, s: 2 }, phone), seen = lookingAt(end, phone);
    expect(seen.x + seen.w / 2).toBeCloseTo(-FARTHEST);
    expect(seen.y + seen.h / 2).toBeCloseTo(FARTHEST);
  });
  it("lines up a board whose pieces sit left of and above where it started", () => {
    const wide = { x: -3000, y: -2000, w: 5000, h: 4000 }, s = fitAll(wide, phone, room), v = keepInside({ x: 0, y: 0, s }, wide, phone, room);
    const seen = lookingAt(v, phone);
    expect(seen.x).toBeLessThanOrEqual(wide.x);
    expect(seen.x + seen.w).toBeGreaterThanOrEqual(wide.x + wide.w);
    expect(seen.y).toBeLessThanOrEqual(wide.y);
  });
  it("stops a flick before the board is gone", () => {
    const board = { x: -200, y: 0, w: 1000, h: 1000 };
    for (const [x, y] of [[-9000, 0], [9000, 9000], [0, -9000]]) expect(touches(board, lookingAt(tether({ x, y, s: 1 }, board, phone), phone))).toBe(true);
    expect(tether({ x: -100, y: -40, s: 1 }, board, phone)).toEqual({ x: -100, y: -40, s: 1 });
  });
  it("zooms around your fingers and stops at the limits", () => {
    const v = { x: -100, y: -50, s: 1 }, at = { x: 200, y: 300 };
    const z = zoomAt(v, 2, at, 0.3);
    expect((at.x - z.x) / z.s).toBeCloseTo((at.x - v.x) / v.s);
    expect(zoomAt(v, 100, at, 0.3).s).toBe(MAX_ZOOM);
    expect(zoomAt(v, 0.001, at, 0.3).s).toBe(0.3);
  });
  it("steps out of a section when you zoom out past it, and comes back from the piece you were in", () => {
    expect(steppedBack(0.3, 0.3)).toBe(false);
    expect(steppedBack(0.2, 0.3)).toBe(true);
    const piece = { x: 400, y: 200, w: 300, h: 300 }, v = onPiece(piece, phone);
    expect(v.x + (piece.x + 150) * v.s).toBeCloseTo(phone.w / 2);
    expect(piece.w * v.s).toBeGreaterThanOrEqual(phone.w);
    expect(piece.h * v.s).toBeGreaterThanOrEqual(phone.h - 0.001);
  });
  it("keeps the order of section photos and the show-every-save switch", () => {
    const id = sectionTileId("side hustles");
    const s = cleanStyle({ ...DEFAULT_STYLE, showAll: true, order: [id] });
    expect(s.showAll).toBe(true);
    expect(s.order).toContain(id);
    expect(cleanStyle({ ...DEFAULT_STYLE, showAll: "yes" }).showAll).toBe(false);
    expect(cleanStyle({ flat: ["Career", 4] }).flat).toEqual(["career"]);
  });
});
