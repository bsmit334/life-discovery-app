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
      theme: "neon",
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
    const a = await signup({ email: "s1@test.dev", name: "A", password: "password1" });
    const b = await signup({ email: "s2@test.dev", name: "B", password: "password1" });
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
