import { beforeEach, describe, expect, it, vi } from "vitest";
const push = vi.hoisted(() => vi.fn(async (..._a: unknown[]) => 1));
vi.mock("@/lib/push", async (orig) => ({ ...(await orig<typeof import("@/lib/push")>()), sendPush: push }));
import { freshDB } from "./helpers";
import { setBlock } from "@/lib/blocks";
import { createShareLink } from "@/lib/growth";
import { createPlan, getPlan } from "@/lib/friends";
import { addToGroup, answerGroup, createGroup, getGroup, openPlanChat } from "@/lib/groupChats";
import { getThread, saveMessageSettings, sendMessage } from "@/lib/messages";
import { listNotifications } from "@/lib/notifications";
import { planHome, saveHome } from "@/lib/planHome";
import { invitePeople, peopleToInvite } from "@/lib/planInvites";
import { signup } from "@/lib/services";
import { setFollow } from "@/lib/social";

type P = { id: string; username: string };
const make = (name: string) => signup({ email: `${name.toLowerCase()}@test.dev`, name, password: "test-pass-1" }) as Promise<P>;
const befriend = async (x: P, y: P) => { await setFollow(x.id, y.username, true); await setFollow(y.id, x.username, true); };
const on = async (planId: string, me: P) => (await getPlan(planId, me.id))!.members.map((m) => `${m.name} ${m.status}`).sort();

/** Ann is friends with Bo and Cy. Dee follows Ann, so she goes straight into Ann's groups without being a friend. */
async function setup() {
  const [a, b, c, d] = [await make("Ann"), await make("Bo"), await make("Cy"), await make("Dee")];
  await befriend(a, b);
  await befriend(a, c);
  await setFollow(d.id, a.username, true);
  return { a, b, c, d, plan: await createPlan(a.id, { title: "Drinks", planDate: "2030-01-05" }) };
}

describe("inviting people to a plan", () => {
  beforeEach(async () => { await freshDB(); push.mockClear(); });

  it("a group chat puts everyone in it on the plan and posts it there, with one alert each", async () => {
    const { a, b, d, plan } = await setup();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, d.username], title: "Saturday crew" });
    push.mockClear();
    const r = await invitePeople(a.id, plan.id, { groups: [chatId] });
    expect(r).toMatchObject({ invited: ["Bo", "Dee"], groups: ["Saturday crew"], messaged: [], failed: [] });
    expect(await on(plan.id, a)).toEqual(["Ann in", "Bo invited", "Dee invited"]);
    expect((await getGroup(b.id, chatId)).messages.at(-1)?.share).toMatchObject({ kind: "plan", id: plan.id });
    expect((await listNotifications(d.id)).items.filter((n) => n.kind === "plan_invite")).toHaveLength(1);
    for (const p of [b, d]) expect(push.mock.calls.filter((x) => x[0] === p.id).length).toBeLessThanOrEqual(1);
  });

  it("people who haven't joined the chat yet aren't added, and outsiders can't use a chat they aren't in", async () => {
    const { a, b, c, plan } = await setup();
    const e = await make("Eve");
    const { chatId } = await createGroup(a.id, { usernames: [b.username, e.username] }); // Eve is only asked
    expect((await invitePeople(a.id, plan.id, { groups: [chatId] })).invited).toEqual(["Bo"]);
    await answerGroup(e.id, chatId, true);
    expect((await invitePeople(a.id, plan.id, { groups: [chatId] })).invited).toEqual(["Eve"]); // later, once she's in

    const mine = await createPlan(c.id, { title: "Cy's thing" });
    const r = await invitePeople(c.id, mine.id, { groups: [chatId] });
    expect(r).toMatchObject({ invited: [], groups: [] });
    expect(r.failed).toHaveLength(1);
    await expect(invitePeople(c.id, plan.id, { people: [a.username] })).rejects.toThrow(/not found/);
  });

  it("blocked people never end up on the same plan", async () => {
    const { a, b, c, d, plan } = await setup();
    const { chatId } = await createGroup(a.id, { usernames: [b.username, c.username, d.username] });
    await setBlock(b.id, c.username, true); // two others in the chat
    await setBlock(d.id, a.username, true); // someone who blocked Ann
    const r = await invitePeople(a.id, plan.id, { groups: [chatId] });
    // Whoever joined the chat first gets the place. The other can't be added, even by name.
    expect(r.invited).toHaveLength(1);
    const left = r.invited[0] === "Bo" ? c : b;
    expect((await invitePeople(a.id, plan.id, { people: [left.username] })).invited).toEqual([]);
    expect(await on(plan.id, a)).toHaveLength(2);
  });

  it("someone who isn't a friend gets a message, never a place on the plan, and can switch that off", async () => {
    const { a, b, plan } = await setup();
    const e = await make("Eve");
    const f = await make("Fay");
    await saveMessageSettings(f.id, false);
    const r = await invitePeople(a.id, plan.id, { people: [b.username, e.username, f.username, "nobody_here"] });
    expect(r).toMatchObject({ invited: ["Bo"], messaged: ["Eve"] });
    expect(r.failed).toHaveLength(2);
    expect(await on(plan.id, a)).toEqual(["Ann in", "Bo invited"]);
    expect((await getThread(e.id, a.username)).messages.at(-1)?.share).toMatchObject({ kind: "plan", id: plan.id });
  });

  it("a home address waits for the host's yes when someone came in through a chat and isn't a friend", async () => {
    const { a, b, d, plan } = await setup();
    await saveHome(a.id, plan.id, { address: "12 Test Street, London" });
    const { chatId } = await createGroup(a.id, { usernames: [b.username, d.username] });
    await invitePeople(a.id, plan.id, { groups: [chatId] });
    expect((await planHome(plan.id, b.id))?.address).toBe("12 Test Street, London");
    expect(await planHome(plan.id, d.id)).toMatchObject({ added: true });
    expect((await planHome(plan.id, d.id))?.address).toBeUndefined();
    expect((await planHome(plan.id, a.id))?.others.map((o) => o.name)).toEqual(["Dee"]);
  });

  it("offers chats, the same people as last time, friends, and people you follow", async () => {
    const { a, b, c, d, plan } = await setup();
    await setFollow(a.id, (await make("Eve")).username, true);
    await invitePeople(a.id, plan.id, { people: [b.username, c.username] });
    const { chatId } = await createGroup(a.id, { usernames: [b.username], title: "Bo and me" });
    const asked = await createGroup(b.id, { usernames: [c.username] });
    await addToGroup(b.id, asked.chatId, [d.username]);
    const w = await peopleToInvite(a.id);
    expect(w.groups.map((g) => g.id)).toEqual([chatId]);
    expect(w.crews.map((x) => [x.from, x.people.map((p) => p.name).sort()])).toEqual([["Drinks", ["Bo", "Cy"]]]);
    expect(w.friends.map((p) => p.name)).toEqual(["Bo", "Cy"]);
    expect(w.following.map((p) => p.name)).toEqual(["Eve"]);
    // Once that plan has its own chat, the chat stands in for the crew, except on that plan itself.
    await openPlanChat(a.id, plan.id);
    expect(await peopleToInvite(a.id)).toMatchObject({ crews: [], groups: [{ name: "Drinks", count: 3 }, { id: chatId }] });
    expect((await peopleToInvite(a.id, plan.id)).groups.map((g) => g.id)).toEqual([chatId]);
  });
});

describe("sharing inside Lively", () => {
  beforeEach(async () => { await freshDB(); });

  it("events, profiles, guides and Life Boards arrive as cards, and only what's open to share", async () => {
    const { a, b, d } = await setup();
    const { curatedEvents, saysFree } = await import("@/lib/cityEvents");
    const ev = curatedEvents()[0];
    await sendMessage(a.id, b.username, { share: { kind: "cityEvent", id: ev.id } });
    await sendMessage(a.id, b.username, { share: { kind: "profile", id: d.username } });
    const link = await createShareLink(a.id, "board");
    await sendMessage(a.id, b.username, { share: { kind: "board", id: link.token } });
    expect((await getThread(b.id, a.username)).messages.map((m) => m.share?.url)).toEqual([`/events/${ev.id}`, `/u/${d.username}`, `/s/${link.token}`]);

    await expect(sendMessage(b.id, a.username, { share: { kind: "board", id: link.token } })).rejects.toThrow(/link/); // not Bo's to send
    await setBlock(d.id, a.username, true);
    await expect(sendMessage(a.id, b.username, { share: { kind: "profile", id: d.username } })).rejects.toThrow(/isn't available/);
    await expect(sendMessage(a.id, b.username, { share: { kind: "guide", id: "nope" } })).rejects.toThrow(/isn't available/);
    await expect(sendMessage(a.id, b.username, { share: { kind: "cityEvent", id: "nope" } })).rejects.toThrow(/isn't available/);

    const free = curatedEvents().filter((e) => saysFree(e.summary)).map((e) => e.id).sort();
    expect(free).toEqual(["cev_1a9a51463f", "cev_4dad5ef571", "cev_a62961c4a1", "cev_nye27-victoria-park", "tor_cev_lunar-new-year-2027", "tor_cev_nye-2026", "tor_cev_sugar-shack-2027", "tor_cev_tcaf-2027"].sort());
  });
});
