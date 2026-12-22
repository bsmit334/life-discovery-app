import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { signup } from "@/lib/services";
import { adminClearProfilePicture, arrangeGrid, createPost, deletePost, getProfile, saveProfileDesign, updatePost, updateProfile } from "@/lib/social";
import { createUpload, writeLocal } from "@/lib/storage";
import { BOARD_THEMES, type BoardThemeId } from "@/lib/boardTheme";
import { MAX_SECTIONS, applyLook, cleanDesign, collageSpans, coloursOf, contrast, fillSections, isPlain, plainDesign, scrapbookPages, type ProfileDesign } from "@/lib/profileDesign";

const P = (id: string, mediaKind = "image") => ({ id, mediaKind });

describe("profile layouts", () => {
  it("always has a place for all posts, and drops anything made up", () => {
    const d = cleanDesign({ theme: "nope", bg: "url(x)", font: "evil", sections: [
      { id: "s1", kind: "picked", title: "  Trip   2027 ", layout: "collage", shape: "toString", posts: ["a", "a", 3] },
      { id: "s1", kind: "picked", title: "twice" }, { id: "<b>", kind: "picked" }, { kind: "html" }, null,
    ] });
    expect(d).toEqual({ sections: [
      { id: "s1", kind: "picked", title: "Trip 2027", layout: "collage", shape: "rect", posts: ["a"] },
      { id: "posts", kind: "posts", title: "", layout: "grid", shape: "rect" },
    ] });
    const many = cleanDesign({ sections: [...Array(20)].map((_, i) => ({ id: `s${i}`, kind: "picked", posts: [] })) });
    expect(many.sections).toHaveLength(MAX_SECTIONS + 1);
    expect(isPlain(cleanDesign(null))).toBe(true);
  });

  it("collages fill every row for any number of photos", () => {
    for (let n = 1; n <= 40; n++) {
      const spans = collageSpans(n);
      expect(spans).toHaveLength(n);
      expect(spans.reduce((t, [c, r]) => t + c * r, 0) % 3).toBe(0);
      expect(scrapbookPages(n).reduce((t, p) => t + p.places.length, 0)).toBe(n);
      for (const page of scrapbookPages(n)) for (const b of page.places) expect(b.x >= 0 && b.x + b.w <= 100 && b.y + b.h <= page.h).toBe(true);
    }
  });

  it("fills sections, and can leave out what's already shown", () => {
    const d = cleanDesign({ sections: [{ id: "s1", kind: "picked", title: "x", posts: ["c", "gone", "a"] }, { kind: "videos" }, { kind: "posts", rest: true }] });
    const got = fillSections(d, [P("a"), P("b"), P("c"), P("v", "video")]).map((x) => x.posts.map((p) => p.id));
    expect(got).toEqual([["c", "a"], ["v"], ["b"]]);
  });

  it("keeps words readable on every theme and any colour", () => {
    const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
    const all: Pick<ProfileDesign, "theme" | "bg">[] = [...(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((theme) => ({ theme })), ...[...Array(500)].map((_, i) => ({ bg: hex((i * 33521) % 0xffffff) }))];
    for (const d of all) {
      const c = coloursOf(d)!;
      expect(contrast(c.ink, c.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.sub, c.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.accent, c.onAccent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("looks keep sections people named, and Standard is the plain grid", () => {
    const mine = cleanDesign({ sections: [{ id: "s9", kind: "picked", title: "Trip 2027", posts: ["a"] }] });
    expect(applyLook("scrapbook", mine, [P("a")]).sections[0]).toMatchObject({ title: "Trip 2027", posts: ["a"], layout: "cutouts" });
    expect(applyLook("collage", plainDesign(), [P("a"), P("v", "video")]).sections.map((s) => s.kind)).toEqual(["picked", "videos", "posts"]);
    expect(isPlain(applyLook("standard", mine, []))).toBe(true);
  });
});

describe("saving a profile layout", () => {
  beforeEach(freshDB);
  const setup = async () => {
    const [a, b] = [await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" }), await signup({ email: "bob@test.dev", name: "Bob", password: "test-pass-1" })];
    const post = async (id: string) => {
      const t = await createUpload(id, "image/jpeg", 10);
      await writeLocal(t.path, new Uint8Array([1, 2, 3]));
      return (await createPost(id, { path: t.path, caption: "hello", rightsConfirmed: true })).id;
    };
    return { a, b, mine: [await post(a.id), await post(a.id), await post(a.id)], theirs: await post(b.id) };
  };
  const trip = (posts: string[], title = "Trip 2027") => ({ theme: "linen", sections: [{ id: "s1", kind: "picked", title, layout: "cutouts", shape: "mix", posts }] });
  const seen = async (viewer: string) => (await getProfile("alice", viewer))!.design?.sections[0].posts;

  it("shows visitors only posts they may see, and survives other profile changes", async () => {
    const { a, b, mine, theirs } = await setup();
    expect((await getProfile("alice", b.id))!.design).toBeNull();
    await saveProfileDesign(a.id, trip([...mine, theirs]));
    expect(await seen(b.id)).toEqual(mine);
    await updateProfile(a.id, { bio: "hi", banner: { preset: "ink" } });
    await arrangeGrid(a.id, { order: mine });
    expect((await getProfile("alice", b.id))!.design).toMatchObject({ theme: "linen" });
    await updatePost(a.id, mine[0], { archived: true });
    await (await db()).query("update posts set status = 'hidden' where id = $1", [mine[1]]);
    await deletePost(a.id, mine[2]);
    expect(await seen(b.id)).toEqual([]);
    expect(await seen(a.id)).toEqual([mine[1]]);
  });

  it("checks section names, and going back to plain clears it", async () => {
    const { a, b, mine } = await setup();
    await expect(saveProfileDesign(a.id, trip(mine, "you stupid bitch"))).rejects.toThrow();
    await saveProfileDesign(a.id, trip(mine));
    await saveProfileDesign(a.id, { sections: [] });
    expect((await getProfile("alice", b.id))!.design).toBeNull();
  });

  it("a curator can reset a layout, members can't", async () => {
    const { a, b, mine } = await setup();
    await saveProfileDesign(a.id, trip(mine));
    await expect(adminClearProfilePicture(b.id, "alice", "design")).rejects.toThrow(/Admins/);
    const [admin] = await (await db()).query("select id from users where role = 'admin' limit 1");
    await adminClearProfilePicture(admin.id, "alice", "design");
    expect((await getProfile("alice", b.id))!.design).toBeNull();
  });
});
