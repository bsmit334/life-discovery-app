import { beforeEach, describe, expect, it, vi } from "vitest";
const push = vi.hoisted(() => vi.fn(async (..._a: unknown[]) => 1));
vi.mock("@/lib/push", async (orig) => ({ ...(await orig<typeof import("@/lib/push")>()), sendPush: push }));
import { freshDB } from "./helpers";
import { setBlock } from "@/lib/blocks";
import { addPollOption, endPoll, pinMessage, pollPlanned, react, readChatFile, votePoll } from "@/lib/chatExtras";
import { startFiles, sweepChatFiles, uploadSlot } from "@/lib/chatFiles";
import { isReaction } from "@/lib/chatKinds";
import { addDays, cityToday } from "@/lib/dates";
import { db } from "@/lib/db";
import { createPlan, respondToPlan } from "@/lib/friends";
import { addToGroup, createGroup, getGroup, listGroups, sendToGroup, unreadEverywhere } from "@/lib/groupChats";
import { getLive } from "@/lib/live";
import { acceptRequest, adminMessageReports, adminResolveMessageReport, editMessage, exportMessages, findCard, getThread, inbox, reportMessage, sendMessage, unsendMessage } from "@/lib/messages";
import { deleteMyAccount, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { getPrivate, putPrivate } from "@/lib/storage";

type P = { id: string; username: string };
const make = (name: string) => signup({ email: `${name.toLowerCase()}@test.dev`, name, password: "test-pass-1" }) as Promise<P>;
const befriend = async (x: P, y: P) => { await setFollow(x.id, y.username, true); await setFollow(y.id, x.username, true); };
/** Ann, Bo and Cy are all friends, in one group. */
async function crew() {
  const [a, b, c] = [await make("Ann"), await make("Bo"), await make("Cy")];
  await befriend(a, b); await befriend(a, c); await befriend(b, c);
  const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username], title: "Crew" });
  return { a, b, c, g: chatId };
}
const tick = () => new Promise((r) => setTimeout(r, 5));
const rows = async (sql: string, p: unknown[] = []) => (await db()).query(sql, p);
/** Start a file and put bytes where the browser would. */
async function upload(u: P, type: string, opts: { small?: boolean; bytes?: number; seconds?: number; peaks?: number[] } = {}) {
  const size = opts.bytes ?? 500;
  const { files: [f] } = await startFiles(u.id, [{ type, size, ...opts }]);
  const [r] = await rows("select path, small_path from chat_files where id = $1", [f.id]);
  await putPrivate(r.path, new Uint8Array(size).fill(7));
  if (r.small_path) await putPrivate(r.small_path, new Uint8Array(50).fill(1));
  return { id: f.id, path: r.path as string, small: r.small_path as string };
}
const last = async (u: P, g: string) => (await getGroup(u.id, g)).messages.at(-1)!;
const find = async (u: P, g: string, id: string) => (await getGroup(u.id, g)).messages.find((m) => m.id === id);

describe("photos, videos and voice in chats", () => {
  beforeEach(async () => { await freshDB(); push.mockClear(); });

  it("reach the people in the chat and nobody else", async () => {
    const { a, b, g } = await crew();
    const d = await make("Dee");
    const f = await upload(a, "image/jpeg", { small: true });
    await expect(readChatFile(a.id, f.id, false)).rejects.toThrow(/isn't here/); // not sent yet
    const m = await sendToGroup(a.id, g, { files: [f.id], text: "look" });
    expect(m.files).toMatchObject([{ id: f.id, kind: "photo", small: true }]);
    expect((await last(b, g)).files).toHaveLength(1);
    expect(await readChatFile(b.id, f.id, false)).toMatchObject({ type: "image/jpeg" });
    expect(((await readChatFile(b.id, f.id, true)) as { data: Uint8Array }).data).toHaveLength(50);
    await expect(readChatFile(d.id, f.id, false)).rejects.toThrow();
    // Someone added later doesn't get earlier photos.
    await befriend(a, d);
    await tick();
    await addToGroup(a.id, g, [d.username]);
    await expect(readChatFile(d.id, f.id, false)).rejects.toThrow();
    // Somebody else's file, a file twice, and a file that never arrived can't be sent.
    const mine = await upload(b, "image/jpeg");
    await expect(sendToGroup(a.id, g, { files: [mine.id] })).rejects.toThrow(/isn't there/);
    await expect(sendToGroup(a.id, g, { files: [f.id] })).rejects.toThrow(/isn't there/);
    const { files: [never] } = await startFiles(a.id, [{ type: "video/mp4", size: 100 }]);
    await expect(sendToGroup(a.id, g, { files: [never.id] })).rejects.toThrow(/didn't finish/);
    await expect(uploadSlot(b.id, f.path)).rejects.toThrow(/Not your upload/);
  });

  it("previews say what was sent, and limits hold", async () => {
    const { a, b, g } = await crew();
    const v = await upload(a, "audio/webm;codecs=opus", { seconds: 999, peaks: [5, 900, -1] });
    const m = await sendToGroup(a.id, g, { files: [v.id] });
    expect(m.files![0]).toMatchObject({ kind: "voice", seconds: 120, peaks: [5, 100, 0] });
    expect((await listGroups(b.id))[0].preview).toBe("Ann: Sent a voice message");
    const two = [(await upload(a, "image/jpeg")).id, (await upload(a, "image/jpeg")).id];
    await sendMessage(a.id, b.username, { files: two });
    expect((await inbox(b.id)).chats[0].preview).toBe("Sent 2 photos");
    await expect(startFiles(a.id, [{ type: "text/html", size: 5 }])).rejects.toThrow(/can't be sent/);
    await expect(startFiles(a.id, [{ type: "video/mp4", size: 40 * 1024 * 1024 }])).rejects.toThrow(/too big/);
    await rows("update chat_files set bytes = $1", [40 * 1024 * 1024]);
    await expect(startFiles(a.id, [{ type: "image/jpeg", size: 1000 }])).rejects.toThrow(/used your 80 MB/);
    await rows("update chat_files set bytes = $1, user_id = $2", [90 * 1024 * 1024, b.id]);
    await expect(startFiles(a.id, [{ type: "image/jpeg", size: 1000 }])).rejects.toThrow(/storage for chats is full/);
  });

  it("wait until a message request is accepted", async () => {
    const [a, d] = [await make("Ann"), await make("Dee")];
    const f = await upload(a, "image/jpeg");
    await expect(sendMessage(a.id, d.username, { files: [f.id] })).rejects.toThrow(/once @dee accepts/);
    expect((await inbox(d.id)).requests).toHaveLength(0);
    await sendMessage(a.id, d.username, { text: "hi" });
    await expect(sendMessage(a.id, d.username, { files: [f.id] })).rejects.toThrow(/once @dee accepts/);
    await acceptRequest(d.id, a.username);
    await sendMessage(a.id, d.username, { files: [f.id] });
    expect((await getThread(d.id, a.username)).messages.at(-1)!.files).toHaveLength(1);
  });

  it("are deleted when unsent, when the account goes, when never sent, and videos after 30 days", async () => {
    const { a, b, g } = await crew();
    const f = await upload(a, "image/jpeg", { small: true });
    const m = await sendToGroup(a.id, g, { files: [f.id] });
    await unsendMessage(a.id, m.id);
    expect(await getPrivate(f.path)).toBeNull();
    expect(await getPrivate(f.small)).toBeNull();
    expect(await rows("select 1 from chat_files")).toHaveLength(0);

    const bo = await upload(b, "image/jpeg");
    await sendToGroup(b.id, g, { files: [bo.id] });
    const loose = await upload(b, "image/jpeg");
    await deleteMyAccount(b.id);
    expect(await getPrivate(bo.path)).toBeNull();
    expect(await getPrivate(loose.path)).toBeNull();

    const old = await upload(a, "image/jpeg");
    const vid = await upload(a, "video/mp4");
    const pic = await upload(a, "image/jpeg");
    const sent = await sendToGroup(a.id, g, { files: [vid.id, pic.id] });
    await sweepChatFiles();
    expect(await getPrivate(old.path)).not.toBeNull();
    await rows("update chat_files set created_at = now() - interval '31 days'");
    await sweepChatFiles();
    expect(await getPrivate(old.path)).toBeNull();
    expect(await getPrivate(vid.path)).toBeNull();
    expect(await getPrivate(pic.path)).not.toBeNull();
    expect((await find(a, g, sent.id))!.files!.map((x) => x.gone)).toEqual([true, false]);
  });

  it("a reported photo is kept for the curator until the report is dealt with", async () => {
    const { a, b, c, g } = await crew();
    const [admin] = await rows("select id from users where role = 'admin'");
    const f = await upload(a, "image/jpeg");
    const m = await sendToGroup(a.id, g, { files: [f.id] });
    await expect(readChatFile(admin.id, f.id, false)).rejects.toThrow();
    await reportMessage(b.id, m.id, "not ok");
    await unsendMessage(a.id, m.id);
    await expect(readChatFile(c.id, f.id, false)).rejects.toThrow();
    await expect(readChatFile(a.id, f.id, false)).rejects.toThrow();
    const [r] = await adminMessageReports(admin.id);
    expect(r).toMatchObject({ body: "Sent a photo", files: [{ id: f.id, kind: "photo" }] });
    expect(await readChatFile(admin.id, f.id, false)).toMatchObject({ type: "image/jpeg" });
    await adminResolveMessageReport(admin.id, r.id, true);
    expect(await getPrivate(f.path)).toBeNull();
  });
});

describe("reactions, replies, polls, pins and edits", () => {
  beforeEach(async () => { await freshDB(); push.mockClear(); });

  it("one reaction each, no alerts, nothing marked unread", async () => {
    const { a, b, c, g } = await crew();
    const m = await sendToGroup(a.id, g, { text: "Climbing?" });
    await getGroup(b.id, g); await getGroup(c.id, g); await getGroup(a.id, g);
    push.mockClear();
    const since = new Date().toISOString();
    await tick();
    await react(b.id, m.id, "love");
    await react(b.id, m.id, "in");
    await react(c.id, m.id, "🔥");
    expect((await find(a, g, m.id))!.reactions).toEqual([{ kind: "in", people: ["Bo"], mine: false }, { kind: "🔥", people: ["Cy"], mine: false }]);
    expect(push).not.toHaveBeenCalled();
    expect(await unreadEverywhere(a.id)).toBe(0);
    expect((await getGroup(a.id, g, { after: since })).messages.map((x) => x.id)).toContain(m.id); // open chats pick it up
    await react(b.id, m.id, "in");
    expect((await find(a, g, m.id))!.reactions).toHaveLength(1);
    await expect(react(b.id, m.id, "<b>hi</b>")).rejects.toThrow();
    await expect(react((await make("Eve")).id, m.id, "love")).rejects.toThrow(/not found/);
  });

  it("knows an emoji from words", () => {
    for (const ok of ["love", "🔥", "❤️", "👍🏽", "👨‍👩‍👧", "🇨🇦", "1️⃣"]) expect(isReaction(ok), ok).toBe(true);
    for (const no of ["", "hi", "🔥🔥", "a🔥", "1", " ", null, 5]) expect(isReaction(no), String(no)).toBe(false);
  });

  it("blocked people never see each other's reactions, votes or quoted words", async () => {
    const { a, b, c, g } = await crew();
    const m = await sendToGroup(a.id, g, { text: "Where to?" });
    const p = await sendToGroup(a.id, g, { poll: { question: "Food?", options: ["Thai", "Pizza"] } });
    const fromB = await sendToGroup(b.id, g, { text: "my secret" });
    const reply = await sendToGroup(a.id, g, { text: "ha", replyTo: fromB.id });
    await react(b.id, m.id, "love");
    await votePoll(b.id, p.id, "o1", true);
    expect((await find(c, g, reply.id))!.replyTo).toMatchObject({ name: "Bo", preview: "my secret" });
    await setBlock(c.id, b.username, true);
    for (const [x, y] of [[c, "o1"]] as const) {
      expect((await find(x, g, m.id))!.reactions).toBeUndefined();
      expect((await find(x, g, p.id))!.poll!.options.find((o) => o.id === y)!.votes).toBe(0);
      expect((await find(x, g, reply.id))!.replyTo).toEqual({ id: fromB.id, hidden: true });
    }
    await react(c.id, m.id, "wow");
    expect((await find(b, g, m.id))!.reactions!.map((r) => r.kind)).toEqual(["love"]);
    await expect(react(c.id, fromB.id, "love")).rejects.toThrow(/not found/);
  });

  it("a reply never shows a newcomer what was said before", async () => {
    const { a, b, g } = await crew();
    const early = await sendToGroup(b.id, g, { text: "the surprise is a boat" });
    const d = await make("Dee");
    await befriend(a, d);
    await tick();
    await addToGroup(a.id, g, [d.username]);
    await tick();
    const r = await sendToGroup(a.id, g, { text: "yes!", replyTo: early.id });
    expect((await find(d, g, r.id))!.replyTo).toEqual({ id: early.id, hidden: true });
    await expect(sendToGroup(d.id, g, { text: "?", replyTo: early.id })).rejects.toThrow(/not found/);
    // Nor can a message be quoted into another chat.
    await expect(sendMessage(a.id, b.username, { text: "psst", replyTo: early.id })).rejects.toThrow(/not found/);
    await unsendMessage(b.id, early.id);
    expect((await find(a, g, r.id))!.replyTo).toMatchObject({ preview: "Message removed" });
  });

  it("polls: many or one answer, new choices, days in order, ending", async () => {
    const { a, b, c, g } = await crew();
    const [d1, d2, d3] = [2, 4, 3].map((n) => addDays(cityToday(), n));
    const p = await sendToGroup(a.id, g, { poll: { kind: "day", options: [{ date: d2 }, { date: d1 }] } });
    expect(p.poll).toMatchObject({ question: "Which day works?", multi: true, people: 0 });
    expect(p.poll!.options.map((o) => o.date)).toEqual([d1, d2]);
    expect((await listGroups(b.id))[0].preview).toBe("Ann: Poll: Which day works?");
    await votePoll(b.id, p.id, p.poll!.options[0].id, true);
    await votePoll(b.id, p.id, p.poll!.options[1].id, true);
    await addPollOption(c.id, p.id, { date: d3 }, findCard(c.id));
    const now = (await find(a, g, p.id))!.poll!;
    expect(now.options.map((o) => [o.date, o.votes])).toEqual([[d1, 1], [d3, 1], [d2, 1]]);
    expect(now.people).toBe(2);
    expect(now.options[1].voters.map((v) => v.name)).toEqual(["Cy"]);
    await expect(addPollOption(c.id, p.id, { date: "2020-01-01" }, findCard(c.id))).rejects.toThrow(/hasn't passed/);
    await expect(endPoll(b.id, p.id)).rejects.toThrow(/Only the person/);
    await endPoll(a.id, p.id);
    await expect(votePoll(b.id, p.id, "o1", true)).rejects.toThrow(/ended/);

    const one = await sendMessage(a.id, b.username, { poll: { question: "Tea?", multi: false, options: ["Yes", "No", "yes"] } });
    expect(one.poll!.options).toHaveLength(2);
    await votePoll(b.id, one.id, "o1", true);
    await votePoll(b.id, one.id, "o2", true);
    expect((await getThread(a.id, b.username)).messages.at(-1)!.poll!.options.map((o) => o.votes)).toEqual([0, 1]);
    await expect(sendToGroup(a.id, g, { poll: { question: "x", options: ["only"] } })).rejects.toThrow(/at least two/);
  });

  it("a place poll uses real listings and turns into a plan people answer in the chat", async () => {
    const { a, b, c, g } = await crew();
    const [x, y] = await rows("select id, title from activities where status = 'published' order by id limit 2");
    const p = await sendToGroup(a.id, g, { poll: { kind: "place", options: [{ ref: { kind: "activity", id: x.id } }, { ref: { kind: "activity", id: y.id } }] } });
    expect(p.poll!.options[0]).toMatchObject({ text: x.title.slice(0, 100), ref: { url: `/activity/${x.id}` } });
    await expect(sendToGroup(a.id, g, { poll: { kind: "place", options: [{ ref: { kind: "activity", id: "nope" } }, "Home"] } })).rejects.toThrow(/isn't available/);
    const plan = await createPlan(b.id, { activityId: x.id, planDate: addDays(cityToday(), 1), invite: [a.username] });
    await expect(pollPlanned(c.id, p.id, plan.id)).rejects.toThrow(/Plan not found/);
    await pollPlanned(b.id, p.id, plan.id);
    await sendToGroup(b.id, g, { share: { kind: "plan", id: plan.id } });
    let t = await getGroup(c.id, g);
    expect(t.messages.find((m) => m.id === p.id)!.poll!.planId).toBe(plan.id);
    expect(t.plans[plan.id]).toMatchObject({ in: 1, maybe: 0, isOwner: false, myStatus: undefined });
    await respondToPlan(c.id, plan.id, "maybe", new URL(t.messages.at(-1)!.share!.url, "http://x").searchParams.get("code")!);
    t = await getGroup(c.id, g);
    expect(t.plans[plan.id]).toMatchObject({ in: 1, maybe: 1, myStatus: "maybe" });
  });

  it("pins up to three, edits for 15 minutes, and unsending clears everything", async () => {
    const { a, b, g } = await crew();
    const ms = [];
    for (const t of ["one", "two", "three", "four"]) { ms.push(await sendToGroup(a.id, g, { text: t })); await tick(); }
    for (const m of ms.slice(0, 3)) { await pinMessage(b.id, m.id, true); await tick(); }
    await expect(pinMessage(b.id, ms[3].id, true)).rejects.toThrow(/3 pinned/);
    expect((await getGroup(b.id, g)).pinned.map((p) => p.preview)).toEqual(["three", "two", "one"]);
    await react(b.id, ms[0].id, "love");
    await unsendMessage(a.id, ms[0].id);
    expect((await getGroup(b.id, g)).pinned).toHaveLength(2);
    expect((await find(b, g, ms[0].id))!).toMatchObject({ deleted: true });
    expect((await find(b, g, ms[0].id))!.reactions).toBeUndefined();

    await editMessage(a.id, ms[1].id, "two!");
    expect(await find(b, g, ms[1].id)).toMatchObject({ body: "two!", edited: true });
    await expect(editMessage(b.id, ms[1].id, "mine now")).rejects.toThrow(/not found/);
    await expect(editMessage(a.id, ms[1].id, " ")).rejects.toThrow(/Write something/);
    await rows("update group_chat_members set visible_from = now() - interval '1 hour'");
    await rows("update messages set created_at = now() - interval '16 minutes' where id = $1", [ms[2].id]);
    await expect(editMessage(a.id, ms[2].id, "late")).rejects.toThrow(/15 minutes/);
  });

  it("the word check covers polls and edits in groups; stickers come from our own list", async () => {
    const { a, g } = await crew();
    const bad = "I will kill you";
    const m = await sendToGroup(a.id, g, { text: "hi" });
    await expect(sendToGroup(a.id, g, { text: bad })).rejects.toThrow();
    await expect(editMessage(a.id, m.id, bad)).rejects.toThrow();
    await expect(sendToGroup(a.id, g, { poll: { question: bad, options: ["a", "b"] } })).rejects.toThrow();
    expect((await sendToGroup(a.id, g, { sticker: "im-in" })).sticker).toBe("im-in");
    await expect(sendToGroup(a.id, g, { sticker: "nope" })).rejects.toThrow();
    const f = await upload(a, "image/jpeg");
    await sendToGroup(a.id, g, { files: [f.id] });
    await react(a.id, m.id, "haha");
    expect(await exportMessages(a.id)).toMatchObject({ chatFiles: [{ url: `/api/messages/files/${f.id}` }], chatReactions: [{ reaction: "Haha" }] });
  });

  it("before the database update, text and cards work and the rest says it's off", async () => {
    const { a, b, g } = await crew();
    await rows("drop table poll_votes"); await rows("drop table message_reactions"); await rows("drop table chat_files");
    await rows("alter table messages drop column reply_to, drop column extra, drop column edited_at, drop column pinned_at, drop column changed_at");
    // A fresh connection, as a new server would have.
    const m = await sendToGroup(a.id, g, { text: "still here" });
    await sendMessage(a.id, b.username, { text: "me too" });
    expect((await getGroup(b.id, g, { after: "2020-01-01" })).extras).toBe(false);
    expect((await getThread(b.id, a.username, { after: "2020-01-01" })).messages).toHaveLength(1);
    expect((await listGroups(b.id))[0].preview).toBe("Ann: still here");
    expect((await inbox(b.id)).chats[0].preview).toBe("me too");
    await expect(react(b.id, m.id, "love")).rejects.toThrow(/switched on/);
    await expect(startFiles(a.id, [{ type: "image/jpeg", size: 5 }])).rejects.toThrow(/switched on/);
    await expect(sendToGroup(a.id, g, { poll: { question: "a", options: ["b", "c"] } })).rejects.toThrow(/switched on/);
    await unsendMessage(a.id, m.id);
    expect((await getGroup(b.id, g)).messages.at(-1)!.deleted).toBe(true);
    await deleteMyAccount(b.id);
  });
});

describe("banners while the app is open", () => {
  beforeEach(freshDB);

  it("say what arrived when a message has no words", async () => {
    const { a, b, g } = await crew();
    const since = new Date(Date.now() - 1000).toISOString();
    const banner = async () => (await getLive(b.id, since)).fresh.filter((f) => f.kind === "message").map((f) => f.body);
    const voice = await upload(a, "audio/mp4", { seconds: 3, peaks: [1, 5, 9] });
    await sendToGroup(a.id, g, { files: [voice.id] });
    expect(await banner()).toEqual(["Ann: Sent a voice message"]);
    const pic = await upload(a, "image/jpeg", { small: true });
    await sendMessage(a.id, b.username, { files: [pic.id] });
    expect(await banner()).toContain("Sent a photo");
    await sendToGroup(a.id, g, { poll: { question: "Which day works?", options: [{ text: "Friday" }, { text: "Saturday" }] } });
    expect(await banner()).toContain("Ann: Poll: Which day works?");
  });
});
