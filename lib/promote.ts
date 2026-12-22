// Businesses buying promotion: a Sponsored spot, Lively Pro or an event boost.
// Flow: the business picks a product on its dashboard and accepts the advertiser agreement ->
// Stripe Checkout (or, before Stripe is connected, a request Brenden follows up by hand) ->
// paid orders wait in Admin for a quick content check -> approved orders go live.
// Everything is behind the business_promote switch, which starts OFF.
import { db, newId, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { flagOn } from "./flags";
import { AD_PRODUCTS, AGREEMENT_VERSION, type AdProductId } from "./adProducts";
import { billingPortal, createCheckout, stripeConfigured } from "./stripe";

export interface AdOrder {
  id: string;
  userId: string | null;
  email?: string;
  product: AdProductId;
  activityId: string | null;
  activityTitle?: string;
  eventId: string | null;
  eventTitle?: string;
  interests: string[];
  startsOn: string | null;
  amountCents: number;
  billing: "month" | "once";
  status: "pending_payment" | "requested" | "in_review" | "active" | "rejected" | "cancelled";
  hasBilling: boolean;
  note: string;
  reviewNote: string;
  createdAt: string;
}

const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null);
const toOrder = (r: Record<string, any>): AdOrder => ({
  id: r.id, userId: r.user_id ?? null, email: r.email ?? undefined, product: r.product, activityId: r.activity_id ?? null, activityTitle: r.activity_title ?? undefined,
  eventId: r.event_id ?? null, eventTitle: r.event_title ?? undefined, interests: r.interests ?? [], startsOn: day(r.starts_on), amountCents: Number(r.amount_cents),
  billing: r.billing, status: r.status, hasBilling: !!r.stripe_customer_id, note: r.note ?? "", reviewNote: r.review_note ?? "", createdAt: new Date(r.created_at).toISOString(),
});
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ORDER_SQL = `select o.*, u.email, a.title activity_title, e.title event_title from ad_orders o
  left join users u on u.id = o.user_id left join activities a on a.id = o.activity_id left join city_events e on e.id = o.event_id`;

async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

async function managesListing(tx: Tx, userId: string, activityId: string) {
  const [r] = await tx.query(
    `select a.id from activities a left join businesses b on b.id = a.business_id
      where a.id = $1 and a.status = 'published' and (b.owner_user_id = $2 or a.submitted_by = $2)`,
    [activityId, userId],
  );
  return !!r;
}

/** A business starts buying. Returns Stripe's checkout address, or requested=true when payments aren't connected yet. */
export async function startOrder(
  userId: string,
  input: { product?: string; activityId?: string; eventId?: string; interests?: string[] | string; startsOn?: string; note?: string; agree?: boolean },
  urls: { base: string },
): Promise<{ order: AdOrder; checkoutUrl?: string; requested?: boolean }> {
  if (!(await flagOn("business_promote"))) throw new AppError(403, "Promoting on Lively is coming soon.");
  const product = AD_PRODUCTS[input.product as AdProductId];
  if (!product) throw new AppError(400, "Pick what you'd like to buy.");
  if (!input.agree) throw new AppError(400, "Please read and accept the advertiser agreement.");
  return guarded(async () => {
    const d = await db();
    let activityId: string | null = null;
    let eventId: string | null = null;
    if (product.needs === "listing") {
      activityId = str(input.activityId, 64);
      if (!activityId || !(await managesListing(d, userId, activityId))) throw new AppError(400, "Pick one of your listings. Claim it first if it isn't on your dashboard.");
    }
    if (product.needs === "event") {
      eventId = str(input.eventId, 80).replace(/^.*\/events\//, "").replace(/[?#].*$/, "");
      const [e] = eventId ? await d.query("select id from city_events where id = $1 and status = 'published' and coalesce(ends_on, starts_on) >= current_date", [eventId]) : [];
      if (!e) throw new AppError(400, "Paste the link to your upcoming event on Lively (from What's on). Add it there first if it's missing.");
    }
    const startsOn = DATE.test(str(input.startsOn, 10)) ? str(input.startsOn, 10) : new Date().toISOString().slice(0, 10);
    const interests = (Array.isArray(input.interests) ? input.interests : String(input.interests ?? "").split(","))
      .map((t) => String(t).trim().toLowerCase().slice(0, 40)).filter(Boolean).slice(0, 12);
    const paid = stripeConfigured();
    const [r] = await d.query(
      `insert into ad_orders (id, user_id, product, activity_id, event_id, interests, starts_on, amount_cents, billing, status, agreement_version, note, created_at, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) returning *`,
      [newId("ord"), userId, product.id, activityId, eventId, JSON.stringify(interests), startsOn, product.priceCents, product.billing, paid ? "pending_payment" : "requested", AGREEMENT_VERSION, str(input.note, 400), now()],
    );
    const order = toOrder(r);
    if (!paid) return { order, requested: true };
    const [u] = await d.query("select email from users where id = $1", [userId]);
    const s = await createCheckout({
      orderId: order.id, name: product.name, amountCents: product.priceCents, billing: product.billing, email: u?.email,
      successUrl: `${urls.base}/business?paid=${order.id}`, cancelUrl: `${urls.base}/business?cancelled=${order.id}`,
    });
    await d.query("update ad_orders set stripe_session_id = $2 where id = $1", [order.id, s.id]);
    return { order, checkoutUrl: s.url };
  });
}

export async function myOrders(userId: string): Promise<AdOrder[]> {
  try {
    return (await (await db()).query(`${ORDER_SQL} where o.user_id = $1 and o.status <> 'pending_payment' order by o.created_at desc limit 30`, [userId])).map(toOrder);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Stripe's page to see receipts, change the card or cancel. */
export async function myBillingPortal(userId: string, returnUrl: string): Promise<string> {
  const [r] = await (await db()).query("select stripe_customer_id from ad_orders where user_id = $1 and stripe_customer_id is not null order by created_at desc limit 1", [userId]);
  if (!r) throw new AppError(404, "No payments yet.");
  return billingPortal(r.stripe_customer_id, returnUrl);
}

// ---------- Stripe webhooks ----------

/** Handle a verified Stripe event. Unknown events are ignored. Safe to receive twice. */
export async function handleStripeEvent(event: { type?: string; data?: { object?: Record<string, any> } }) {
  const o = event.data?.object ?? {};
  const d = await db();
  if (event.type === "checkout.session.completed") {
    const orderId = o.metadata?.order_id ?? o.client_reference_id;
    if (!orderId) return;
    await d.query(
      `update ad_orders set status = 'in_review', stripe_customer_id = coalesce($2, stripe_customer_id), stripe_subscription_id = coalesce($3, stripe_subscription_id), updated_at = now()
        where id = $1 and status = 'pending_payment'`,
      [orderId, o.customer ?? null, o.subscription ?? null],
    );
  } else if (event.type === "customer.subscription.deleted") {
    const [ord] = await d.query("select * from ad_orders where stripe_subscription_id = $1", [o.id]);
    if (ord) await cancelOrder(d, ord);
  }
}

async function cancelOrder(tx: Tx, ord: Record<string, any>) {
  await tx.query("update ad_orders set status = 'cancelled', updated_at = now() where id = $1", [ord.id]);
  if (ord.placement_id) await tx.query("update placements set status = 'ended' where id = $1", [ord.placement_id]);
  if (ord.product === "pro" && ord.user_id) await tx.query("update business_subscriptions set status = 'cancelled', updated_at = now() where user_id = $1 and stripe_subscription_id = $2", [ord.user_id, ord.stripe_subscription_id]);
}

// ---------- admin review ----------

async function requireAdmin(userId: string) {
  const [u] = await (await db()).query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

export async function adminOrders(adminId: string): Promise<{ available: boolean; orders: AdOrder[] }> {
  await requireAdmin(adminId);
  try {
    const rows = await (await db()).query(`${ORDER_SQL} where o.status <> 'pending_payment' order by (o.status in ('in_review','requested')) desc, o.created_at desc limit 100`);
    return { available: true, orders: rows.map(toOrder) };
  } catch (e) {
    if (missingTable(e)) return { available: false, orders: [] };
    throw e;
  }
}

const plusDays = (date: string, n: number) => new Date(new Date(date + "T12:00:00Z").getTime() + n * 86400_000).toISOString().slice(0, 10);

/**
 * Approve (go live) or reject a paid or requested order. Approving a "requested" order (no Stripe yet)
 * means Brenden was paid another way, e.g. a Payment Link. Rejecting a paid order needs a refund in Stripe.
 */
export async function reviewOrder(adminId: string, orderId: string, approve: boolean, note = ""): Promise<AdOrder> {
  await requireAdmin(adminId);
  const d = await db();
  return d.transaction(async (tx) => {
    const [ord] = await tx.query("select * from ad_orders where id = $1 for update", [orderId]);
    if (!ord) throw new AppError(404, "Order not found.");
    if (!["in_review", "requested"].includes(ord.status)) throw new AppError(400, "This order has already been handled.");
    if (!approve) {
      await tx.query("update ad_orders set status = 'rejected', review_note = $2, updated_at = now() where id = $1", [orderId, str(note, 400)]);
    } else {
      let placementId: string | null = null;
      const startsOn = day(ord.starts_on) ?? new Date().toISOString().slice(0, 10);
      if (ord.product === "sponsored") {
        const [a] = await tx.query("select title from activities where id = $1", [ord.activity_id]);
        placementId = newId("plc");
        // Monthly: runs until the subscription is cancelled (Stripe tells us); a year is the outer limit.
        await tx.query(
          `insert into placements (id, activity_id, owner_user_id, advertiser, label, surfaces, interests, starts_on, ends_on, status, fee_cents, notes, created_by, created_at)
           values ($1,$2,$3,$4,'Sponsored','["home","explore"]',$5,$6,$7,'active',$8,$9,$10,$11)`,
          [placementId, ord.activity_id, ord.user_id, a?.title ?? "", JSON.stringify(ord.interests ?? []), startsOn, plusDays(startsOn, 365), ord.amount_cents, `Order ${ord.id}`, adminId, now()],
        );
      } else if (ord.product === "pro") {
        await tx.query(
          `insert into business_subscriptions (user_id, plan, status, started_at, note, granted_by, stripe_customer_id, stripe_subscription_id, updated_at)
           values ($1,'pro','active',$2,$3,$4,$5,$6,$2)
           on conflict (user_id) do update set plan = 'pro', status = 'active', ends_at = null, note = excluded.note, stripe_customer_id = excluded.stripe_customer_id, stripe_subscription_id = excluded.stripe_subscription_id, updated_at = excluded.updated_at`,
          [ord.user_id, now(), `Order ${ord.id}`, adminId, ord.stripe_customer_id, ord.stripe_subscription_id],
        );
      } else if (ord.product === "event_boost") {
        const [u] = await tx.query("select name from users where id = $1", [ord.user_id]);
        await tx.query("update city_events set partner = $2, partner_paid = true, partner_until = coalesce(ends_on, starts_on), updated_at = now() where id = $1", [ord.event_id, u?.name ?? "Sponsor"]);
      }
      await tx.query("update ad_orders set status = 'active', placement_id = $2, review_note = $3, updated_at = now() where id = $1", [orderId, placementId, str(note, 400)]);
    }
    const [r] = await tx.query(`${ORDER_SQL} where o.id = $1`, [orderId]);
    return toOrder(r);
  });
}

/** Admin ends an active order (e.g. the business stopped paying outside Stripe). */
export async function endOrder(adminId: string, orderId: string) {
  await requireAdmin(adminId);
  const d = await db();
  const [ord] = await d.query("select * from ad_orders where id = $1", [orderId]);
  if (!ord) throw new AppError(404, "Order not found.");
  await cancelOrder(d, ord);
}
