import { beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { deleteMyAccount, login, saveToBoard, signup, updateBoardItem } from "@/lib/services";
import {
  applySignupGrowth, campusPage, createShareLink, ensureInviteCode, getCommunity, getSharedPage, growthDashboard, inviterByCode, isBot, myInvites,
  recordInviteOpen, recordRefView, recordShare, recordShareView, setCommunity, setShareActive, weekStart,
} from "@/lib/growth";
import { createPlan, respondToPlan } from "@/lib/friends";
import { adminPromo, createHosted, partnerEvents, partnerEventsFor, recordPartnerView, repeatHosted, setPartner } from "@/lib/eventPromo";
import { getEvent, setRsvp, todayInLondon } from "@/lib/cityEvents";
import { savePreferences } from "@/lib/services";
import { listNotifications } from "@/lib/notifications";
import { INVITE_CODE_RE } from "@/lib/communities";

const admin = async () => (await login("admin@demo.local", "admin-test-pass")).user;
const anActivity = async () => (await (await db()).query("select id, title from activities where status = 'published' and id like 'ldn_%' order by id limit 3"));
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)";

describe("invites", () => {
  beforeEach(freshDB);

  it("gives each member one stable invite code and tracks who invited whom", async () => {
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    const code = await ensureInviteCode(ann.id);
    expect(code).toMatch(INVITE_CODE_RE);
    expect(await ensureInviteCode(ann.id)).toBe(code);
    expect((await inviterByCode(code))?.name).toBe("Ann");
    expect(await inviterByCode("nope")).toBeNull();

    await recordInviteOpen(ann.id, null, UA);
    await recordInviteOpen(ann.id, null, "facebookexternalhit/1.1"); // link preview: not counted
    const bo = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
    await applySignupGrowth(bo.id, { ref: code, community: "western" });
    const [row] = await (await db()).query("select invited_by, community from users where id = $1", [bo.id]);
    expect(row).toEqual({ invited_by: ann.id, community: "western" });

    const mine = await myInvites(ann.id);
    expect(mine.joined.map((j) => j.name)).toEqual(["Bo"]);
    expect(mine.opens).toBe(1);
    // Ann hears about it.
    expect((await listNotifications(ann.id)).items.some((n) => /Bo joined Lively/.test(n.title))).toBe(true);
  });

  it("ignores bad codes, self-invites and unknown communities", async () => {
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    const code = await ensureInviteCode(ann.id);
    await applySignupGrowth(ann.id, { ref: code, community: "hogwarts" });
    const [row] = await (await db()).query("select invited_by, community from users where id = $1", [ann.id]);
    expect(row).toEqual({ invited_by: null, community: null });
    await expect(setCommunity(ann.id, "hogwarts")).rejects.toThrow(/from the list/);
    expect(await setCommunity(ann.id, "fanshawe", "  Fanshawe Outdoors Club  ")).toEqual({ community: "fanshawe", note: "Fanshawe Outdoors Club" });
    expect(await getCommunity(ann.id)).toEqual({ community: "fanshawe", note: "Fanshawe Outdoors Club" });
  });

  it("knows a link preview robot from a person", () => {
    expect(isBot("WhatsApp/2.23")).toBe(true);
    expect(isBot("Twitterbot/1.0")).toBe(true);
    expect(isBot(UA)).toBe(false);
  });
});

describe("public share links", () => {
  beforeEach(freshDB);

  it("shows a Life Board without notes to anyone with the link, and stops when turned off", async () => {
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    const [a1, a2] = await anActivity();
    const item = await saveToBoard(ann.id, a1.id);
    await updateBoardItem(ann.id, item.id, { notes: "secret note", state: "tried" });
    await saveToBoard(ann.id, a2.id);
    const link = await createShareLink(ann.id, "board");
    expect((await createShareLink(ann.id, "board")).token).toBe(link.token); // reused
    const page = await getSharedPage(link.token);
    expect(page?.kind).toBe("board");
    if (page?.kind !== "board") throw new Error();
    expect(page.owner.name).toBe("Ann");
    expect(page.tiles.map((t) => t.title).sort()).toEqual([a1.title, a2.title].sort());
    expect(page.counts).toEqual({ saved: 2, tried: 1 });
    expect(JSON.stringify(page)).not.toContain("secret note");
    expect(JSON.stringify(page)).not.toContain("ann@test.dev");

    await recordShareView(link.token, ann.id, null, UA);
    await recordShareView(link.token, ann.id, ann.id, UA); // the owner looking doesn't count
    expect((await myInvites(ann.id)).opens).toBe(1);

    await setShareActive(ann.id, link.token, false);
    expect(await getSharedPage(link.token)).toBeNull();
    await expect(setShareActive("someone-else", link.token, true)).rejects.toThrow(/not found/i);
  });

  it("shares a plan only for its members, with a count but no names", async () => {
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    const bo = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
    const [a1] = await anActivity();
    const cy = await signup({ email: "cy@test.dev", name: "Cyrus", password: "test-pass-1" });
    const plan = await createPlan(ann.id, { activityId: a1.id, planDate: "2030-01-05", timeText: "7 pm" });
    await respondToPlan(cy.id, plan.id, "in", plan.inviteCode);
    await expect(createShareLink(bo.id, "plan", plan.id)).rejects.toThrow(/not found/i);
    const link = await createShareLink(ann.id, "plan", plan.id);
    const page = await getSharedPage(link.token);
    if (page?.kind !== "plan") throw new Error("expected a plan");
    expect(page).toMatchObject({ title: a1.title, planDate: "2030-01-05", timeText: "7 pm", goingCount: 2, planId: plan.id });
    expect(page.inviteCode).toBeTruthy();
    // The person who shared it is named; the others going are only counted.
    expect(JSON.stringify(page)).not.toMatch(/cyrus/i);
  });

  it("counts shares and opens of event and idea links that carry ?ref=", async () => {
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    const { inviteCode } = await recordShare(ann.id, "event", "cev_123");
    await recordRefView(inviteCode, "event:cev_123", null, UA);
    await recordRefView(inviteCode, "event:cev_123", null, "Slackbot-LinkExpanding 1.0");
    await recordRefView("zzzzzzz", "event:cev_123", null, UA);
    const mine = await myInvites(ann.id);
    expect(mine.shares).toBe(1);
    expect(mine.opens).toBe(1);
  });
});

describe("campus pages", () => {
  beforeEach(freshDB);

  it("hides member counts and picks until five people from that school have joined", async () => {
    expect(await campusPage("hogwarts", null, UA)).toBeNull();
    const [a1] = await anActivity();
    for (let i = 0; i < 4; i++) {
      const u = await signup({ email: `w${i}@test.dev`, name: `W${i}`, password: "test-pass-1" });
      await applySignupGrowth(u.id, { community: "western" });
      await saveToBoard(u.id, a1.id);
    }
    expect((await campusPage("western", null, UA))?.members).toBeNull();
    const u = await signup({ email: "w5@test.dev", name: "W5", password: "test-pass-1" });
    await applySignupGrowth(u.id, { community: "western" });
    const page = await campusPage("western", null, UA);
    expect(page?.members).toBe(5);
    expect(page?.popular[0]).toMatchObject({ id: a1.id, saves: 4 });
  });
});

describe("partner and hosted events", () => {
  beforeEach(freshDB);

  it("labels partner events, lists them for the city, and shows them on Home only to people who'd like them", async () => {
    const ad = await admin();
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    const [ev] = await (await db()).query("select id, category from city_events where id not like 'tor_%' and starts_on >= $1 order by starts_on limit 1", [todayInLondon()]);
    await expect(setPartner(ann.id, ev.id, { partner: "x" })).rejects.toThrow(/Admins only/);
    await expect(setPartner(ad.id, "nope", { partner: "Forest City Cards" })).rejects.toThrow(/No event/);
    const promo = await setPartner(ad.id, ev.id, { partner: "Forest City Cards", until: inDays(30) });
    expect(promo.partners.map((p) => p.partner)).toEqual(["Forest City Cards"]);
    expect((await getEvent(ev.id, ann.id))?.partner).toBe("Forest City Cards");
    expect((await partnerEvents(ann.id, "london")).map((e) => e.id)).toEqual([ev.id]);
    expect(await partnerEvents(ann.id, "toronto")).toEqual([]);

    // Home: only when it matches what they picked.
    await savePreferences(ann.id, { interests: [ev.category === "food" ? "movement" : "food"], onboarded: true });
    expect(await partnerEventsFor(ann.id, "london")).toEqual([]);
    await savePreferences(ann.id, { interests: [ev.category] });
    expect((await partnerEventsFor(ann.id, "london")).map((e) => e.id)).toEqual([ev.id]);
    expect(await partnerEventsFor("guest", "london")).toEqual([]);

    // Partners get totals: opens (not robots), going, shares.
    const e = (await getEvent(ev.id, ann.id))!;
    await recordPartnerView(e, ann.id, UA);
    await recordPartnerView(e, null, "facebookexternalhit/1.1");
    await setRsvp(ann.id, ev.id, "going");
    await recordShare(ann.id, "event", ev.id);
    expect((await adminPromo(ad.id)).partners[0]).toMatchObject({ views: 1, going: 1, shares: 1 });

    // An expired promotion drops the label; clearing the partner removes it.
    await setPartner(ad.id, ev.id, { partner: "Forest City Cards", until: inDays(-2) });
    expect((await getEvent(ev.id, ann.id))?.partner).toBeUndefined();
    expect(await partnerEvents(ann.id, "london")).toEqual([]);
    await setPartner(ad.id, ev.id, { partner: "" });
    expect((await adminPromo(ad.id)).partners).toEqual([]);
  });

  it("hosted events can cap spots; RSVPs stop when it's full", async () => {
    const ad = await admin();
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    const bo = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
    const cy = await signup({ email: "cy@test.dev", name: "Cy", password: "test-pass-1" });
    await expect(createHosted(ann.id, { title: "Nope", startsOn: inDays(3), venue: "x" })).rejects.toThrow(/Admins only/);
    const ev = await createHosted(ad.id, { title: "First time bouldering", startsOn: inDays(3), timeText: "7 pm", venue: "Junction Climbing", capacity: 2 });
    expect(ev.hosted).toBe(true);
    await setRsvp(ann.id, ev.id, "going");
    await setRsvp(bo.id, ev.id, "going");
    await expect(setRsvp(cy.id, ev.id, "going")).rejects.toThrow(/full/);
    await setRsvp(cy.id, ev.id, "interested");
    await setRsvp(ann.id, ev.id, "going"); // already going: still fine
    expect(await getEvent(ev.id, cy.id)).toMatchObject({ going: 2, capacity: 2, myRsvp: "interested", hosted: true });
    const promo = await adminPromo(ad.id);
    expect(promo.hosted[0].people.map((p) => p.name)).toEqual(["Ann", "Bo", "Cy"]);
    const again = await repeatHosted(ad.id, ev.id);
    expect(again.startsOn).toBe(new Date(Date.parse(`${ev.startsOn}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10));
    // No cap: anyone can go.
    const open = await createHosted(ad.id, { title: "Market morning", startsOn: inDays(4), venue: "Covent Garden Market" });
    expect(open.capacity).toBeUndefined();
  });
});

describe("growth dashboard", () => {
  beforeEach(freshDB);

  it("counts weekly savers, goers, invites and shares for admins only", async () => {
    const ad = await admin();
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    await expect(growthDashboard(ann.id)).rejects.toThrow(/Admins only/);
    const code = await ensureInviteCode(ann.id);
    const bo = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
    await applySignupGrowth(bo.id, { ref: code, community: "fanshawe", communityNote: "Climbing club" });
    const [a1] = await anActivity();
    await saveToBoard(ann.id, a1.id);
    await saveToBoard(bo.id, a1.id);
    const ev = await createHosted(ad.id, { title: "Trivia night", startsOn: inDays(2), venue: "Pub", capacity: 10 });
    await setRsvp(bo.id, ev.id, "going");
    await createShareLink(ann.id, "board");

    const g = await growthDashboard(ad.id);
    if (!g.available) throw new Error("expected the dashboard");
    const thisWeek = g.weeks[g.weeks.length - 1];
    expect(thisWeek.week).toBe(weekStart(new Date()));
    expect(thisWeek).toMatchObject({ savers: 2, goers: 1, active: 2, signups: 2, invited: 1, shares: 1, hostedRsvps: 1 });
    expect(g.weeks).toHaveLength(8);
    expect(g.inviters).toEqual([{ name: "Ann", username: ann.username, n: 1 }]);
    expect(g.communities).toEqual([{ name: "Fanshawe College", slug: "fanshawe", n: 1 }]);
    expect(g.clubs).toEqual([{ note: "Climbing club", n: 1 }]);
    expect(g.sources.find((s) => s.source === "invite")?.n).toBe(1);
  });

  it("forgets who invited a deleted member's friends without breaking", async () => {
    const ann = await signup({ email: "ann@test.dev", name: "Ann", password: "test-pass-1" });
    const code = await ensureInviteCode(ann.id);
    const bo = await signup({ email: "bo@test.dev", name: "Bo", password: "test-pass-1" });
    await applySignupGrowth(bo.id, { ref: code });
    await createShareLink(ann.id, "board");
    await deleteMyAccount(ann.id);
    const [row] = await (await db()).query("select invited_by from users where id = $1", [bo.id]);
    expect(row.invited_by).toBeNull();
    expect((await (await db()).query("select count(*)::int as n from share_links"))[0].n).toBe(0);
  });
});
