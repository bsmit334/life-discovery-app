import { beforeEach, describe, expect, it, vi } from "vitest";
const push = vi.hoisted(() => vi.fn(async (..._a: unknown[]) => 1));
vi.mock("@/lib/push", async (orig) => ({ ...(await orig<typeof import("@/lib/push")>()), sendPush: push }));
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { setBlock } from "@/lib/blocks";
import { createPlan, deletePlan, inviteToPlan, respondToPlan } from "@/lib/friends";
import {
  addToGroup, answerGroup, createGroup, exportGroups, getGroup, leaveGroup, listGroups, muteGroup, openPlanChat, removeFromGroup, renameGroup, sendToGroup, shareToGroups, unreadEverywhere,
} from "@/lib/groupChats";
import { adminMessageReports, adminResolveMessageReport, getThread, inbox, reportMessage, saveMessageSettings, sendMessage, unsendMessage } from "@/lib/messages";
import { deleteMyAccount, signup } from "@/lib/services";
import { setFollow } from "@/lib/social";

type P = { id: string; username: string };
const make = (name: string) => signup({ email: `${name.toLowerCase()}@test.dev`, name, password: "test-pass-1" }) as Promise<P>;
const befriend = async (x: P, y: P) => { await setFollow(x.id, y.username, true); await setFollow(y.id, x.username, true); };
/** Ann is friends with Bo and Cy. Dee knows nobody. */
async function people() {
  const [a, b, c, d] = [await make("Ann"), await make("Bo"), await make("Cy"), await make("Dee")];
  await befriend(a, b);
  await befriend(a, c);
  return { a, b, c, d };
}
const texts = async (u: P, id: string) => (await getGroup(u.id, id)).messages.filter((m) => !m.event).map((m) => m.body);
const events = async (u: P, id: string) => (await getGroup(u.id, id)).messages.flatMap((m) => m.event ?? []);
const names = async (u: P, id: string) => (await getGroup(u.id, id)).members.filter((m) => !m.pending).map((m) => m.name).sort();
const tick = () => new Promise((r) => setTimeout(r, 5));

describe("group chats", () => {
  beforeEach(async () => { await freshDB(); push.mockClear(); });

  it("friends go straight in, everyone sees messages, unread and seen work", async () => {
    const { a, b, c } = await people();
    const { chatId, failed } = await createGroup(a.id, { usernames: [b.username, c.username], title: "Saturday crew" });
    expect(failed).toEqual([]);
    expect(await unreadEverywhere(b.id)).toBe(1); // new to them
    expect(await unreadEverywhere(a.id)).toBe(0);
    expect(await events(b, chatId)).toEqual(["Ann started the chat with you and Cy"]);
    expect(await unreadEverywhere(b.id)).toBe(0);
    await tick();
    await sendToGroup(a.id, chatId, { text: "Climbing?" });
    expect((await listGroups(b.id))[0]).toMatchObject({ name: "Saturday crew", preview: "Ann: Climbing?", unread: true, count: 3 });
    await tick();
    expect(await texts(b, chatId)).toEqual(["Climbing?"]);
    expect((await getGroup(a.id, chatId)).seenBy).toEqual(["Bo"]);
    expect((await inbox(b.id)).chats).toHaveLength(0); // groups don't leak into one-to-one chats
  });

  it("strangers are asked first, see no messages until they join, and a no is final", async () => {
    const { a, b, d } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, d.username] });
    await tick();
    await sendToGroup(a.id, chatId, { text: "secret" });
    const asked = await getGroup(d.id, chatId);
    expect(asked).toMatchObject({ isRequest: true, messages: [], addedBy: { name: "Ann" } });
    expect((await listGroups(d.id))[0]).toMatchObject({ isRequest: true, preview: "Asked you to join" });
    await expect(sendToGroup(d.id, chatId, { text: "hi" })).rejects.toThrow(/Join the group/);
    await answerGroup(d.id, chatId, false);
    await expect(getGroup(d.id, chatId)).rejects.toThrow(/not found/);
    await expect(addToGroup(a.id, chatId, [d.username])).rejects.toThrow(/can't be added/);

    const e = await make("Eve");
    await addToGroup(a.id, chatId, [e.username]);
    await answerGroup(e.id, chatId, true);
    expect(await names(e, chatId)).toEqual(["Ann", "Bo", "Eve"]);

    const f = await make("Fay");
    await saveMessageSettings(f.id, false);
    await expect(addToGroup(a.id, chatId, [f.username])).rejects.toThrow(/can't be added/);
  });

  it("outsiders can't read, send, rename, add, report or find a group", async () => {
    const { a, b, c, d } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username] });
    const m = await sendToGroup(a.id, chatId, { text: "private" });
    for (const p of [getGroup(d.id, chatId), sendToGroup(d.id, chatId, { text: "x" }), renameGroup(d.id, chatId, "x"), addToGroup(d.id, chatId, [d.username]), muteGroup(d.id, chatId, true), leaveGroup(d.id, chatId), reportMessage(d.id, m.id, "x"), unsendMessage(b.id, m.id)]) {
      await expect(p).rejects.toThrow(/not found/);
    }
  });

  it("people added later only see messages from then on", async () => {
    const { a, b, c } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username] });
    await sendToGroup(a.id, chatId, { text: "before" });
    await tick();
    await addToGroup(a.id, chatId, [c.username]);
    await tick();
    await sendToGroup(b.id, chatId, { text: "after" });
    expect(await texts(c, chatId)).toEqual(["after"]);
    expect(await texts(b, chatId)).toEqual(["before", "after"]);
  });

  it("two people who blocked each other don't see each other, and only the blocker is told", async () => {
    const { a, b, c } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username] });
    await setBlock(b.id, c.username, true);
    // Ann looked a minute ago, so she isn't sitting in the chat (that would skip the alert).
    await (await db()).query("update group_chat_members set read_at = now() - interval '1 minute' where user_id = $1", [a.id]);
    push.mockClear();
    await tick();
    await sendToGroup(c.id, chatId, { text: "from cy" });
    expect(push.mock.calls.map((x) => x[0])).toEqual([a.id]);
    await sendToGroup(b.id, chatId, { text: "from bo" });
    expect(await texts(b, chatId)).toEqual(["from bo"]);
    expect(await texts(c, chatId)).toEqual(["from cy"]);
    expect(await texts(a, chatId)).toEqual(["from cy", "from bo"]);
    expect((await getGroup(b.id, chatId)).members.find((m) => m.id === c.id)?.blocked).toBe(true);
    expect((await getGroup(c.id, chatId)).members.some((m) => m.id === b.id)).toBe(false);
    expect((await events(c, chatId))[0]).toBe("Ann started the chat with you");
    expect((await listGroups(c.id))[0].preview).toBe("You: from cy");
    expect(JSON.stringify([await getGroup(c.id, chatId), await listGroups(c.id)])).not.toMatch(/\bBo\b/);
  });

  it("adding someone who has blocked a member asks them first; people who blocked you can't be added", async () => {
    const { a, b, c } = await people();
    await setBlock(b.id, c.username, true);
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username] });
    expect((await getGroup(b.id, chatId)).isRequest).toBe(false);
    const asked = await getGroup(c.id, chatId);
    expect(asked.isRequest).toBe(true);
    expect(asked.members.map((m) => m.name)).not.toContain("Bo");
    const e = await make("Eve");
    await setBlock(e.id, a.username, true);
    await expect(addToGroup(a.id, chatId, [e.username])).rejects.toThrow(/can't be added/);
  });

  it("only whoever runs it removes people; leaving hands it on; the last one out deletes it", async () => {
    const { a, b, c } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username] });
    await expect(removeFromGroup(b.id, chatId, c.username)).rejects.toThrow(/runs the group/);
    await removeFromGroup(a.id, chatId, c.username);
    await expect(getGroup(c.id, chatId)).rejects.toThrow(/not found/);
    expect(await events(b, chatId)).toContain("Ann removed Cy");
    await addToGroup(a.id, chatId, [c.username]);
    await leaveGroup(a.id, chatId);
    expect((await getGroup(b.id, chatId)).isOwner).toBe(true);
    // Someone who left has to agree to come back.
    await addToGroup(b.id, chatId, [a.username]);
    expect((await getGroup(a.id, chatId)).isRequest).toBe(true);
    await leaveGroup(b.id, chatId);
    await leaveGroup(c.id, chatId);
    expect(await (await db()).query("select 1 from group_chats")).toHaveLength(0);
  });

  it("the worst abuse is refused and never stored; group names are held to a higher bar", async () => {
    const { a, b, c } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username] });
    await expect(sendToGroup(a.id, chatId, { text: "I will rape you" })).rejects.toMatchObject({ status: 400 });
    expect(await (await db()).query("select 1 from moderation_strikes")).toHaveLength(0);
    expect(await texts(a, chatId)).toEqual([]);
    await expect(renameGroup(a.id, chatId, "ugly bitch club")).rejects.toThrow(/different group name/);
    await renameGroup(b.id, chatId, "  Trivia   team ");
    expect((await getGroup(a.id, chatId)).name).toBe("Trivia team");
  });

  it("reports show curators one message; a reported chat outlives its last member; unsend works", async () => {
    const { a, b, c } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username] });
    await sendToGroup(a.id, chatId, { text: "fine" });
    const bad = await sendToGroup(a.id, chatId, { text: "nasty" });
    await reportMessage(b.id, bad.id, "mean");
    for (const p of [a, b, c]) await leaveGroup(p.id, chatId);
    const [{ id: admin }] = await (await db()).query("select id from users where role = 'admin' limit 1");
    const reps = await adminMessageReports(admin);
    expect(reps).toMatchObject([{ body: "nasty", inGroup: true, sender: a.username, reporter: b.username }]);
    expect(JSON.stringify(reps)).not.toContain("fine");
    await adminResolveMessageReport(admin, reps[0].id, true);

    const two = await createGroup(a.id, { usernames: [b.username, c.username] });
    const m = await sendToGroup(a.id, two.chatId, { text: "oops" });
    await unsendMessage(a.id, m.id);
    expect((await getGroup(b.id, two.chatId)).messages.at(-1)).toMatchObject({ deleted: true, body: "" });
  });

  it("alerts say who and where, never what; muted people and repeat messages stay quiet", async () => {
    const { a, b, c } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username], title: "Crew" });
    await muteGroup(c.id, chatId, true);
    push.mockClear();
    await tick();
    await sendToGroup(a.id, chatId, { text: "the secret plan" });
    await tick();
    await sendToGroup(a.id, chatId, { text: "and another" });
    expect(push.mock.calls).toHaveLength(2);
    expect(push.mock.calls[0]).toMatchObject([b.id, "messages", { title: "Ann sent a message in Crew", silent: false, url: `/messages/g/${chatId}` }]);
    expect(push.mock.calls[1]).toMatchObject([b.id, "messages", { title: "2 new messages in Crew", silent: true, url: `/messages/g/${chatId}` }]); // the same alert, brought up to date
    expect(JSON.stringify(push.mock.calls)).not.toContain("secret");
    expect(await unreadEverywhere(c.id)).toBe(0);
  });

  it("ideas can be sent to a group", async () => {
    const { a, b, c } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username] });
    const [act] = await (await db()).query("select id, title from activities where status = 'published' order by id limit 1");
    expect(await shareToGroups(a.id, [chatId, "grp_nope"], { kind: "activity", id: act.id }, "this?")).toEqual({ sent: 1, failed: ["Chat not found."] });
    expect((await getGroup(b.id, chatId)).messages.at(-1)).toMatchObject({ body: "this?", share: { title: act.title } });
  });

  it("a plan's chat follows the plan", async () => {
    const { a, b, c, d } = await people();
    const plan = await createPlan(a.id, { title: "Board games night", invite: [b.username] });
    await expect(openPlanChat(d.id, plan.id)).rejects.toThrow(/Plan not found/);
    const { chatId, url } = await openPlanChat(b.id, plan.id); // still only invited
    expect(url).toBe(`/messages/g/${chatId}`);
    expect((await openPlanChat(a.id, plan.id)).chatId).toBe(chatId);
    expect(await events(a, chatId)).toEqual(["Bo started the chat"]);
    expect(await getGroup(a.id, chatId)).toMatchObject({ name: "Board games night", plan: { id: plan.id, title: "Board games night" }, isOwner: true });

    await inviteToPlan(a.id, plan.id, [c.username]);
    expect((await listGroups(c.id)).map((g) => g.id)).toEqual([chatId]);
    await respondToPlan(b.id, plan.id, "out");
    await expect(sendToGroup(b.id, chatId, { text: "x" })).rejects.toThrow(/not found/);
    expect(await names(a, chatId)).toEqual(["Ann", "Cy"]);
    await respondToPlan(b.id, plan.id, "maybe");
    expect(await names(a, chatId)).toEqual(["Ann", "Bo", "Cy"]);
    await expect(addToGroup(a.id, chatId, [d.username])).rejects.toThrow(/follows the plan/);

    // Leaving sticks until they open it from the plan again.
    await leaveGroup(c.id, chatId);
    expect(await names(a, chatId)).toEqual(["Ann", "Bo"]);
    await openPlanChat(c.id, plan.id);
    expect(await names(a, chatId)).toEqual(["Ann", "Bo", "Cy"]);

    await deletePlan(a.id, plan.id);
    expect((await getGroup(b.id, chatId)).plan).toBeUndefined();
    await sendToGroup(b.id, chatId, { text: "still here" });
  });

  it("deleting an account takes its messages, passes the group on, and exports work", async () => {
    const { a, b, c } = await people();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username] });
    await sendToGroup(a.id, chatId, { text: "from ann" });
    expect((await exportGroups(a.id)).groupMessagesSent).toMatchObject([{ body: "from ann" }]);
    await deleteMyAccount(a.id);
    expect(await texts(b, chatId)).toEqual([]);
    // Both joined at the same moment, so either one may take over, but exactly one does.
    const owners = (await Promise.all([b, c].map((u) => getGroup(u.id, chatId)))).filter((g) => g.isOwner);
    expect(owners).toHaveLength(1);
  });

  it("one-to-one messages keep working before supabase/032 is run", async () => {
    const { a, b } = await people();
    const d = await db();
    await d.query("alter table messages drop column group_id");
    await d.query("alter table messages drop column event");
    await d.query("drop table group_chat_members");
    await d.query("drop table group_chats");
    const m = await sendMessage(a.id, b.username, { text: "hello" });
    expect(await listGroups(b.id)).toEqual([]);
    expect(await unreadEverywhere(b.id)).toBe(1);
    await reportMessage(b.id, m.id, "x");
    await unsendMessage(a.id, m.id);
    expect((await getThread(b.id, a.username)).messages).toHaveLength(1);
    await expect(createGroup(a.id, { usernames: [b.username] })).rejects.toMatchObject({ status: 503 });
    await deleteMyAccount(a.id);
  });
});
