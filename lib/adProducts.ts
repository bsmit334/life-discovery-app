// What businesses can buy, and the founding (pilot) prices in Canadian cents. Client-safe.
// Prices are Brenden's call: change them here. Nothing is charged until Stripe is connected
// (STRIPE_SECRET_KEY) and the business_promote switch is on.
export type AdProductId = "sponsored" | "pro" | "event_boost";

export interface AdProduct {
  id: AdProductId;
  name: string;
  priceCents: number;
  billing: "month" | "once";
  blurb: string;
  needs: "listing" | "event" | "none";
}

export const AD_PRODUCTS: Record<AdProductId, AdProduct> = {
  sponsored: {
    id: "sponsored", name: "Sponsored spot", priceCents: 9900, billing: "month", needs: "listing",
    blurb: "A card labelled Sponsored in Home, Explore and Reels, shown only to people into what you do. At most 1 card in 10.",
  },
  pro: {
    id: "pro", name: "Lively Pro", priceCents: 3900, billing: "month", needs: "none",
    blurb: "Day-by-day stats, your deals promoted in Home and Explore, one event boost a month and priority help.",
  },
  event_boost: {
    id: "event_boost", name: "Event boost", priceCents: 2500, billing: "once", needs: "event",
    blurb: "Your event in the Sponsored row of What's on and in Home for matching people, until the event day.",
  },
};

/** Per claimed first-timer offer, billed monthly. */
export const OFFER_CLAIM_CENTS = 300;
/** Bump when the advertiser agreement changes; orders record which version was accepted. */
export const AGREEMENT_VERSION = "2026-12-22";

export const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
export const priceLabel = (p: AdProduct) => `${money(p.priceCents)}${p.billing === "month" ? " a month" : ""}`;
