import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { signup } from "@/lib/services";
import { followsAmong, setFollow } from "@/lib/social";
import { getThread, sendMessage } from "@/lib/messages";
import { createGroup, muteGroup, sendToGroup } from "@/lib/groupChats";
import { markRead, notify } from "@/lib/notifications";
import { getLive } from "@/lib/live";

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

  it("leaves out old news, reactions and muted groups", async () => {
    const [me, sam, bo] = [await join("Mia"), await join("Sam"), await join("Bo")];
    for (const x of [sam, bo]) { await setFollow(me.id, x.username, true); await setFollow(x.id, me.username, true); }
    await markRead(me.id);
    await notify(me.id, { kind: "reaction", title: "Sam: Love this", url: "/p/1" });
    expect(await getLive(me.id, BEFORE())).toMatchObject({ alerts: 1, fresh: [] });
    const { chatId } = await createGroup(me.id, { usernames: [sam.username, bo.username], title: "Skaters" });
    await sendToGroup(sam.id, chatId, { text: "who's in" });
    expect((await getLive(me.id, BEFORE())).fresh).toMatchObject([{ title: "New message in Skaters", url: `/messages/g/${chatId}` }]);
    expect((await getLive(me.id, new Date(Date.now() + 60_000).toISOString())).fresh).toEqual([]);
    await muteGroup(me.id, chatId, true);
    expect(await getLive(me.id, BEFORE())).toMatchObject({ messages: 0, fresh: [] });
  });
});
