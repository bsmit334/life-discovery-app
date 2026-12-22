import { api } from "@/lib/session";
import { myBillingPortal } from "@/lib/promote";
import { siteUrl } from "@/lib/siteUrl";

// Stripe's own page for receipts, changing the card or cancelling.
export const POST = api(async (u) => ({ url: await myBillingPortal(u.id, `${siteUrl()}/business`) }));
