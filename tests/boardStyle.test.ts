import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { getBoardStyle, photoLibrary, saveBoardStyle } from "@/lib/boardStyle";
import { arrange, cleanStyle, DEFAULT_STYLE } from "@/lib/boardTheme";
import { db } from "@/lib/db";

describe("Life Board look", () => {
  beforeEach(freshDB);

  it("cleans whatever the browser sends", () => {
    const s = cleanStyle({
      title: "  My   year of firsts  ".repeat(10),
      theme: "made-up",
      layout: "pinned",
      coverId: "bad id!",
      order: ["a", "a", "b", "<script>"],
      sizes: { a: "l", b: "huge" },
      photos: { a: "https://images.unsplash.com/photo-1?w=400", b: "javascript:alert(1)", c: "http://x.dev/a.jpg", d: "/api/media/u/usr_1/0123456789abcdef01234567.jpg" },
      extra: "ignored",
    });
    expect(s.title.length).toBeLessThanOrEqual(60);
    expect(s.title.startsWith("My year of firsts")).toBe(true);
    expect(s.theme).toBe(DEFAULT_STYLE.theme);
    expect(s.layout).toBe("pinned");
    expect(s.coverId).toBeNull();
    expect(s.order).toEqual(["a", "b"]);
    expect(s.sizes).toEqual({ a: "l" });
    expect(Object.keys(s.photos).sort()).toEqual(["a", "d"]);
    expect("extra" in s).toBe(false);
  });

  it("keeps your chosen order and puts new saves first", () => {
    const items = [{ id: "new" }, { id: "b" }, { id: "a" }];
    expect(arrange(items, ["a", "b"]).map((i) => i.id)).toEqual(["new", "a", "b"]);
  });

  it("saves per person, merges changes, and stays private", async () => {
    const a = await signup({ email: "s1@test.dev", name: "A", password: "test-pass-1" });
    const b = await signup({ email: "s2@test.dev", name: "B", password: "test-pass-1" });
    await saveBoardStyle(a.id, { theme: "forest", title: "Year of yes" });
    const after = await saveBoardStyle(a.id, { layout: "grid" });
    expect(after.style).toMatchObject({ theme: "forest", title: "Year of yes", layout: "grid" });
    expect((await getBoardStyle(b.id)).style).toEqual(DEFAULT_STYLE);
    expect((await exportMyData(a.id)).boardStyle.title).toBe("Year of yes");
    await deleteMyAccount(a.id);
    expect(await (await db()).query("select 1 from board_styles where user_id = $1", [a.id])).toHaveLength(0);
  });

  it("offers library photos without duplicates", async () => {
    const lib = await photoLibrary();
    expect(lib.length).toBeGreaterThan(5);
    const bases = lib.map((p) => p.url.split("?")[0]);
    expect(new Set(bases).size).toBe(bases.length);
  });
});

describe("freeform board and Journey photos", () => {
  beforeEach(freshDB);

  it("keeps freeform positions in range and drops junk", () => {
    const s = cleanStyle({ free: { a: { x: 500, y: -3, w: 2, r: 900, z: 3 }, b: { x: "1" }, "bad id": { x: 1, y: 1, w: 20 } }, bgColor: "#ABCDEF", bgPhoto: "javascript:x", font: "serif" });
    expect(s.free).toEqual({ a: { x: 100, y: -3, w: 4, r: 180, z: 3 } });
    expect(s.bgColor).toBe("#abcdef");
    expect(s.bgPhoto).toBeNull();
    expect(s.font).toBe("serif");
  });

  it("adds your own photos to your own Journey entries only", async () => {
    const { addReflection } = await import("@/lib/services");
    const { addJourneyPhoto, listJourneyPhotos, deleteJourneyPhoto } = await import("@/lib/journey");
    const { writeLocal } = await import("@/lib/storage");
    const a = await signup({ email: "j1@test.dev", name: "A", password: "test-pass-1" });
    const b = await signup({ email: "j2@test.dev", name: "B", password: "test-pass-1" });
    const { reflection } = await addReflection(a.id, { enjoyment: 5, wouldDoAgain: true, text: "First climb: loved it" });
    const path = `u/${a.id}/0123456789abcdef01234567.jpg`;
    await writeLocal(path, new Uint8Array([1, 2, 3]));
    await expect(addJourneyPhoto(b.id, reflection.id, `u/${b.id}/0123456789abcdef01234567.jpg`)).rejects.toThrow();
    await expect(addJourneyPhoto(b.id, reflection.id, path)).rejects.toThrow();
    const p = await addJourneyPhoto(a.id, reflection.id, path);
    expect(p.kind).toBe("image");
    expect((await listJourneyPhotos(a.id)).photos[reflection.id]).toHaveLength(1);
    expect((await listJourneyPhotos(b.id)).photos).toEqual({});
    await expect(deleteJourneyPhoto(b.id, p.id)).rejects.toThrow();
    await deleteJourneyPhoto(a.id, p.id);
    expect((await listJourneyPhotos(a.id)).photos).toEqual({});
  });
});

describe("board sections", () => {
  it("keeps clean, unique sections with their own look", () => {
    const s = cleanStyle({
      sections: [
        { key: "movement", name: "Gym and fitness", theme: "forest", layout: "pinned", cover: "https://images.unsplash.com/photo-1" },
        { key: "Movement", name: "Duplicate" },
        { key: "Summer 2027!!", name: "Summer 2027", theme: "made-up", layout: "reels" },
        { key: "", name: "No key" },
        "junk",
      ],
      free: { "movement.brd_1": { x: 10, y: 5, w: 20 }, "bad key.brd": { x: 1, y: 1, w: 20 } },
    });
    expect(s.sections.map((x) => x.key)).toEqual(["movement", "summer 2027"]);
    expect(s.sections[0]).toMatchObject({ name: "Gym and fitness", theme: "forest", layout: "pinned" });
    expect(s.sections[1]).toMatchObject({ theme: null, layout: "reels", cover: null });
    expect(Object.keys(s.free)).toEqual(["movement.brd_1"]);
  });
});

describe("the photo picker's address", () => {
  beforeEach(freshDB);
  it("gives a list to pick from, apart from album photos", async () => {
    const [library, album] = await Promise.all([import("@/app/api/board/library/route"), import("@/app/api/board/photos/route")]);
    expect(library.GET).not.toBe(album.GET);
    const picker = await import("node:fs").then((fs) => fs.readFileSync("components/board/PhotoPicker.tsx", "utf8"));
    expect(picker).toContain('"/api/board/library"');
    expect(picker).not.toContain("/api/board/photos");
    const photos = await photoLibrary();
    expect(Array.isArray(photos) && photos.length > 0).toBe(true);
    expect(photos[0]).toMatchObject({ url: expect.stringContaining("https://images.unsplash.com/"), large: expect.any(String), category: expect.any(String) });
  });
});
