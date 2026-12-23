import { beforeEach, describe, expect, it } from "vitest";
import { cleanStickers } from "@/lib/storyStickers";
import { CENTRED, cropRect, decorSvg, edge, gridFor, slide, TEMPLATES, wordId, wordsFor } from "@/lib/storyTemplates";
import { addPhoto, myPhotos } from "@/lib/boardPhotos";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";

describe("story templates", () => {
  it("every space sits on the frame and every shape is drawable", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) {
      expect(t.slots.length).toBeGreaterThan(0);
      expect(t.slots.length).toBeLessThanOrEqual(9);
      for (const s of t.slots) {
        const e = edge(s);
        expect(s.x - e.side, t.id).toBeGreaterThanOrEqual(0);
        expect(s.y - e.side, t.id).toBeGreaterThanOrEqual(0);
        expect(s.x + s.w + e.side, t.id).toBeLessThanOrEqual(1081);
        expect(s.y + s.h + e.bottom, t.id).toBeLessThanOrEqual(1921);
      }
      expect(decorSvg(t, t.back, 40)).not.toMatch(/NaN|undefined/);
    }
  });
  it("the words survive the server's check exactly as written", () => {
    for (const t of TEMPLATES) {
      const { stickers } = wordsFor(t, t.back, t.pct ?? 0);
      expect(cleanStickers(stickers), t.id).toEqual(stickers);
    }
  });
  it("suggestions are listed so they're never shared, and written words carry over", () => {
    const bday = TEMPLATES.find((t) => t.id === "birthday")!, trip = TEMPLATES.find((t) => t.id === "route")!;
    const first = wordsFor(bday, bday.back, 0);
    expect(first.hints).toEqual([wordId("name"), wordId("sub")]);
    const wrote = first.stickers.filter((s) => s.id === wordId("title")).map((s) => ({ ...s, text: "Lisbon" }));
    const next = wordsFor(trip, trip.back, 0, wrote);
    expect(next.stickers.find((s) => s.id === wordId("title"))!.text).toBe("Lisbon");
    expect(next.hints).not.toContain(wordId("title"));
  });
  it("a photo always covers its space, however it's moved or tilted", () => {
    const s = { x: 0, y: 0, w: 400, h: 600, rot: 7 };
    for (const [w, h] of [[4000, 3000], [900, 1600], [500, 500]]) {
      let c = { ...CENTRED, zoom: 1.4 };
      for (const [dx, dy] of [[5000, 20], [-9000, -4000], [30, 700]]) {
        c = slide(s, w, h, c, dx, dy);
        const r = cropRect(s, w, h, c);
        expect(r.x).toBeLessThanOrEqual(0.001); expect(r.y).toBeLessThanOrEqual(0.001);
        expect(r.x + r.w).toBeGreaterThanOrEqual(s.w - 0.001); expect(r.y + r.h).toBeGreaterThanOrEqual(s.h - 0.001);
      }
    }
  });
  it("a plain collage fits the number of photos", () => {
    for (let n = 2; n <= 9; n++) expect(gridFor(n).slots.length).toBe(n);
    expect(gridFor(1).slots.length).toBe(2);
    expect(gridFor(20).slots.length).toBe(9);
  });
});

describe("photos for a story", () => {
  beforeEach(freshDB);
  it("offers only photos you added yourself", async () => {
    const [a, b] = (await (await db()).query("select id from users order by id limit 2")).map((r) => r.id as string);
    const jpg = new Uint8Array(200); jpg.set([0xff, 0xd8, 0xff]);
    const mine = await addPhoto(a, { full: jpg, small: jpg, section: "Trip 2027", w: 10, h: 10 });
    await addPhoto(b, { full: jpg, small: jpg, section: "pets", w: 10, h: 10 });
    expect((await myPhotos(a)).photos.map((p) => p.id)).toEqual([mine.id]);
  });
});
