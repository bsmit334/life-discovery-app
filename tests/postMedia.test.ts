import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { signup } from "@/lib/services";
import { createPost, deletePost, getPost } from "@/lib/social";
import { createUpload, objectExists, writeLocal } from "@/lib/storage";
import { cleanFraming, isHeic, slidesOf, takePhotos } from "@/lib/postMedia";

async function upload(userId: string, type = "image/jpeg") {
  const t = await createUpload(userId, type, 10);
  await writeLocal(t.path, new Uint8Array([1, 2, 3]));
  return t.path;
}

describe("Instagram-style posts: carousels, reels, framing", () => {
  beforeEach(freshDB);
  const me = () => signup({ email: "cara@test.dev", name: "Cara", password: "test-pass-1" });

  it("shares up to 10 photos as one carousel post, in order, with filters kept", async () => {
    const a = await me();
    const paths = [await upload(a.id), await upload(a.id), await upload(a.id)];
    const post = await createPost(a.id, {
      path: paths[0], rightsConfirmed: true, format: "post", aspect: "1:1",
      slides: paths.map((p, i) => ({ path: p, filter: i === 1 ? "mono" : "nope" })),
    });
    const got = (await getPost(post.id, a.id))!;
    expect(got.aspect).toBe("1:1");
    expect(got.format).toBe("post");
    expect(slidesOf(got).map((s) => s.path)).toEqual(paths);
    expect(slidesOf(got)[1].filter).toBe("mono");
    expect(slidesOf(got)[0].filter).toBeUndefined();
    const eleven = await Promise.all(Array.from({ length: 11 }, () => upload(a.id)));
    await expect(createPost(a.id, { path: eleven[0], rightsConfirmed: true, slides: eleven.map((path) => ({ path })) })).rejects.toThrow(/up to 10/);
  });

  it("reels are one video, full screen, with trim saved", async () => {
    const a = await me();
    const photo = await upload(a.id);
    await expect(createPost(a.id, { path: photo, rightsConfirmed: true, format: "reel" })).rejects.toThrow(/Reels are videos/);
    const vid = await upload(a.id, "video/mp4");
    await expect(createPost(a.id, { path: vid, rightsConfirmed: true, slides: [{ path: vid }, { path: photo }] })).rejects.toThrow(/one video on its own/);
    const reel = await createPost(a.id, { path: vid, rightsConfirmed: true, format: "reel", aspect: "4:5", slides: [{ path: vid, start: 2, end: 9.5, x: 30, filter: "warm" }] });
    const got = (await getPost(reel.id, a.id))!;
    expect(got.format).toBe("reel");
    expect(got.aspect).toBe("9:16");
    expect(slidesOf(got)[0]).toMatchObject({ kind: "video", start: 2, end: 9.5, x: 30, filter: "warm" });
  });

  it("can't sneak someone else's file into a carousel, and deleting removes every file", async () => {
    const a = await me();
    const b = await signup({ email: "dan@test.dev", name: "Dan", password: "test-pass-1" });
    const mine = await upload(a.id), theirs = await upload(b.id);
    await expect(createPost(a.id, { path: mine, rightsConfirmed: true, slides: [{ path: mine }, { path: theirs }] })).rejects.toThrow(/Upload/);
    await expect(createPost(a.id, { path: mine, rightsConfirmed: true, slides: [{ path: theirs }, { path: mine }] })).rejects.toThrow(/Upload/);
    const second = await upload(a.id);
    const post = await createPost(a.id, { path: mine, rightsConfirmed: true, slides: [{ path: mine }, { path: second }] });
    await deletePost(a.id, post.id);
    expect(await objectExists(mine)).toBe(false);
    expect(await objectExists(second)).toBe(false);
  });

  it("holds exactly 10 photos, and keeps the first ones when too many are picked", async () => {
    const a = await me();
    const ten = await Promise.all(Array.from({ length: 10 }, () => upload(a.id)));
    const post = await createPost(a.id, { path: ten[0], rightsConfirmed: true, slides: ten.map((path) => ({ path })) });
    expect(slidesOf((await getPost(post.id, a.id))!).map((s) => s.path)).toEqual(ten);
    expect(takePhotos(0, [1, 2, 3])).toEqual({ keep: [1, 2, 3], note: "" });
    expect(takePhotos(8, [1, 2, 3])).toEqual({ keep: [1, 2], note: "A post holds up to 10 photos, so 1 was left out." });
    expect(takePhotos(10, [1]).keep).toEqual([]);
    expect(isHeic({ type: "", name: "IMG_1.HEIC" })).toBe(true);
    expect(isHeic({ type: "image/jpeg", name: "a.jpg" })).toBe(false);
  });

  it("older single-file posts still work", async () => {
    const a = await me();
    const post = await createPost(a.id, { path: await upload(a.id), rightsConfirmed: true });
    const got = (await getPost(post.id, a.id))!;
    expect(got.slides).toBeUndefined();
    expect(slidesOf(got)).toHaveLength(1);
    expect(cleanFraming({ start: 5, end: 3, x: 500 }, "video")).toEqual({ start: 5, x: 100 });
  });
});
