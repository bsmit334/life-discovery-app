import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { deleteMyAccount, exportMyData, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { createPlan } from "@/lib/friends";
import {
  acceptRequest, adminMessageReports, adminResolveMessageReport, deleteConversation, getThread, inbox, reportMessage, REQUEST_LIMIT,
  saveMessageSettings, sendMessage, setBlock, shareToPeople, unreadMessages, unsendMessage,
} from "@/lib/messages";

async function people() {
  const a = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
  const b = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
  const c = await signup({ email: "cy@test.dev", name: "Cy", password: "test-pass-1" });
  return { a, b, c };
}
const befriend = async (x: { id: string; username: string }, y: { id: string; username: string }) => {
  await setFollow(x.id, y.username, true);
  await setFollow(y.id, x.username, true);
};
const adminId = async () => (await (await db()).query("select id from users where role = 'admin' limit 1"))[0].id;

describe("direct messages", () => {
  beforeEach(freshDB);

  it("friends chat directly, see unread counts and Seen", async () => {
    const { a, b } = await people();
    await befriend(a, b);
    await sendMessage(a.id, b.username, { text: "  Climbing Saturday?  " });
    expect(await unreadMessages(b.id)).toBe(1);
    const box = await inbox(b.id);
    expect(box.requests).toHaveLength(0);
    expect(box.chats[0]).toMatchObject({ preview: "Climbing Saturday?", unread: true, isRequest: false });
    expect(box.chats[0].other.username).toBe(a.username);

    const t = await getThread(b.id, a.username);
    expect(t.messages.map((m) => [m.body, m.mine])).toEqual([["Climbing Saturday?", false]]);
    expect(await unreadMessages(b.id)).toBe(0);
    // a sees that b read it.
    const mine = await getThread(a.id, b.username);
    expect(mine.seenAt).toBeTruthy();
    expect(new Date(mine.seenAt!) >= new Date(mine.messages[0].createdAt)).toBe(true);

    // Asking for what's new looks back ten seconds (the page drops repeats), and no further.
    await (await db()).query("update messages set created_at = created_at - interval '1 minute' where id = $1", [mine.messages[0].id]);
    await sendMessage(b.id, a.username, { text: "Yes!" });
    const after = await getThread(a.id, b.username, { after: mine.messages[0].createdAt });
    expect(after.messages.map((m) => m.body)).toEqual(["Yes!"]);
  });

  it("people who don't follow you land in requests, limited until accepted, with no Seen", async () => {
    const { a, b } = await people();
    for (let i = 0; i < REQUEST_LIMIT; i++) await sendMessage(a.id, b.username, { text: `hi ${i}` });
    await expect(sendMessage(a.id, b.username, { text: "one more" })).rejects.toThrow(/until @.* accepts/);
    const box = await inbox(b.id);
    expect(box.chats).toHaveLength(0);
    expect(box.requests).toHaveLength(1);
    expect((await inbox(a.id)).chats[0].awaitingReply).toBe(true);

    const t = await getThread(b.id, a.username);
    expect(t.isRequest).toBe(true);
    expect((await getThread(a.id, b.username)).seenAt).toBeUndefined();
    expect((await getThread(a.id, b.username)).canSend).toBe(false);

    await acceptRequest(b.id, a.username);
    expect((await inbox(b.id)).chats).toHaveLength(1);
    await sendMessage(a.id, b.username, { text: "thanks" });
    expect((await getThread(a.id, b.username)).seenAt).toBeTruthy();
  });

  it("replying to a request accepts it; deleting a request removes it; requests can be switched off", async () => {
    const { a, b, c } = await people();
    await sendMessage(a.id, b.username, { text: "hey" });
    await sendMessage(b.id, a.username, { text: "hey back" });
    expect((await inbox(b.id)).chats).toHaveLength(1);

    await sendMessage(c.id, b.username, { text: "buy my stuff" });
    await deleteConversation(b.id, c.username);
    expect((await inbox(b.id)).requests).toHaveLength(0);
    expect((await inbox(c.id)).chats).toHaveLength(0);

    await saveMessageSettings(b.id, false);
    await expect(sendMessage(c.id, b.username, { text: "again" })).rejects.toThrow(/only gets messages from people they follow/);
    await setFollow(b.id, c.username, true); // b follows c, so c can message b
    await sendMessage(c.id, b.username, { text: "ok now" });
    expect((await inbox(b.id)).chats.map((x) => x.other.username)).toContain(c.username);
  });

  it("blocking stops messages both ways and removes follows", async () => {
    const { a, b } = await people();
    await befriend(a, b);
    await sendMessage(a.id, b.username, { text: "hi" });
    await setBlock(b.id, a.username, true);
    await expect(sendMessage(a.id, b.username, { text: "hello?" })).rejects.toThrow(/can't message/);
    await expect(sendMessage(b.id, a.username, { text: "x" })).rejects.toThrow(/blocked/);
    await expect(setFollow(a.id, b.username, true)).rejects.toThrow();
    const n = await (await db()).query("select count(*)::int as n from follows where (follower_id = $1 and followee_id = $2) or (follower_id = $2 and followee_id = $1)", [a.id, b.id]);
    expect(n[0].n).toBe(0);
    expect((await inbox(b.id)).chats).toHaveLength(0);
    expect((await getThread(a.id, b.username)).messages).toHaveLength(0);

    await setBlock(b.id, a.username, false);
    await sendMessage(b.id, a.username, { text: "ok" });
  });

  it("deleting a chat clears it only for you; unsend removes the text for both", async () => {
    const { a, b } = await people();
    await befriend(a, b);
    const m = await sendMessage(a.id, b.username, { text: "oops" });
    await unsendMessage(a.id, m.id);
    expect((await getThread(b.id, a.username)).messages[0]).toMatchObject({ deleted: true, body: "" });
    await expect(unsendMessage(b.id, m.id)).rejects.toThrow(/not found/);

    await sendMessage(a.id, b.username, { text: "second" });
    await deleteConversation(b.id, a.username);
    expect((await getThread(b.id, a.username)).messages).toHaveLength(0);
    expect((await getThread(a.id, b.username)).messages).toHaveLength(2);
    await new Promise((r) => setTimeout(r, 5));
    await sendMessage(a.id, b.username, { text: "third" });
    expect((await getThread(b.id, a.username)).messages.map((x) => x.body)).toEqual(["third"]);
  });

  it("shares ideas, posts and plans as cards; plans only by members", async () => {
    const { a, b, c } = await people();
    await befriend(a, b);
    const [act] = await (await db()).query("select id, title from activities where status = 'published' order by id limit 1");
    const r = await shareToPeople(a.id, [b.username], { kind: "activity", id: act.id }, "this?");
    expect(r.sent).toEqual([b.username]);
    const msg = (await getThread(b.id, a.username)).messages[0];
    expect(msg.body).toBe("this?");
    expect(msg.share).toMatchObject({ kind: "activity", title: act.title, url: `/activity/${act.id}` });

    const plan = await createPlan(a.id, { title: "Board games night", planDate: "2030-02-01" });
    await sendMessage(a.id, b.username, { share: { kind: "plan", id: plan.id } });
    const card = (await getThread(b.id, a.username)).messages.at(-1)!.share!;
    expect(card.url).toBe(`/plan/${plan.id}?code=${plan.inviteCode}`);
    await expect(sendMessage(c.id, a.username, { share: { kind: "plan", id: plan.id } })).rejects.toThrow(/Plan not found/);
    await expect(sendMessage(a.id, b.username, { text: "  " })).rejects.toThrow(/Write a message/);
  });

  it("reports show curators only the reported message, and removal hides it", async () => {
    const { a, b } = await people();
    await befriend(a, b);
    await sendMessage(a.id, b.username, { text: "normal message" });
    const bad = await sendMessage(a.id, b.username, { text: "nasty message" });
    await expect(reportMessage(a.id, bad.id, "self")).rejects.toThrow(/not found/);
    await reportMessage(b.id, bad.id, "harassment");
    const admin = await adminId();
    const reps = await adminMessageReports(admin);
    expect(reps).toHaveLength(1);
    expect(reps[0]).toMatchObject({ body: "nasty message", reason: "harassment", sender: a.username, reporter: b.username });
    expect(JSON.stringify(reps)).not.toContain("normal message");
    await expect(adminMessageReports(a.id)).rejects.toThrow(/Admins only/);
    await adminResolveMessageReport(admin, reps[0].id, true);
    expect((await getThread(b.id, a.username)).messages.find((m) => m.id === bad.id)?.deleted).toBe(true);
    expect(await adminMessageReports(admin)).toHaveLength(0);
  });

  it("export includes messages you sent; deleting your account deletes your messages", async () => {
    const { a, b } = await people();
    await befriend(a, b);
    await sendMessage(a.id, b.username, { text: "from ann" });
    const data = (await exportMyData(a.id)) as Record<string, any>;
    expect(data.messagesSent.map((m: { body: string }) => m.body)).toEqual(["from ann"]);
    await deleteMyAccount(a.id);
    const [{ n }] = await (await db()).query("select count(*)::int as n from messages");
    expect(n).toBe(0);
    expect((await inbox(b.id)).chats).toHaveLength(0);
  });
});
