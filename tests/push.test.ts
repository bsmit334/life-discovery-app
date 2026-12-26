import { beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "node:crypto";
const send = vi.hoisted(() => vi.fn());
vi.mock("web-push", async (orig) => ({ ...(await orig<typeof import("web-push")>()), sendNotification: send }));
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { deleteMyAccount, exportMyData, login, logout, signup, storedSession } from "@/lib/services";
import { setFollow } from "@/lib/social";
import { setBlock } from "@/lib/blocks";
import { getThread, sendMessage } from "@/lib/messages";
import { listNotifications, notify, runDailyOnce } from "@/lib/notifications";
import { addDays, cityToday, setGoing, tellFriendsGoing, updateGoing } from "@/lib/going";
import { getPushState, isPushEndpoint, isQuiet, savePushSettings, sendPush, subscribe } from "@/lib/push";

/** `session` is how the login is stored, which is what the push route passes on. */
type P = { id: string; username: string; token: string; session: string };
let n = 0;
const subscription = () => {
  const e = crypto.createECDH("prime256v1");
  return { endpoint: `https://fcm.googleapis.com/fcm/send/${++n}`, keys: { p256dh: e.generateKeys().toString("base64url"), auth: crypto.randomBytes(16).toString("base64url") } };
};
async function person(name: string, alerts = true): Promise<P> {
  const email = `${name.toLowerCase()}@test.dev`;
  const u = await signup({ email, name, password: "test-pass-1" });
  const { token } = await login(email, "test-pass-1");
  const session = await storedSession(token);
  if (alerts) await subscribe(u.id, session, subscription());
  return { id: u.id, username: (u as unknown as P).username, token, session };
}
const befriend = async (a: P, b: P) => { await setFollow(a.id, b.username, true); await setFollow(b.id, a.username, true); };
const sent = () => send.mock.calls.map((c) => JSON.parse(c[1] as string) as { title: string; body: string; url: string; silent?: boolean; unread: number });
const NOON = new Date("2026-12-22T17:00:00Z");
const at = (iso: string) => vi.setSystemTime(new Date(iso));

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOON });
  send.mockReset().mockResolvedValue({ statusCode: 201 });
  await freshDB();
});

describe("devices", () => {
  it("only accepts real push services, so our server can't be pointed anywhere else", async () => {
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x")).toBe(true);
    for (const bad of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.evil.com/x", "https://evilpush.apple.com/x", "https://169.254.169.254/x", "https://fcm.googleapis.com:8443/x", 5]) expect(isPushEndpoint(bad)).toBe(false);
    const a = await person("Ann", false);
    await expect(subscribe(a.id, a.session, { ...subscription(), endpoint: "https://localhost/x" })).rejects.toThrow();
    await expect(subscribe(a.id, a.session, { ...subscription(), keys: { p256dh: "x", auth: "y" } })).rejects.toThrow();
  });

  it("is off by default, on per device, and stops at logout", async () => {
    const a = await person("Ann", false);
    expect(await getPushState(a.id, a.session)).toMatchObject({ available: true, on: false });
    await subscribe(a.id, a.session, subscription());
    const s = await getPushState(a.id, a.session);
    expect(s.on).toBe(true);
    expect((await getPushState(a.id, a.session)).publicKey).toBe(s.publicKey);
    expect(await sendPush(a.id, "test", { title: "hi" })).toBe(1);
    await logout(a.token);
    expect(await sendPush(a.id, "test", { title: "hi" })).toBe(0);
  });

  it("moves with the browser when someone else signs in on it", async () => {
    const a = await person("Ann", false);
    const b = await person("Bo", false);
    const s = subscription();
    await subscribe(a.id, a.session, s);
    await subscribe(b.id, b.session, s);
    expect(await sendPush(a.id, "test", { title: "for Ann" })).toBe(0);
    expect(await sendPush(b.id, "test", { title: "for Bo" })).toBe(1);
  });

  it("forgets phones that are gone, keeps ones that had a hiccup", async () => {
    const a = await person("Ann");
    send.mockRejectedValueOnce(Object.assign(new Error("busy"), { statusCode: 500 }));
    await sendPush(a.id, "test", { title: "1" });
    expect((await getPushState(a.id, a.session)).on).toBe(true);
    send.mockRejectedValueOnce(Object.assign(new Error("gone"), { statusCode: 410 }));
    await sendPush(a.id, "test", { title: "2" });
    expect((await getPushState(a.id, a.session)).on).toBe(false);
  });

  it("is in the data download without the address, and goes with the account", async () => {
    const a = await person("Ann");
    const out = JSON.stringify((await exportMyData(a.id)).phoneAlerts);
    expect(out).toContain("fcm.googleapis.com");
    expect(out).not.toContain("/fcm/send/");
    await deleteMyAccount(a.id);
    expect(await (await db()).query("select 1 from push_subscriptions")).toEqual([]);
  });

  it("does nothing, quietly, before the tables exist", async () => {
    const a = await person("Ann", false);
    for (const t of ["push_subscriptions", "push_settings", "app_state"]) await (await db()).query(`drop table ${t}`);
    expect(await getPushState(a.id, a.session)).toMatchObject({ available: false, on: false });
    expect(await notify(a.id, { kind: "plan_invite", title: "Bo invited you" })).toBe(true);
    await exportMyData(a.id);
  });
});

describe("what buzzes", () => {
  it("plans do, reactions don't, and switches are respected", async () => {
    const a = await person("Ann");
    await notify(a.id, { kind: "plan_invite", title: "Bo invited you", url: "/plan/1" });
    await notify(a.id, { kind: "reaction", title: "Bo: Love this" });
    expect(sent().map((m) => m.title)).toEqual(["Bo invited you"]);
    await savePushSettings(a.id, { plans: false });
    await notify(a.id, { kind: "plan_invite", title: "Cy invited you" });
    expect(send).toHaveBeenCalledTimes(1);
    expect((await listNotifications(a.id)).items).toHaveLength(3);
  });

  it("is quiet at night except for messages", async () => {
    expect(isQuiet(new Date("2026-12-22T03:59:00Z"))).toBe(false); // 10:59 p.m.
    expect(isQuiet(new Date("2026-12-22T04:00:00Z"))).toBe(true); // 11 p.m.
    expect(isQuiet(new Date("2026-12-22T12:59:00Z"))).toBe(true); // 7:59 a.m.
    expect(isQuiet(new Date("2026-12-22T13:00:00Z"))).toBe(false); // 8 a.m.
    const a = await person("Ann");
    at("2026-12-22T06:00:00Z");
    expect(await sendPush(a.id, "plans", { title: "x" })).toBe(0);
    expect(await sendPush(a.id, "messages", { title: "x" })).toBe(1);
  });

  it("messages: says who, never what; one buzz until they look; a request only once", async () => {
    vi.useRealTimers(); // the database compares with its own clock
    const minutesPass = async (m: number) => {
      const d = await db();
      await d.query(`update messages set created_at = created_at - interval '${m} minutes'`);
      await d.query(`update conversations set a_read_at = a_read_at - interval '${m} minutes', b_read_at = b_read_at - interval '${m} minutes'`);
    };
    const a = await person("Ann");
    const b = await person("Bo");
    await sendMessage(a.id, b.username, { text: "hello stranger" }); // Bo doesn't follow Ann: a request
    await sendMessage(a.id, b.username, { text: "anyone there?" });
    // At night the first one waits in the app too, and the real clock decides which this is.
    if (!isQuiet()) expect(sent()).toMatchObject([{ title: "Ann wants to send you a message", body: "" }]);
    send.mockClear();
    await befriend(a, b);
    await minutesPass(5);
    send.mockClear();
    await sendMessage(b.id, a.username, { text: "secret plans" });
    expect(sent()).toMatchObject([{ title: "Bo sent you a message", body: "", url: `/messages/${b.username}` }]);
    await minutesPass(5);
    await sendMessage(b.id, a.username, { text: "and another" }); // still unread from 5 minutes ago: the same alert goes up, silently
    expect(sent().map((m) => [m.title, m.silent, m.unread])).toEqual([["Bo sent you a message", false, 1], ["Bo sent you 2 messages", true, 2]]);
    expect(JSON.stringify(sent())).not.toMatch(/secret|another/);
    await getThread(a.id, b.username); // Ann opens the chat
    await sendMessage(b.id, a.username, { text: "still there?" });
    expect(send).toHaveBeenCalledTimes(2);
    await getThread(a.id, b.username);
    await minutesPass(1); // and leaves
    await sendMessage(b.id, a.username, { text: "later" });
    expect(send).toHaveBeenCalledTimes(3);
    expect(sent().at(-1)).toMatchObject({ title: "Bo sent you a message", silent: false, unread: 1 });
  });
});

describe("friend requests", () => {
  it("buzz with who it's from, wait at night, and stop at five a day from new people", async () => {
    const me = await person("Mia");
    const fans: P[] = [];
    for (let i = 0; i < 7; i++) fans.push(await person(`Fan${i}`, false));
    at("2026-12-23T06:00:00Z"); // 1 a.m.
    expect((await setFollow(fans[0].id, me.username, true)).notice).toBe("Friend request sent to Mia");
    expect(send).not.toHaveBeenCalled();
    at("2026-12-23T17:00:00Z");
    await (await db()).query("update notifications set created_at = now()"); // the limit counts on the database's clock
    for (const f of fans.slice(1)) await setFollow(f.id, me.username, true);
    expect(sent().map((m) => m.title)).toEqual([1, 2, 3, 4].map((i) => `Fan${i} sent you a friend request`));
    expect((await listNotifications(me.id)).items).toHaveLength(7);
    await subscribe(fans[0].id, fans[0].session, subscription());
    expect((await setFollow(me.id, fans[0].username, true)).notice).toBe("You and Fan0 are friends now");
    expect(sent().at(-1)!.title).toBe("You and Mia are friends now");
  });
});

describe("friends going out", () => {
  beforeEach(() => vi.useRealTimers());
  const place = async () => (await (await db()).query("select id, title from activities where status = 'published' and id like 'ldn\\_%' order by id limit 1"))[0];

  it("tells friends once per night, and nobody if it's private, cancelled or they're blocked", async () => {
    const [sam, ann, cy] = [await person("Sam", false), await person("Ann", false), await person("Cy", false)];
    await befriend(sam, ann);
    const spot = await place();
    const night = addDays(cityToday(), 1);
    const plan = await setGoing(sam.id, { activityId: spot.id, night, visibility: "private" });
    expect(await tellFriendsGoing(sam.id, plan)).toBe(0);
    await updateGoing(sam.id, plan.id, { visibility: "public" });
    expect(await tellFriendsGoing(sam.id, plan)).toBe(1);
    expect(await tellFriendsGoing(sam.id, plan)).toBe(0);
    expect((await listNotifications(ann.id)).items[0]).toMatchObject({ kind: "friend_going", title: `Sam is going to ${spot.title} tomorrow`, url: `/activity/${spot.id}` });
    expect((await listNotifications(cy.id)).items).toEqual([]);
    await setBlock(ann.id, sam.username, true);
    const later = await setGoing(sam.id, { activityId: spot.id, night: addDays(night, 1) });
    expect(await tellFriendsGoing(sam.id, later)).toBe(0);
  });
});

describe("the daily run", () => {
  it("can't be started from outside", async () => {
    const { GET } = await import("@/app/api/cron/reminders/route");
    delete process.env.CRON_SECRET;
    expect((await GET(new Request("http://x/api/cron/reminders"))).status).toBe(401);
    process.env.CRON_SECRET = "s3cret";
    expect((await GET(new Request("http://x/api/cron/reminders", { headers: { authorization: "Bearer nope" } }))).status).toBe(401);
    delete process.env.CRON_SECRET;
  });

  it("runs once a day, after 9 a.m., and alerts phones about Friday picks", async () => {
    const a = await person("Ann");
    await (await db()).query("insert into preferences (user_id, onboarded) values ($1, true) on conflict (user_id) do update set onboarded = true", [a.id]);
    at("2026-12-25T13:30:00Z"); // Friday 8:30 a.m.
    expect(await runDailyOnce()).toBe(false);
    at("2026-12-25T14:10:00Z");
    expect(await runDailyOnce()).toBe(true);
    expect(sent().map((m) => m.title)).toEqual(["Your weekend"]);
    expect(await runDailyOnce()).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
