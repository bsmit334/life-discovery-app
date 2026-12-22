import { NextResponse } from "next/server";
import { verifyWebhook } from "@/lib/stripe";
import { handleStripeEvent } from "@/lib/promote";

export const dynamic = "force-dynamic";

// Stripe tells us when a checkout is paid or a subscription ends. The signature is checked against
// STRIPE_WEBHOOK_SECRET before anything is trusted. Without the secret, every call is refused.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Payments are not connected." }, { status: 503 });
  const raw = await req.text();
  if (!verifyWebhook(raw, req.headers.get("stripe-signature"), secret)) return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  try {
    await handleStripeEvent(JSON.parse(raw));
  } catch (e) {
    console.error("stripe webhook", e);
    return NextResponse.json({ error: "Not handled." }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
