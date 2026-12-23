import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { signup } from "@/lib/services";
import { createPost, deletePost, getPost } from "@/lib/social";
import { createUpload, objectExists, writeLocal } from "@/lib/storage";
import { slidesOf } from "@/lib/postMedia";
import { MAX_UPLOAD, planVideo } from "@/lib/videoPlan";
import { within } from "@/lib/videoFile";

const MB = 1024 * 1024;

describe("making videos smaller before they're uploaded", () => {
  it("shrinks a 4K phone video to 720p at 30 frames a second", () => {
    const p = planVideo({ codec: "hevc", w: 2160, h: 3840, duration: 30, size: 200 * MB, fps: 59.9 });
    expect(p).toEqual({ way: "shrink", w: 720, h: 1280, bits: 3_000_000, fps: 30 });
  });
  it("leaves a small H.264 video's picture alone, and never makes one bigger", () => {
    expect(planVideo({ codec: "avc", w: 720, h: 1280, duration: 20, size: 5 * MB, fps: 30 })).toEqual({ way: "tidy" });
    expect(planVideo({ codec: "hevc", w: 480, h: 640, duration: 10, size: 2 * MB, fps: 30 })).toMatchObject({ w: 480, h: 640 });
  });
  it("fits five minutes under the storage limit", () => {
    const p = planVideo({ codec: "hevc", w: 1080, h: 1920, duration: 300, size: 900 * MB, fps: 30 });
    if (p.way !== "shrink") throw new Error("should shrink");
    expect(((p.bits + 192_000) * 300) / 8).toBeLessThan(MAX_UPLOAD * 0.85);
    expect(p.bits).toBeGreaterThan(800_000);
  });
});

describe("never waiting forever", () => {
  it("gives up when time runs out or someone cancels", async () => {
    const never = new Promise(() => {});
    await expect(within(never, 10, "Too slow.")).rejects.toThrow("Too slow.");
    const stop = new AbortController();
    const waiting = within(never, 5000, "Too slow.", stop.signal);
    stop.abort();
    await expect(waiting).rejects.toThrow("Stopped.");
  });
});

describe("a video's still picture", () => {
  beforeEach(freshDB);
  const up = async (user: string, type: string) => {
    const t = await createUpload(user, type, 10);
    await writeLocal(t.path, new Uint8Array([1, 2, 3]));
    return t.path;
  };
  it("is kept with the post, only if it's yours, and goes when the post does", async () => {
    const a = await signup({ email: "cara@test.dev", name: "Cara", password: "test-pass-1" });
    const b = await signup({ email: "dan@test.dev", name: "Dan", password: "test-pass-1" });
    const vid = await up(a.id, "video/mp4"), still = await up(a.id, "image/jpeg"), theirs = await up(b.id, "image/jpeg");
    const post = await createPost(a.id, { path: vid, rightsConfirmed: true, format: "reel", slides: [{ path: vid, poster: still }] });
    expect(slidesOf((await getPost(post.id, a.id))!)[0].poster).toContain(still);
    await deletePost(a.id, post.id);
    expect(await objectExists(still)).toBe(false);
    const other = await up(a.id, "video/mp4");
    const second = await createPost(a.id, { path: other, rightsConfirmed: true, format: "reel", slides: [{ path: other, poster: theirs }] });
    expect(slidesOf((await getPost(second.id, a.id))!)[0].poster).toBeUndefined();
    await deletePost(a.id, second.id);
    expect(await objectExists(theirs)).toBe(true);
  });
});
