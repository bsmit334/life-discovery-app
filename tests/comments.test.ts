import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { adminAccounts, adminReviewAccount } from "@/lib/accountReview";
import { setBlock } from "@/lib/blocks";
import { addComment, adminComments, adminReviewComment, likeComment, listComments, pinComment, reportComment, saveCommentSettings, showComment } from "@/lib/comments";
import { db } from "@/lib/db";
import { setFlag } from "@/lib/flags";
import { listNotifications } from "@/lib/notifications";
import { signup } from "@/lib/services";
import { adminPostReports, adminResolvePostReport, createPost, getPost, reelsFeed, setFollow, suggestedAccounts, updatePost } from "@/lib/social";
import { createUpload, writeLocal } from "@/lib/storage";

type U = { id: string; username: string };
const join = (n: string) => signup({ email: `${n}@test.dev`, name: n, password: "test-pass-1" }) as Promise<unknown> as Promise<U>;
const adminId = async () => (await (await db()).query("select id from users where role = 'admin'"))[0].id as string;
const notes = async (id: string) => (await listNotifications(id)).items;
async function post(userId: string, caption = "") {
  const t = await createUpload(userId, "image/jpeg", 10);
  await writeLocal(t.path, new Uint8Array([1, 2, 3]));
  return createPost(userId, { path: t.path, caption, rightsConfirmed: true, topic: "making" });
}

describe("comments", () => {
  beforeEach(freshDB);

  it("replies, mentions, hearts and pins", async () => {
    const [a, b, c] = [await join("ann"), await join("bob"), await join("cyd")];
    const p = await post(a.id);
    const first = (await addComment(b.id, p.id, "Love this glaze")).comments[0];
    await addComment(a.id, p.id, "Thanks!", first.id);
    const reply = (await listComments(p.id, a.id)).comments.find((x) => x.parentId)!;
    const nested = await addComment(c.id, p.id, `@${b.username} me too`, reply.id);
    expect(nested.comments.filter((x) => x.parentId === first.id)).toHaveLength(2);
    expect((await notes(b.id)).map((n) => n.title)).toEqual(expect.arrayContaining([`${a.username} replied to your comment`, `${c.username} replied to your comment`]));
    await likeComment(a.id, first.id, true);
    expect((await listComments(p.id, c.id)).comments[0]).toMatchObject({ likedByPoster: true, liked: false });
    await expect(pinComment(b.id, first.id, true)).rejects.toThrow(/Only the person/);
    await addComment(c.id, p.id, "Second");
    const second = (await listComments(p.id, a.id)).comments.find((x) => x.text === "Second")!;
    expect((await pinComment(a.id, second.id, true)).comments[0].text).toBe("Second");
    await setBlock(c.id, b.username, true);
    expect((await listComments(p.id, c.id)).comments.map((x) => x.author.username)).not.toContain(b.username);
    await expect(addComment(c.id, p.id, "hey", first.id)).rejects.toThrow();
  });

  it("refuses abuse, records it, and pauses repeat offenders", async () => {
    const [a, b] = [await join("ann"), await join("bob")];
    const p = await post(a.id);
    await expect(addComment(b.id, p.id, "hope you get raped")).rejects.toThrow(/sexual violence/);
    await expect(addComment(b.id, p.id, "kys")).rejects.toThrow(/hurt themselves/);
    await addComment(b.id, p.id, "sorry");
    await expect(addComment(b.id, p.id, "I'll kill you")).rejects.toThrow(/24 hours/);
    await expect(addComment(b.id, p.id, "nice")).rejects.toThrow(/paused/);
    expect((await listComments(p.id, a.id)).comments.map((c) => c.text)).toEqual(["sorry"]);
    expect((await adminComments(await adminId())).refused).toHaveLength(3);
    await expect(adminComments(a.id)).rejects.toThrow(/Admins/);
  });

  it("holds doubtful comments for a curator, and only announces them once shown", async () => {
    const [a, b, c] = [await join("ann"), await join("bob"), await join("cyd")];
    const admin = await adminId();
    const p = await post(a.id);
    const r = await addComment(b.id, p.id, "see www.example.xyz");
    expect(r.held).toBe(true);
    expect(r.comments[0].waiting).toBe("curator");
    expect((await listComments(p.id, a.id)).comments).toEqual([]);
    expect(await notes(a.id)).toEqual([]);
    await expect(showComment(a.id, r.comments[0].id)).rejects.toThrow(); // the owner can't release it
    await addComment(c.id, p.id, "I want to kill myself");
    const { queue } = await adminComments(admin);
    expect(queue.map((q) => q.reason)).toEqual(["crisis", "link"]);
    await adminReviewComment(admin, r.comments[0].id, true);
    expect((await listComments(p.id, c.id)).comments.map((x) => x.text)).toContain("see www.example.xyz");
    expect((await notes(a.id)).map((n) => n.title)).toEqual([`${b.username} commented on your post`]);
    const support = await addComment(c.id, p.id, "I was raped, and this group helped me");
    expect(support).toMatchObject({ held: false, support: "assault" });
  });

  it("two reports hide a comment, and the words survive deletion", async () => {
    const [a, b, c] = [await join("ann"), await join("bob"), await join("cyd")];
    const admin = await adminId();
    const p = await post(a.id);
    const { id } = (await addComment(b.id, p.id, "mildly awful")).comments[0];
    await reportComment(c.id, id, "abuse");
    await reportComment(c.id, id, "abuse"); // the same person counts once
    expect((await listComments(p.id, a.id)).comments).toHaveLength(1);
    await reportComment(a.id, id, "spam");
    expect((await listComments(p.id, a.id)).comments).toHaveLength(0);
    expect((await adminComments(admin)).queue[0]).toMatchObject({ text: "mildly awful", reason: "reports", reports: ["abuse", "spam"] });
    await adminReviewComment(admin, id, false);
    expect((await adminComments(admin)).queue).toEqual([]);
    expect((await notes(b.id))[0].kind).toBe("comment_removed");
  });

  it("the owner decides who comments and which words to hide", async () => {
    const [a, b] = [await join("ann"), await join("bob")];
    const p = await post(a.id);
    await expect(saveCommentSettings(b.id, p.id, { from: "off" })).rejects.toThrow();
    await saveCommentSettings(a.id, p.id, { from: "followers", words: ["Wonky", " "] });
    await expect(addComment(b.id, p.id, "hi")).rejects.toThrow(/follow/);
    await setFollow(b.id, a.username, true);
    expect((await addComment(b.id, p.id, "So wonky!")).held).toBe(true);
    const mine = await listComments(p.id, a.id);
    expect(mine.settings).toEqual({ from: "followers", words: ["wonky"] });
    expect((await listComments(p.id, b.id)).settings).toBeUndefined();
    expect(mine.comments[0].waiting).toBe("yours");
    expect((await showComment(a.id, mine.comments[0].id)).comments[0].waiting).toBeUndefined();
    await saveCommentSettings(a.id, p.id, { from: "friends" });
    await expect(addComment(b.id, p.id, "hi")).rejects.toThrow(/friends/);
    await saveCommentSettings(a.id, p.id, { from: "off" });
    await expect(addComment(a.id, p.id, "hi")).rejects.toThrow(/off/);
  });
});

describe("real people and real businesses", () => {
  beforeEach(freshDB);
  const inReels = async (viewer: string, id: string) => (await reelsFeed(viewer, { limit: 500 })).some((p) => p.id === id);

  it("a post can say Other, or nothing, about what it is", async () => {
    const [a, b] = [await join("ann"), await join("bob")];
    await adminReviewAccount(await adminId(), a.username, true);
    for (const topic of ["other", undefined]) {
      const t = await createUpload(a.id, "image/jpeg", 10);
      await writeLocal(t.path, new Uint8Array([1, 2, 3]));
      const p = await createPost(a.id, { path: t.path, caption: "Sunday", rightsConfirmed: true, topic });
      expect((await (await db()).query("select topic from posts where id = $1", [p.id]))[0].topic).toBe(topic ?? null);
      expect(await inReels(b.id, p.id)).toBe(true);
    }
  });

  it("new accounts reach Reels after one look; clip pages don't", async () => {
    const [a, b, c] = [await join("ann"), await join("bob"), await join("cyd")];
    const admin = await adminId();
    const p = await post(a.id, "Daily clips from the best podcast clips");
    expect(await inReels(a.id, p.id)).toBe(true);
    expect(await inReels(b.id, p.id)).toBe(false);
    expect((await suggestedAccounts(b.id, 100)).map((x) => x.id)).not.toContain(a.id);
    await setFollow(c.id, a.username, true);
    expect(await inReels(c.id, p.id)).toBe(true); // followers see it
    expect(await getPost(p.id, b.id)).toBeTruthy(); // and so does anyone on their page
    expect((await adminAccounts(admin))[0]).toMatchObject({ username: a.username, status: "new", signals: ["clip account"], posts: [{ topic: "making" }] });
    await adminReviewAccount(admin, a.username, true);
    expect(await inReels(b.id, p.id)).toBe(true);
    await adminReviewAccount(admin, a.username, false);
    expect(await inReels(b.id, p.id)).toBe(false);
    expect(await inReels(c.id, p.id)).toBe(false);
    expect((await notes(a.id)).filter((n) => n.kind === "account_review")).toHaveLength(2);
    await expect(adminReviewAccount(b.id, a.username, true)).rejects.toThrow(/Admins/);
  });

  it("the switch lets new accounts straight in", async () => {
    const [a, b] = [await join("ann"), await join("bob")];
    const p = await post(a.id);
    await setFlag(await adminId(), "open_reels", true);
    expect(await inReels(b.id, p.id)).toBe(true);
  });

  it("checks captions: abuse refused, doubtful hidden until approved, daily limit", async () => {
    const [a, b] = [await join("ann"), await join("bob")];
    const admin = await adminId();
    await expect(post(a.id, "gonna rape you")).rejects.toThrow(/sexual violence/);
    const p = await post(a.id, "a genocide museum visit");
    expect(await getPost(p.id, b.id)).toBeNull();
    const [r] = await adminPostReports(admin);
    await adminResolvePostReport(admin, r.id, false);
    expect(await getPost(p.id, b.id)).toBeTruthy();
    await updatePost(a.id, p.id, { caption: "what a stupid bitch" });
    expect(await getPost(p.id, b.id)).toBeNull();
    for (let i = 0; i < 9; i++) await post(a.id);
    await expect(post(a.id)).rejects.toThrow(/10 posts a day/);
  });
});
