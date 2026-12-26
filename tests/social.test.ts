import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { signup, listBoard, deleteMyAccount } from "@/lib/services";
import {
  createPost, deletePost, getPost, getProfile, profilePosts, reelsFeed, reportPost, savePost, searchAccounts, setFollow, setLike,
  updatePost, updateProfile, adminResolvePostReport, checkUsername, movedTo,
} from "@/lib/social";
import { setBlock } from "@/lib/blocks";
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

  it("a username can be changed to any free one, and old links still find the person", async () => {
    const [a, b] = await two();
    expect(await checkUsername(a.id, "bob")).toMatchObject({ ok: false, message: expect.stringMatching(/taken/) });
    expect(await checkUsername(a.id, "@New.Alice")).toMatchObject({ ok: true });
    expect(await checkUsername(a.id, "admin")).toMatchObject({ ok: false });
    const d = await db();
    for (const [i, url] of ["/u/alice", "/stories/alice?s=1", "/messages/alice", "/u/alice2", "/activity/alice"].entries())
      await d.query("insert into notifications (id, user_id, kind, title, url) values ($1, $2, 'x', 't', $3)", [`n${i}`, b.id, url]);
    expect((await updateProfile(a.id, { username: "@New.Alice" })).username).toBe("new.alice");
    expect((await d.query("select url from notifications where id like 'n_' and kind = 'x' order by id")).map((r) => r.url))
      .toEqual(["/u/new.alice", "/stories/new.alice?s=1", "/messages/new.alice", "/u/alice2", "/activity/alice"]);
    expect(await movedTo("Alice", b.id)).toBe("new.alice");
    expect(await movedTo("alice", "guest")).toBeNull(); // personal profiles are for members
    expect(await movedTo("nobody", b.id)).toBeNull();
    // Someone they blocked doesn't learn the new name.
    await setBlock(a.id, "bob", true);
    expect(await movedTo("alice", b.id)).toBeNull();
    await setBlock(a.id, "bob", false);
    // The old name is free again: whoever takes it gets it, and whoever had it last is found by it.
    await updateProfile(b.id, { username: "alice" });
    expect(await movedTo("alice", a.id)).toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    await updateProfile(b.id, { username: "bobby" });
    expect(await movedTo("alice", a.id)).toBe("bobby");
    // Both ask for the same free name at once: one gets it.
    const both = await Promise.allSettled([updateProfile(a.id, { username: "same.name" }), updateProfile(b.id, { username: "same.name" })]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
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
    const linked = await savePost(b.id, (await createPost(a.id, { path: await upload(a.id), activityId: "act_013", rightsConfirmed: true })).id);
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
  });
});
