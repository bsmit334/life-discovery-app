import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { signup, listBoard, deleteMyAccount } from "@/lib/services";
import {
  createPost, deletePost, getPost, getProfile, profilePosts, reelsFeed, reportPost, savePost, searchAccounts, setFollow, setLike,
  updatePost, updateProfile, adminResolvePostReport,
} from "@/lib/social";
import { createUpload, writeLocal } from "@/lib/storage";

async function upload(userId: string, type = "image/jpeg") {
  const t = await createUpload(userId, type, 10);
  await writeLocal(t.path, new Uint8Array([1, 2, 3]));
  return t.path;
}

describe("profiles, posts, follows", () => {
  beforeEach(freshDB);
  const two = async () => [
    await signup({ email: "alice@test.dev", name: "Alice", password: "test-pass-1" }),
    await signup({ email: "bob@test.dev", name: "Bob", password: "test-pass-1" }),
  ];

  it("gives every account a unique username", async () => {
    const [a] = await two();
    const a2 = await signup({ email: "alice2@test.dev", name: "Alice", password: "test-pass-1" });
    expect(a.username).toBe("alice");
    expect(a2.username).not.toBe("alice");
    await expect(updateProfile(a2.id, { username: "alice" })).rejects.toThrow(/taken/);
    await expect(updateProfile(a2.id, { username: "no spaces!" })).rejects.toThrow(/3–24/);
    expect((await updateProfile(a2.id, { username: "Alice.Two", bio: "hi", accountType: "business" })).username).toBe("alice.two");
  });

  it("demo accounts and posts are seeded so Reels isn't empty", async () => {
    const [a] = await two();
    const feed = await reelsFeed(a.id);
    expect(feed.length).toBeGreaterThan(20);
    expect(feed.every((p) => p.author.isDemo)).toBe(true);
    expect((await searchAccounts("clay", a.id))[0].username).toBe("forestcityclay");
  });

  it("posting needs a file the user actually uploaded", async () => {
    const [a, b] = await two();
    await expect(createPost(a.id, { path: "u/someone_else/abcdefabcdefabcdefabcdef.jpg", rightsConfirmed: true })).rejects.toThrow(/Upload/);
    const bobsFile = await upload(b.id);
    await expect(createPost(a.id, { path: bobsFile, rightsConfirmed: true })).rejects.toThrow(/Upload/);
    const notUploaded = (await createUpload(a.id, "video/mp4", 10)).path;
    await expect(createPost(a.id, { path: notUploaded, rightsConfirmed: true })).rejects.toThrow(/finish uploading/);
    const vid = await upload(a.id, "video/mp4");
    const post = await createPost(a.id, { path: vid, caption: "first!", activityId: "act_015", rightsConfirmed: true });
    expect(post.mediaKind).toBe("video");
    await (await db()).query("update users set review_status = 'ok' where id = $1", [a.id]); // checked once by a curator
    expect((await reelsFeed(b.id))[0].id).toBe(post.id); // new real videos lead Reels
    expect((await getProfile("alice", b.id))!.stats.posts).toBe(1);
  });

  it("archived posts are visible only to their owner", async () => {
    const [a, b] = await two();
    const post = await createPost(a.id, { path: await upload(a.id), rightsConfirmed: true });
    await updatePost(a.id, post.id, { archived: true });
    expect(await getPost(post.id, b.id)).toBeNull();
    expect(await getPost(post.id, a.id)).not.toBeNull();
    expect(await profilePosts("alice", b.id)).toHaveLength(0);
    expect(await profilePosts("alice", a.id, "archive")).toHaveLength(1);
    await expect(profilePosts("alice", b.id, "archive")).rejects.toThrow(/Only you/);
    expect((await reelsFeed(b.id)).some((p) => p.id === post.id)).toBe(false);
  });

  it("only the owner can edit or delete a post", async () => {
    const [a, b] = await two();
    const post = await createPost(a.id, { path: await upload(a.id), rightsConfirmed: true });
    await expect(updatePost(b.id, post.id, { archived: true })).rejects.toThrow(/not found/);
    await expect(deletePost(b.id, post.id)).rejects.toThrow(/not found/);
    await deletePost(a.id, post.id);
    expect(await getPost(post.id, a.id)).toBeNull();
  });

  it("follows and likes update counts", async () => {
    const [a, b] = await two();
    expect((await setFollow(b.id, "alice", true)).followers).toBe(1);
    expect((await setFollow(b.id, "alice", true)).followers).toBe(1); // idempotent
    expect((await getProfile("alice", b.id))!.isFollowing).toBe(true);
    expect((await getProfile("bob", a.id))!.stats.following).toBe(1);
    await expect(setFollow(a.id, "alice", true)).rejects.toThrow(/yourself/);
    const post = await createPost(a.id, { path: await upload(a.id), rightsConfirmed: true });
    expect((await setLike(b.id, post.id, true)).likes).toBe(1);
    expect((await setLike(b.id, post.id, false)).likes).toBe(0);
  });

  it("saving a post adds it to your own private board", async () => {
    const [a, b] = await two();
    const plain = await createPost(a.id, { path: await upload(a.id), caption: "Sunset paddle\nso good", rightsConfirmed: true });
    const item = await savePost(b.id, plain.id);
    expect(item.title).toBe("Sunset paddle");
    expect(item.postId).toBe(plain.id);
    expect(await listBoard(a.id)).toHaveLength(0);
    const linked = await savePost(b.id, "pst_demo_13"); // demo post linked to the film photo walk
    expect(linked.activityId).toBe("act_013");
    expect((await savePost(b.id, plain.id)).id).toBe(item.id); // no duplicates
  });

  it("reported posts can be hidden by a curator", async () => {
    const [a, b] = await two();
    const post = await createPost(a.id, { path: await upload(a.id), rightsConfirmed: true });
    const r = await reportPost(b.id, post.id, "spam");
    await expect(adminResolvePostReport(b.id, r.id, true)).rejects.toThrow(/Admins/);
    await adminResolvePostReport("usr_admin", r.id, true);
    expect(await getPost(post.id, b.id)).toBeNull();
    expect((await getPost(post.id, a.id))!.status).toBe("hidden");
  });

  it("deleting an account removes its posts", async () => {
    const [a, b] = await two();
    const post = await createPost(a.id, { path: await upload(a.id), rightsConfirmed: true });
    await setFollow(a.id, "bob", true);
    await deleteMyAccount(a.id);
    expect(await getPost(post.id, b.id)).toBeNull();
    expect((await getProfile("bob", b.id))!.stats.followers).toBe(0);
  });
});

describe("real London places", () => {
  beforeEach(freshDB);
  it("are seeded with addresses, websites and map locations, and replace fictional duplicates", async () => {
    const { allPublished } = await import("@/lib/services");
    const all = await allPublished();
    const real = all.filter((a) => a.id.startsWith("ldn_"));
    expect(real.length).toBeGreaterThan(50);
    expect(real.every((a) => a.website?.startsWith("http") && (a.address || a.tags.includes("rec-league")))).toBe(true);
    expect(real.filter((a) => a.lat && a.lng).length).toBeGreaterThan(50);
    expect(all.some((a) => a.id === "act_006")).toBe(false); // fictional bouldering gym retired
    const u = await signup({ email: "map@test.dev", name: "Map", password: "test-pass-1" });
    expect((await getPost("pst_demo_7", u.id))!.activityId).toBe("ldn_tvp");
  });
});
