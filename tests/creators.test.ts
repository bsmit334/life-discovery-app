import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { login, signup, updateBoardItem } from "@/lib/services";
import { adminPostReports, adminResolvePostReport, createPost, getPost, reportPost, savePost, updateProfile } from "@/lib/social";
import { createUpload, writeLocal } from "@/lib/storage";
import { creatorStudio, recordPostView } from "@/lib/creators";
import { listNotifications } from "@/lib/notifications";

async function upload(userId: string) {
  const t = await createUpload(userId, "video/mp4", 10);
  await writeLocal(t.path, new Uint8Array([1, 2, 3]));
  return t.path;
}

describe("creators", () => {
  beforeEach(freshDB);

  it("needs a rights confirmation, labels paid partnerships, and counts views, saves and plans as totals", async () => {
    const c = await signup({ email: "cr@test.dev", name: "Cree", password: "test-pass-1" });
    const v = await signup({ email: "vi@test.dev", name: "Vi", password: "test-pass-1" });
    expect((await updateProfile(c.id, { accountType: "creator" })).accountType).toBe("creator");
    await expect(createPost(c.id, { path: await upload(c.id) })).rejects.toThrow(/music or audio/);
    const post = await createPost(c.id, { path: await upload(c.id), caption: "First pottery night", activityId: "act_015", rightsConfirmed: true, sponsored: true });
    expect((await getPost(post.id, v.id))!.sponsored).toBe(true);

    await recordPostView(post.id, v.id);
    await recordPostView(post.id, v.id); // same day: once
    await recordPostView(post.id, c.id); // own views don't count
    const item = await savePost(v.id, post.id);
    await updateBoardItem(v.id, item.id, { state: "planning" });

    const s = await creatorStudio(c.id);
    expect(s.totals).toMatchObject({ posts: 1, views7: 1, views30: 1, saves: 1, plans: 1 });
    expect(s.posts[0].sponsored).toBe(true);
    expect(s.places.map((p) => p.id)).toEqual(["act_015"]);
    expect(JSON.stringify(s)).not.toContain(v.id); // never who
  });

  it("copyright reports come first, and a takedown tells the creator why", async () => {
    const c = await signup({ email: "cr@test.dev", name: "Cree", password: "test-pass-1" });
    const v = await signup({ email: "vi@test.dev", name: "Vi", password: "test-pass-1" });
    const { user: admin } = await login("admin@demo.local", "admin-test-pass");
    const a = await createPost(c.id, { path: await upload(c.id), rightsConfirmed: true });
    const b = await createPost(c.id, { path: await upload(c.id), rightsConfirmed: true });
    await reportPost(v.id, a.id, "meh", "spam");
    await reportPost(v.id, b.id, "that's my song", "copyright");
    const queue = await adminPostReports(admin.id);
    expect(queue[0]).toMatchObject({ postId: b.id, kind: "copyright" });
    await adminResolvePostReport(admin.id, queue[0].id, true);
    const n = (await listNotifications(c.id)).items[0];
    expect(n.kind).toBe("post_hidden");
    expect(n.body).toMatch(/music/);
  });
});
