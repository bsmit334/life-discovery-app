// Stripe, called over its REST API (no SDK). Nothing here runs until Brenden adds
// STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in Vercel. Cards are typed on Stripe's own page,
// so card numbers never touch Lively.
import crypto from "node:crypto";
import { AppError } from "./errors";

export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;

/** Flatten {a:{b:1}} into Stripe's form encoding: a[b]=1. */
export function formEncode(obj: Record<string, unknown>, prefix = ""): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => out.push(...(typeof item === "object" ? formEncode(item as Record<string, unknown>, `${key}[${i}]`) : [`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(item))}`])));
    else if (typeof v === "object") out.push(...formEncode(v as Record<string, unknown>, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

async function stripePost<T = Record<string, any>>(path: string, body: Record<string, unknown>): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new AppError(503, "Payments aren't switched on yet.");
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/x-www-form-urlencoded" },
    body: formEncode(body).join("&"),
  });
  const json = (await res.json().catch(() => ({}))) as any;
  if (!res.ok) {
    console.error("stripe error", json?.error?.message);
    throw new AppError(502, "The payment page couldn't be opened. Try again in a minute.");
  }
  return json as T;
}

/** A Stripe-hosted checkout page for one order. Monthly products become subscriptions. */
export async function createCheckout(input: {
  orderId: string; name: string; amountCents: number; billing: "month" | "once"; email?: string; successUrl: string; cancelUrl: string;
}): Promise<{ id: string; url: string }> {
  const line = {
    quantity: 1,
    price_data: { currency: "cad", unit_amount: input.amountCents, product_data: { name: input.name }, ...(input.billing === "month" ? { recurring: { interval: "month" } } : {}) },
  };
  const s = await stripePost<{ id: string; url: string }>("checkout/sessions", {
    mode: input.billing === "month" ? "subscription" : "payment",
    line_items: [line],
    client_reference_id: input.orderId,
    metadata: { order_id: input.orderId },
    ...(input.billing === "month" ? { subscription_data: { metadata: { order_id: input.orderId } } } : { customer_creation: "always" }),
    customer_email: input.email,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
  });
  return { id: s.id, url: s.url };
}

/** Stripe's own page for receipts, card changes and cancelling. */
export async function billingPortal(customerId: string, returnUrl: string): Promise<string> {
  const s = await stripePost<{ url: string }>("billing_portal/sessions", { customer: customerId, return_url: returnUrl });
  return s.url;
}

/**
 * Check a webhook really came from Stripe: header "t=<time>,v1=<hmac>", HMAC-SHA256 of "<t>.<body>"
 * with the webhook secret, and no older than 5 minutes.
 */
export function verifyWebhook(body: string, header: string | null, secret = process.env.STRIPE_WEBHOOK_SECRET, now = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=", 2) as [string, string]).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), v]));
  const sigs = header.split(",").filter((p) => p.trim().startsWith("v1=")).map((p) => p.trim().slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(now / 1000 - t) > 300) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
  return sigs.some((s) => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}
