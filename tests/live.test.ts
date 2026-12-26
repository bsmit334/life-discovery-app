import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { signup } from "@/lib/services";
import { followsAmong, setFollow } from "@/lib/social";
import { setBlock } from "@/lib/blocks";
import { getThread, sendMessage, unsendMessage } from "@/lib/messages";
import { createGroup, muteGroup, sendToGroup } from "@/lib/groupChats";
import { markRead, notify, type NotifyKind } from "@/lib/notifications";
import { getLive, type LiveItem } from "@/lib/live";
import { unreadTotal } from "@/lib/unread";
import { fold } from "@/components/live";

type P = { id: string; username: string };
const join = async (name: string) => (await signup({ email: `${name.toLowerCase()}@test.dev`, name, password: "test-pass-1" })) as unknown as P;
const BEFORE = () => new Date(Date.now() - 60_000).toISOString();

describe("what's new while the app is open", () => {
  beforeEach(freshDB);

  it("shows friend requests and messages, but not a stranger's words", async () => {
    const [me, sam] = [await join("Mia"), await join("Sam")];
    await setFollow(sam.id, me.username, true);
    await sendMessage(sam.id, me.username, { text: "something rude" });
    expect((await getLive(me.id)).fresh).toEqual([]); // just opened: the numbers are enough
    let live = await getLive(me.id, BEFORE());
    expect(live).toMatchObject({ messages: 1, alerts: 1 });
    expect(live.fresh.map((f) => [f.title, f.url])).toEqual([["Sam sent you a friend request", `/u/${sam.username}`], ["Sam wants to send you a message", `/messages/${sam.username}`]]);
    expect(JSON.stringify(live)).not.toContain("rude");
    expect(await followsAmong(me.id, [sam.username])).toEqual([]);

    await setFollow(me.id, sam.username, true);
    expect(await followsAmong(me.id, [sam.username])).toEqual([sam.username]);
    await sendMessage(me.id, sam.username, { text: "hi" });
    await sendMessage(sam.id, me.username, { text: "skating Friday?" });
    live = await getLive(me.id, BEFORE());
    expect(live.fresh.at(-1)).toMatchObject({ title: "Sam sent you a message", body: "skating Friday?" });

    await getThread(me.id, sam.username);
    await markRead(me.id);
    expect(await getLive(me.id, BEFORE())).toMatchObject({ messages: 0, alerts: 0, fresh: [] });
  });

  it("leaves out old news and muted groups", async () => {
    const [me, sam, bo] = [await join("Mia"), await join("Sam"), await join("Bo")];
    for (const x of [sam, bo]) { await setFollow(me.id, x.username, true); await setFollow(x.id, me.username, true); }
    await markRead(me.id);
    const { chatId } = await createGroup(me.id, { usernames: [sam.username, bo.username], title: "Skaters" });
    await sendToGroup(sam.id, chatId, { text: "who's in" });
    expect((await getLive(me.id, BEFORE())).fresh).toMatchObject([{ title: "New message in Skaters", url: `/messages/g/${chatId}` }]);
    expect((await getLive(me.id, new Date(Date.now() + 60_000).toISOString())).fresh).toEqual([]);
    await muteGroup(me.id, chatId, true);
    expect(await getLive(me.id, BEFORE())).toMatchObject({ messages: 0, fresh: [] });
  });

  it("counts every unread message for the app's icon, and clears as chats are read", async () => {
    const [me, sam, bo] = [await join("Mia"), await join("Sam"), await join("Bo")];
    for (const x of [sam, bo]) { await setFollow(me.id, x.username, true); await setFollow(x.id, me.username, true); }
    await sendMessage(sam.id, me.username, { text: "one" });
    const second = await sendMessage(sam.id, me.username, { text: "two" });
    const { chatId } = await createGroup(me.id, { usernames: [sam.username, bo.username], title: "Skaters" });
    await sendToGroup(sam.id, chatId, { text: "three" });
    await sendToGroup(bo.id, chatId, { text: "four" });
    let live = await getLive(me.id);
    expect(live).toMatchObject({ messages: 2, unread: 4 });
    expect(live.waiting).toContain(chatId);
    expect(await unreadTotal(sam.id)).toBe(1); // only Bo's: your own never count
    await unsendMessage(sam.id, second.id);
    expect(await unreadTotal(me.id)).toBe(3);
    await setBlock(me.id, bo.username, true);
    expect(await unreadTotal(me.id)).toBe(2);
    await muteGroup(me.id, chatId, true);
    expect(await unreadTotal(me.id)).toBe(1);
    await getThread(me.id, sam.username);
    live = await getLive(me.id);
    expect(live).toMatchObject({ messages: 0, unread: 0, waiting: [] });
  });

  it("covers every kind of notification", async () => {
    const me = await join("Mia");
    const kinds: NotifyKind[] = ["plan_invite", "plan_rsvp", "plan_change", "board_invite", "board_item", "friend_going", "plan_reminder", "weekly_picks", "claim", "schedule_change", "post_hidden", "comment_removed", "account_review", "reaction", "comment", "tag", "match", "story", "recap", "new_follower", "invite_joined"];
    for (const kind of kinds) expect(await notify(me.id, { kind, title: `New ${kind}`, body: `New ${kind}. words`, push: false })).toBe(true);
    const live = await getLive(me.id, BEFORE());
    expect(live.alerts).toBe(kinds.length);
    expect(live.fresh.map((f) => f.title).sort()).toEqual(kinds.map((k) => `New ${k}`).sort());
    expect(live.fresh.find((f) => f.title === "New comment")).toMatchObject({ body: "", url: "/notifications" });
    expect(live.fresh.find((f) => f.title === "New tag")).toMatchObject({ body: "words" });
  });

  it("folds a burst into one banner", () => {
    const item = (n: number, kind: "message" | "alert"): LiveItem => ({ id: `${kind}${n}`, icon: "bell", kind, title: `t${n}`, body: "", url: "/x", at: "" });
    expect(fold([item(1, "alert"), item(2, "message"), item(3, "alert")])).toHaveLength(3);
    expect(fold([1, 2, 3, 4].map((n) => item(n, "alert")))).toMatchObject([{ title: "4 new notifications", body: "Latest: t4", url: "/notifications" }]);
  });
});
