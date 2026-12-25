import { FIRST_PLACES, foodPlaces } from "../lib/foodPlaces";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { packPins, toPin, unpackPins } from "@/lib/mapPins";
import { smallPhoto } from "@/lib/photoSize";
import { allPublished, getActivity, mapPlaces } from "@/lib/services";
import { toCard } from "@/lib/recommend";
import { resetConnection } from "@/lib/db";
import { seedDatabase } from "@/lib/seed";

describe("kept listings", () => {
  beforeAll(async () => { process.env.DATA_DIR = "memory"; await resetConnection(); await db(); }, 120_000);
  afterAll(() => resetConnection());

  it("answers from memory, but shows a change right away", async () => {
    const before = await allPublished("london");
    const again = await allPublished("london");
    expect(again[0]).toBe(before[0]); // the same kept items
    expect(again).not.toBe(before); // in a new list, so sorting one page's copy can't disturb another's
    const id = before[0].id;
    await (await db()).query("update activities set status = 'hidden' where id = $1", [id]);
    expect((await allPublished("london")).some((a) => a.id === id)).toBe(false);
    await (await db()).transaction((tx) => tx.query("update activities set status = 'published' where id = $1", [id]));
    expect((await allPublished("london")).some((a) => a.id === id)).toBe(true);
  });

  it("gets many listings in one trip, each to the right asker", async () => {
    const d = await db();
    const ids = (await allPublished("london")).slice(0, 12).map((a) => a.id);
    await getActivity(ids[0]); // photos are kept from here on
    let trips = 0;
    const real = d.query;
    d.query = ((s: string, p?: unknown[]) => { trips++; return real(s, p); }) as typeof d.query;
    const got = await Promise.all([...ids, "nope"].map((id) => getActivity(id)));
    d.query = real;
    expect(got.map((a) => a?.id)).toEqual([...ids, undefined]);
    expect(trips).toBe(1);
  });

  it("says when all built-in listings are in", async () => {
    expect(await seedDatabase(await db())).toBe(true);
  });

  it("packs a city's pins small and gets the same pins back", async () => {
    const pins = (await mapPlaces("toronto")).map((a) => toPin(a));
    const packed = packPins(pins);
    expect(pins.length).toBeGreaterThan(5000);
    const back = unpackPins(JSON.parse(JSON.stringify(packed)));
    expect(back.length).toBe(pins.length);
    expect(back[77]).toMatchObject({ id: pins[77].id, title: pins[77].title, category: pins[77].category, placeKind: pins[77].placeKind, photo: pins[77].photo });
    expect(Math.abs(back[77].lat - pins[77].lat)).toBeLessThan(1e-5);
    expect(JSON.stringify(packed).length).toBeLessThan(2_000_000); // it was over 8 MB inside the page
  });

  it("sends cards without the parts they never show", async () => {
    const [activity] = await allPublished("london");
    const c = toCard({ activity, score: 0, slot: "familiar", reasons: ["a", "b"] });
    expect(c.activity).not.toHaveProperty("summary");
    expect(c.activity.media).not.toHaveProperty("large");
    expect(c.reasons).toEqual(["a"]);
  });
});

describe("places on Food", () => {
  it("keeps the same order for the page and for the rest that follows it", async () => {
    const [page, rest] = [await foodPlaces("toronto"), await foodPlaces("toronto")];
    expect(page.length).toBeGreaterThan(FIRST_PLACES * 10);
    expect(rest.slice(0, FIRST_PLACES).map((p) => p.id)).toEqual(page.slice(0, FIRST_PLACES).map((p) => p.id));
    expect(new Set(rest.map((p) => p.id)).size).toBe(rest.length);
  });
});

describe("smallPhoto", () => {
  it("asks Apple for album covers the size they're shown", () => {
    expect(smallPhoto("https://is1-ssl.mzstatic.com/image/thumb/a/b.jpg/400x400bb.jpg", 300)).toBe("https://is1-ssl.mzstatic.com/image/thumb/a/b.jpg/300x300bb-80.jpg");
  });
  it("asks sites that can for a smaller copy, and leaves the rest alone", () => {
    expect(smallPhoto("https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/A.jpg/1280px-A.jpg?x=1")).toBe("https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/A.jpg/500px-A.jpg?x=1");
    expect(smallPhoto("https://images.unsplash.com/photo-1?w=600&h=780&q=70", 300)).toBe("https://images.unsplash.com/photo-1?w=300&h=390&q=50");
    expect(smallPhoto("https://static1.squarespace.com/a.jpg?format=1500w")).toBe("https://static1.squarespace.com/a.jpg?format=500w");
    for (const u of ["https://example.com/a.jpg?w=2000", "/uploads/a.jpg", "https://upload.wikimedia.org/wikipedia/commons/0/04/A.jpg"]) expect(smallPhoto(u)).toBe(u);
  });
});
