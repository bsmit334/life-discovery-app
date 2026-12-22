import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { freshDB } from "./helpers";
import { db } from "@/lib/db";
import { setFlag } from "@/lib/flags";
import { signup, getFeed } from "@/lib/services";
import { verifyWebhook, formEncode } from "@/lib/stripe";
import { adminOrders, handleStripeEvent, myOrders, reviewOrder, startOrder } from "@/lib/promote";
import { withPicks, addPick, interleavePicks, PICK_POSITIONS } from "@/lib/picks";
import { claimOffer, redeemOffer, adminClaimTotals } from "@/lib/offers";
import { addDeal, listingDeals } from "@/lib/business";
import { entitlements } from "@/lib/bizPlans";
import { POST as webhook } from "@/app/api/stripe/webhook/route";

async function adminId() {
  return (await (await db()).query("select id from users where role = 'admin' limit 1"))[0].id as string;
}
/** A business account that owns one published listing. */
async function business() {
  const u = await signup({ email: `biz${Math.random().toString(36).slice(2, 7)}@test.dev`, name: "Corner Studio", password: "test-pass-1" });
  const d = await db();
  const [a] = await d.query("select id from activities where status = 'published' and category = 'food' order by id limit 1");
  await d.query("insert into businesses (id, name, owner_user_id) values ($1, 'Corner Studio', $2)", [`biz_${u.id}`, u.id]);
  await d.query("update activities set business_id = $1 where id = $2", [`biz_${u.id}`, a.id]);
  return { u, activityId: a.id as string };
}
const sign = (body: string, secret: string, t = Math.floor(Date.now() / 1000)) =>
  `t=${t},v1=${crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;

beforeEach(freshDB);
afterEach(() => { delete process.env.STRIPE_SECRET_KEY; delete process.env.STRIPE_WEBHOOK_SECRET; });

describe("Stripe helpers", () => {
  it("verifies webhook signatures and rejects tampering or old ones", () => {
    const body = JSON.stringify({ type: "checkout.session.completed" });
    expect(verifyWebhook(body, sign(body, "whsec_x"), "whsec_x")).toBe(true);
    expect(verifyWebhook(body + " ", sign(body, "whsec_x"), "whsec_x")).toBe(false);
    expect(verifyWebhook(body, sign(body, "whsec_other"), "whsec_x")).toBe(false);
    expect(verifyWebhook(body, sign(body, "whsec_x", Math.floor(Date.now() / 1000) - 3600), "whsec_x")).toBe(false);
    expect(verifyWebhook(body, null, "whsec_x")).toBe(false);
  });

  it("form-encodes nested values the way Stripe expects", () => {
    expect(formEncode({ a: 1, b: { c: "x y" }, d: [{ e: 2 }] })).toEqual(["a=1", "b%5Bc%5D=x%20y", "d%5B0%5D%5Be%5D=2"]);
  });

  it("the webhook refuses calls without a secret or a valid signature", async () => {
    const body = JSON.stringify({ type: "checkout.session.completed", data: { object: {} } });
    expect((await webhook(new Request("http://x/api/stripe/webhook", { method: "POST", body }))).status).toBe(503);
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_t";
    expect((await webhook(new Request("http://x/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": "t=1,v1=00" } }))).status).toBe(400);
    expect((await webhook(new Request("http://x/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": sign(body, "whsec_t") } }))).status).toBe(200);
  });
});

describe("promote orders", () => {
  it("is off by default and needs the agreement", async () => {
    const { u, activityId } = await business();
    await expect(startOrder(u.id, { product: "sponsored", activityId, agree: true }, { base: "http://x" })).rejects.toThrow(/coming soon/i);
    await setFlag(await adminId(), "business_promote", true);
    await expect(startOrder(u.id, { product: "sponsored", activityId }, { base: "http://x" })).rejects.toThrow(/agreement/);
    const stranger = await signup({ email: "s@test.dev", name: "S", password: "test-pass-1" });
    await expect(startOrder(stranger.id, { product: "sponsored", activityId, agree: true }, { base: "http://x" })).rejects.toThrow(/your listings/);
  });

  it("without Stripe: a request that an admin approves into a live Sponsored card", async () => {
    const admin = await adminId();
    await setFlag(admin, "business_promote", true);
    await setFlag(admin, "featured_placements", true);
    const { u, activityId } = await business();
    const r = await startOrder(u.id, { product: "sponsored", activityId, interests: "food", agree: true }, { base: "http://x" });
    expect(r).toMatchObject({ requested: true, order: { status: "requested", amountCents: 9900, billing: "month" } });
    await expect(reviewOrder(u.id, r.order.id, true)).rejects.toThrow(/Admins only/);
    const live = await reviewOrder(admin, r.order.id, true);
    expect(live.status).toBe("active");
    const [p] = await (await db()).query("select * from placements where id = (select placement_id from ad_orders where id = $1)", [r.order.id]);
    expect(p).toMatchObject({ label: "Sponsored", status: "active", owner_user_id: u.id });
    await expect(reviewOrder(admin, r.order.id, true)).rejects.toThrow(/already/);
  });

  it("paid checkout -> in review -> live Pro -> cancelled by Stripe", async () => {
    const admin = await adminId();
    await setFlag(admin, "business_promote", true);
    await setFlag(admin, "business_pro", true);
    const { u } = await business();
    const d = await db();
    // As if Stripe were connected: insert the pending order the checkout step makes.
    await d.query("insert into ad_orders (id, user_id, product, amount_cents, billing, status, agreement_version) values ('ord_t', $1, 'pro', 3900, 'month', 'pending_payment', 'v')", [u.id]);
    expect(await myOrders(u.id)).toHaveLength(0);
    const paid = { type: "checkout.session.completed", data: { object: { metadata: { order_id: "ord_t" }, customer: "cus_1", subscription: "sub_1" } } };
    await handleStripeEvent(paid);
    await handleStripeEvent(paid);
    expect((await adminOrders(admin)).orders[0]).toMatchObject({ id: "ord_t", status: "in_review", hasBilling: true });
    await reviewOrder(admin, "ord_t", true);
    expect(await entitlements(u.id)).toMatchObject({ plan: "pro" });
    await handleStripeEvent({ type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } });
    expect((await myOrders(u.id))[0].status).toBe("cancelled");
    expect(await entitlements(u.id)).toMatchObject({ plan: "free" });
  });

  it("event boosts mark the event as paid, labelled Sponsored", async () => {
    const admin = await adminId();
    await setFlag(admin, "business_promote", true);
    const { u } = await business();
    const [e] = await (await db()).query("select id from city_events where status = 'published' and coalesce(ends_on, starts_on) >= current_date limit 1");
    const r = await startOrder(u.id, { product: "event_boost", eventId: `https://life-discovery-app.vercel.app/events/${e.id}`, agree: true }, { base: "http://x" });
    expect(r.order).toMatchObject({ eventId: e.id, billing: "once", amountCents: 2500 });
    await reviewOrder(admin, r.order.id, true);
    const [row] = await (await db()).query("select partner, partner_paid from city_events where id = $1", [e.id]);
    expect(row).toMatchObject({ partner: "Corner Studio", partner_paid: true });
  });
});

describe("Lively Picks", () => {
  it("never take a Sponsored position and stay off until switched on", async () => {
    expect(PICK_POSITIONS(30)).toEqual([6, 11, 16, 21, 26]);
    expect(PICK_POSITIONS(30).some((i) => i % 10 === 3)).toBe(false);
    const list = Array.from({ length: 20 }, (_, i) => ({ activity: { id: `a${i}` } }));
    const out = interleavePicks(list, [{ activity: { id: "a15" } }]);
    expect(out[6].activity.id).toBe("a15");
    expect(out.filter((x) => x.activity.id === "a15")).toHaveLength(1);

    const admin = await adminId();
    const feed = await getFeed("guest");
    const target = feed[feed.length - 1].activity.id;
    await addPick(admin, { activityId: `/activity/${target}`, note: "New this month" });
    expect((await withPicks(feed, "guest", "london")).some((r) => r.pick)).toBe(false);
    await setFlag(admin, "lively_picks", true);
    const shown = await withPicks(feed, "guest", "london");
    expect(shown[6]).toMatchObject({ activity: { id: target }, pick: { note: "New this month" } });
    const fan = await signup({ email: "f@test.dev", name: "F", password: "test-pass-1" });
    await expect(addPick(fan.id, { activityId: target })).rejects.toThrow(/Admins only/);
  });
});

describe("first-timer offers", () => {
  it("claim a code once, redeem it once, bill per claim", async () => {
    const admin = await adminId();
    const { u, activityId } = await business();
    const deal = await addDeal(u.id, activityId, { title: "First class free", firstTimer: true });
    expect(deal.firstTimer).toBe(true);
    const member = await signup({ email: "m@test.dev", name: "M", password: "test-pass-1" });
    await expect(claimOffer(member.id, deal.id)).rejects.toThrow(/coming soon/i);
    await setFlag(admin, "first_timer_offers", true);
    await expect(claimOffer(u.id, deal.id)).rejects.toThrow(/own offer/);
    const c = await claimOffer(member.id, deal.id);
    expect(c.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect((await claimOffer(member.id, deal.id)).code).toBe(c.code);
    const plain = await addDeal(u.id, activityId, { title: "2-for-1 Tuesdays" });
    await expect(claimOffer(member.id, plain.id)).rejects.toThrow(/ended/);

    const stranger = await signup({ email: "x@test.dev", name: "X", password: "test-pass-1" });
    await expect(redeemOffer(stranger.id, activityId, c.code)).rejects.toThrow(/not found/);
    expect(await redeemOffer(u.id, activityId, c.code.toLowerCase())).toMatchObject({ alreadyUsed: false });
    expect(await redeemOffer(u.id, activityId, c.code)).toMatchObject({ alreadyUsed: true });
    expect((await listingDeals(u.id, activityId)).find((d) => d.id === deal.id)).toMatchObject({ claims: 1, redeemed: 1 });
    expect((await adminClaimTotals(admin)).rows[0]).toMatchObject({ activityId, claims: 1, redeemed: 1, owedCents: 300 });
  });
});
