import { beforeEach, describe, expect, it, vi } from "vitest";

const sent: { to: string; subject: string; text: string; unsubscribeUrl?: string }[] = [];
vi.mock("@/lib/email", async (orig) => {
  const real = await orig<typeof import("@/lib/email")>();
  return { ...real, emailConfigured: () => true, sendEmail: async (m: (typeof sent)[number]) => (sent.push(m), true) };
});

import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { adminSuspend, adminSuspended, setBlock } from "@/lib/blocks";
import { adminCloseContact, adminContacts, sendContact } from "@/lib/contact";
import { adminRemoveEventPhoto, getEvent, listEvents } from "@/lib/cityEvents";
import { setFlag } from "@/lib/flags";
import { photoOf } from "@/lib/growth";
import { adminMessageReports, reportMessage, sendMessage, getThread, unsendMessage } from "@/lib/messages";
import { getReminderSettings, notify, saveReminderSettings } from "@/lib/notifications";
import { limit } from "@/lib/rateLimit";
import { safetyKind } from "@/lib/safetyKind";
import { adminFindActivities, adminOverview, deleteMyAccount, login, signup, userFromSession } from "@/lib/services";
import { sameOrigin } from "@/lib/session";
import { fetchPublic, isPrivateIp, safeUrl } from "@/lib/sitephoto";
import { postsForActivity, setFollow } from "@/lib/social";
import { acceptTerms, recordSignupConsent, termsNoticeDue } from "@/lib/trust";
import { validUnsubscribe } from "@/lib/unsubscribe";
import { POST as unsubscribeRoute } from "@/app/api/unsubscribe/route";

const adminId = async () => (await (await db()).query("select id from users where role = 'admin' limit 1"))[0].id as string;
const person = (name: string) => signup({ email: `${name.toLowerCase()}@test.dev`, name, password: "a fine long one" });

describe("accounts", () => {
  beforeEach(async () => {
    sent.length = 0;
    await freshDB();
  });

  it("stores login keys scrambled, so a copy of the database can't sign in", async () => {
    await person("Amy");
    const { token, user } = await login("amy@test.dev", "a fine long one");
    const [row] = await (await db()).query("select token from sessions where user_id = $1", [user.id]);
    expect(row.token).not.toContain(token);
    expect((await userFromSession(token))?.id).toBe(user.id);
    expect(await userFromSession(row.token)).toBeNull();
    expect(await userFromSession(row.token.replace(/^h:/, ""))).toBeNull();
  });

  it("refuses short and common passwords", async () => {
    await expect(signup({ email: "x@test.dev", name: "X", password: "short" })).rejects.toThrow();
    await expect(signup({ email: "x@test.dev", name: "X", password: "password" })).rejects.toThrow();
  });

  it("stops repeated tries, separately for each person", async () => {
    for (let i = 0; i < 3; i++) await limit("t", "amy", 3, 15);
    await expect(limit("t", "amy", 3, 15)).rejects.toMatchObject({ status: 429 });
    await expect(limit("t", "bo", 3, 15)).resolves.toBeUndefined();
    const rows = await (await db()).query("select key from rate_limits");
    expect(rows.map((r) => r.key).join()).not.toContain("amy");
    await (await db()).query("update rate_limits set resets_at = now() - interval '1 minute'");
    await expect(limit("t", "amy", 3, 15)).resolves.toBeUndefined();
  });

  it("suspends an account: signed out, locked out, hidden, and restorable", async () => {
    const a = await person("Amy");
    const { token } = await login("amy@test.dev", "a fine long one");
    const admin = await adminId();
    await expect(adminSuspend(a.id, a.username, true)).rejects.toMatchObject({ status: 403 });
    await adminSuspend(admin, a.username, true);
    expect(await userFromSession(token)).toBeNull();
    await expect(login("amy@test.dev", "a fine long one")).rejects.toThrow(/suspended/);
    expect((await adminSuspended(admin)).map((x) => x.username)).toEqual([a.username]);
    await adminSuspend(admin, a.username, false);
    expect((await login("amy@test.dev", "a fine long one")).user.id).toBe(a.id);
  });

  it("asks members to agree to new terms once", async () => {
    const a = await person("Amy");
    await recordSignupConsent(a.id);
    expect(await termsNoticeDue(a.id)).toBe(false);
    await (await db()).query("update user_trust set terms_version = '2026-12-20' where user_id = $1", [a.id]);
    expect(await termsNoticeDue(a.id)).toBe(true);
    await acceptTerms(a.id);
    expect(await termsNoticeDue(a.id)).toBe(false);
  });

  it("deletes places a member added along with the account", async () => {
    const a = await person("Amy");
    const d = await db();
    const [src] = await d.query("select * from activities where status = 'published' limit 1");
    await d.query("update activities set submitted_by = $1, business_id = null where id = $2", [a.id, src.id]);
    await d.query("insert into activities select (jsonb_populate_record(act, jsonb_build_object('id','mbr_mine'))).* from activities act where id = $1", [src.id]);
    await deleteMyAccount(a.id);
    expect(await d.query("select 1 from users where id = $1", [a.id])).toHaveLength(0);
    expect(await d.query("select 1 from activities where id = 'mbr_mine'")).toHaveLength(0);
  });
});

describe("who can see what", () => {
  beforeEach(freshDB);

  it("keeps personal posts from guests and from people who are blocked", async () => {
    const a = await person("Amy"), b = await person("Bo"), c = await person("Cy");
    const d = await db();
    const [act] = await d.query("select id from activities where status = 'published' limit 1");
    await d.query("insert into posts (id, user_id, activity_id, caption, media_url, media_kind) values ('pst_a', $1, $2, 'hi', $3, 'image')", [a.id, act.id, `${a.id}/x.jpg`]);
    await d.query("update users set review_status = 'ok' where id = $1", [a.id]); // checked once by a curator
    const seen = async (viewer: string) => (await postsForActivity(act.id, viewer, 50)).some((p) => p.id === "pst_a");
    expect(await seen(b.id)).toBe(true);
    expect(await seen("guest")).toBe(false);
    await setBlock(a.id, c.username, true);
    expect(await seen(c.id)).toBe(false);
  });

  it("keeps a reported message for curators even after it's unsent", async () => {
    const a = await person("Amy"), b = await person("Bo");
    await setFollow(a.id, b.username, true);
    await setFollow(b.id, a.username, true);
    await sendMessage(a.id, b.username, { text: "something awful" });
    const [m] = (await getThread(b.id, a.username)).messages;
    await reportMessage(b.id, m.id, "threat");
    await unsendMessage(a.id, m.id);
    const [r] = await adminMessageReports(await adminId());
    expect(r.body).toContain("something awful");
  });
});

describe("requests from outside", () => {
  it("only accepts changes from our own pages", () => {
    const req = (h: Record<string, string>) => new Request("https://lively.test/api/x", { method: "POST", headers: { host: "lively.test", ...h } });
    expect(sameOrigin(req({ "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(sameOrigin(req({ "sec-fetch-site": "cross-site" }))).toBe(false);
    expect(sameOrigin(req({ origin: "https://evil.test" }))).toBe(false);
  });

  it("never fetches private addresses", async () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.0.1", "172.16.0.1", "::1", "fd00::1", "::ffff:127.0.0.1"]) expect(isPrivateIp(ip), ip).toBe(true);
    for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) expect(isPrivateIp(ip), ip).toBe(false);
    expect(safeUrl("https://user:pw@example.com/")).toBeNull();
    expect(await fetchPublic(new URL("http://localhost/"), {})).toBeNull();
  });
});

describe("contact form", () => {
  beforeEach(freshDB);

  it("takes requests from anyone, asks more of copyright claims, and shows them only to admins", async () => {
    const base = { name: "Pat Lee", email: "pat@test.dev", link: "https://lively.test/p/1", message: "That photo is mine, see my site." };
    await expect(sendContact({ ...base, kind: "copyright" }, null)).rejects.toThrow(/confirm/);
    await expect(sendContact({ ...base, kind: "nope" }, null)).rejects.toThrow();
    const { ref } = await sendContact({ ...base, kind: "copyright", goodFaith: true }, null);
    expect(ref).toMatch(/^[A-Z0-9_]{6}$/);
    const a = await person("Amy");
    await expect(adminContacts(a.id)).rejects.toMatchObject({ status: 403 });
    const admin = await adminId();
    const [r] = await adminContacts(admin);
    expect(r).toMatchObject({ kind: "copyright", email: "pat@test.dev" });
    await adminCloseContact(admin, r.id, "Hid the post");
    expect(await adminContacts(admin)).toHaveLength(0);
  });
});

describe("reminder emails", () => {
  beforeEach(async () => {
    sent.length = 0;
    delete process.env.MAILING_ADDRESS;
    await freshDB();
  });

  it("hold back weekend picks until there's a mailing address, and carry a working stop link", async () => {
    const a = await person("Amy"), b = await person("Bo");
    await saveReminderSettings(a.id, { email: true });
    await notify(a.id, { kind: "weekly_picks", title: "Picks", push: false });
    expect(sent).toHaveLength(0);
    process.env.MAILING_ADDRESS = "PO Box 1, London ON";
    await notify(a.id, { kind: "weekly_picks", title: "Picks again", push: false });
    delete process.env.MAILING_ADDRESS;
    expect(sent).toHaveLength(1);
    const url = new URL(sent[0].unsubscribeUrl!);
    expect(validUnsubscribe(b.id, url.searchParams.get("s")!)).toBe(false);
    const forged = new URL(url);
    forged.searchParams.set("u", b.id);
    expect((await unsubscribeRoute(new Request(forged, { method: "POST" }))).status).toBe(400);
    expect((await unsubscribeRoute(new Request(url, { method: "POST" }))).status).toBe(200);
    expect((await getReminderSettings(a.id)).email).toBe(false);
  });
});

describe("admin content list", () => {
  beforeEach(freshDB);

  it("sends a short list and searches the rest, for admins only", async () => {
    const admin = await adminId();
    const o = await adminOverview(admin);
    expect(o.activities.length).toBeLessThanOrEqual(60);
    expect(o.total).toBeGreaterThan(1000);
    const { activities: found } = await adminFindActivities(admin, "aeolian");
    expect(found.some((a) => a.id === "ldn_aeolian")).toBe(true);
    expect((await adminFindActivities(admin, "100%_nothing")).total).toBe(0);
    const a = await person("Amy");
    await expect(adminFindActivities(a.id, "")).rejects.toMatchObject({ status: 403 });
  });
});

describe("photos and safety notes", () => {
  beforeEach(freshDB);

  it("drops event photos found on other websites when the switch is on, and keeps ticket feed ones", async () => {
    const [x, y] = await listEvents("guest", { from: "2026-12-20" });
    const d = await db();
    await d.query("update city_events set image_url = 'https://venue.test/a.jpg', image_credit = 'venue.test' where id = $1", [x.id]);
    await d.query("update city_events set image_url = 'https://tickets.test/b.jpg' where id = $1", [y.id]);
    expect((await getEvent(x.id, "guest"))?.imageUrl).toBeTruthy();
    await setFlag(await adminId(), "hide_website_photos", true);
    expect((await getEvent(x.id, "guest"))?.imageUrl).toBeUndefined();
    expect((await getEvent(y.id, "guest"))?.imageUrl).toBe("https://tickets.test/b.jpg");
  });

  it("lets an admin take an event photo down for good", async () => {
    const [x] = await listEvents("guest", { from: "2026-12-20" });
    const d = await db();
    await d.query("update city_events set image_url = 'https://venue.test/a.jpg', image_credit = 'venue.test' where id = $1", [x.id]);
    const a = await person("Amy");
    await expect(adminRemoveEventPhoto(a.id, x.id)).rejects.toMatchObject({ status: 403 });
    await adminRemoveEventPhoto(await adminId(), x.id);
    expect((await getEvent(x.id, "guest"))?.imageUrl).toBeUndefined();
    const [r] = await d.query("select image_checked_at < now() - interval '30 days' as due from city_events where id = $1", [x.id]);
    expect(r.due).toBe(false);
  });

  it("never puts a business's own photo on a share card", () => {
    const media = { kind: "image", gradient: "", url: "https://images.unsplash.com/x", site: { image: "https://biz.test/a.jpg", label: "biz.test", url: "https://biz.test" } } as never;
    expect(photoOf({ id: "any", media })).toBe("https://images.unsplash.com/x");
  });

  it("warns about alcohol and risk only where it fits", () => {
    expect(safetyKind("Craft beer night", "food", [])).toBe("alcohol");
    expect(safetyKind("Indoor climbing", "movement", ["climbing"])).toBe("risk");
    expect(safetyKind("Pokemon card shop", "collecting", ["cards"])).toBeNull();
    expect(safetyKind("Coffee bar crawl", "food", [])).toBeNull();
    expect(safetyKind("Morning yoga", "movement", ["yoga"])).toBeNull();
  });
});
