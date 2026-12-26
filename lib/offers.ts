// First-timer offers: a business marks a deal as "for first-timers". A member taps "Claim" on the
// listing and gets a short code to show at the counter; the business types the code into its
// dashboard when the person comes in. Lively bills the business a small fee per claim
// (OFFER_CLAIM_CENTS) at the end of the month, by hand or by invoice. One claim per person per deal.
// Behind the first_timer_offers switch, which starts OFF.
import { TODAY_SQL } from "./dates";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { flagOn } from "./flags";
import { ownsListing } from "./business";
import { OFFER_CLAIM_CENTS } from "./adProducts";

// No 0/O or 1/I/L, so codes can be read out loud.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function offerCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

export interface OfferClaim { dealId: string; code: string; createdAt: string; redeemedAt: string | null }
const toClaim = (r: Record<string, any>): OfferClaim => ({ dealId: r.deal_id, code: r.code, createdAt: new Date(r.created_at).toISOString(), redeemedAt: r.redeemed_at ? new Date(r.redeemed_at).toISOString() : null });

/** A member claims a first-timer offer. Claiming twice returns the same code. */
export async function claimOffer(userId: string, dealId: string): Promise<OfferClaim> {
  if (!(await flagOn("first_timer_offers"))) throw new AppError(403, "First-timer offers are coming soon.");
  return guarded(async () => {
    const d = await db();
    const [deal] = await d.query(
      `select b.*, a.business_id from business_deals b join activities a on a.id = b.activity_id where b.id = $1 and b.status = 'published' and (b.ends_on is null or b.ends_on >= ${TODAY_SQL})`,
      [dealId],
    );
    if (!deal?.first_timer) throw new AppError(404, "This offer has ended.");
    if (await ownsListing(d, userId, deal.activity_id)) throw new AppError(400, "You can't claim your own offer.");
    const [have] = await d.query("select * from offer_claims where deal_id = $1 and user_id = $2", [dealId, userId]);
    if (have) return toClaim(have);
    for (let i = 0; i < 5; i++) {
      const code = offerCode();
      const [taken] = await d.query("select 1 from offer_claims c join business_deals b on b.id = c.deal_id where b.activity_id = $1 and c.code = $2", [deal.activity_id, code]);
      if (taken) continue;
      const [r] = await d.query(
        "insert into offer_claims (id, deal_id, user_id, code, created_at) values ($1,$2,$3,$4,$5) on conflict (deal_id, user_id) do nothing returning *",
        [newId("clm"), dealId, userId, code, now()],
      );
      if (r) return toClaim(r);
      const [again] = await d.query("select * from offer_claims where deal_id = $1 and user_id = $2", [dealId, userId]);
      if (again) return toClaim(again);
    }
    throw new AppError(500, "Couldn't make a code. Try again.");
  });
}

/** The member's claims for a listing's deals, so the page can show their code again. */
export async function myClaims(userId: string, dealIds: string[]): Promise<Record<string, OfferClaim>> {
  if (!dealIds.length) return {};
  try {
    const rows = await (await db()).query("select * from offer_claims where user_id = $1 and deal_id = any($2::text[])", [userId, dealIds]);
    return Object.fromEntries(rows.map((r) => [r.deal_id, toClaim(r)]));
  } catch (e) {
    if (missingTable(e)) return {};
    throw e;
  }
}

/** The business types in a code when the person shows up. */
export async function redeemOffer(userId: string, activityId: string, rawCode: string): Promise<{ title: string; alreadyUsed: boolean }> {
  const code = String(rawCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 6) throw new AppError(400, "Codes are 6 letters and numbers.");
  return guarded(async () => {
    const d = await db();
    if (!(await ownsListing(d, userId, activityId))) throw new AppError(404, "Listing not found.");
    const [c] = await d.query(
      "select c.id, c.redeemed_at, b.title from offer_claims c join business_deals b on b.id = c.deal_id where b.activity_id = $1 and c.code = $2",
      [activityId, code],
    );
    if (!c) throw new AppError(404, "No offer with that code for this listing.");
    if (c.redeemed_at) return { title: c.title, alreadyUsed: true };
    await d.query("update offer_claims set redeemed_at = now() where id = $1", [c.id]);
    return { title: c.title, alreadyUsed: false };
  });
}

/** Admin: claims per business per month, for billing. */
export async function adminClaimTotals(adminId: string): Promise<{ available: boolean; rows: { month: string; business: string; activityId: string; claims: number; redeemed: number; owedCents: number }[] }> {
  const [u] = await (await db()).query("select role from users where id = $1", [adminId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
  try {
    const rows = await (await db()).query(
      `select to_char(c.created_at, 'YYYY-MM') as month, a.id activity_id, a.title, count(*)::int claims, count(c.redeemed_at)::int redeemed
         from offer_claims c join business_deals b on b.id = c.deal_id join activities a on a.id = b.activity_id
        group by 1, 2, 3 order by 1 desc, 4 desc limit 200`,
    );
    return { available: true, rows: rows.map((r) => ({ month: r.month, business: r.title, activityId: r.activity_id, claims: r.claims, redeemed: r.redeemed, owedCents: r.claims * OFFER_CLAIM_CENTS })) };
  } catch (e) {
    if (missingTable(e)) return { available: false, rows: [] };
    throw e;
  }
}
