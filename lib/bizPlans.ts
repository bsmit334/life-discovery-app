// Business plans. The free dashboard stays free. "Pro" adds deeper stats, deal promotion and
// event boosts. Built but switched OFF (business_pro) and there is no billing: no payment
// provider is connected, nobody can be charged. Until billing exists, an admin can give a
// business Pro by hand (status "comp") to test it.
import { TODAY_SQL } from "./dates";
import { db, now } from "./db";
import { AppError, missingTable } from "./errors";
import { flagOn } from "./flags";
import { ownsListing } from "./business";

export type PlanId = "free" | "pro";
export interface PlanDef {
  id: PlanId;
  name: string;
  /** Placeholder price in cents (CAD) per month. Not charged anywhere yet. */
  priceCents: number;
  features: string[];
  /** Event boosts included each month (a featured spot for an event or opening). */
  boostsPerMonth: number;
  statsDays: number;
}

export const PLANS: Record<PlanId, PlanDef> = {
  free: {
    id: "free", name: "Free", priceCents: 0, boostsPerMonth: 0, statsDays: 30,
    features: ["Claim and update your listing", "Post deals and short clips", "30-day totals: views, saves, plans and link taps"],
  },
  pro: {
    id: "pro", name: "Pro", priceCents: 3900, boostsPerMonth: 1, statsDays: 90,
    features: [
      "Deeper stats: day-by-day views, saves, plans and link taps for 90 days",
      "Deal promotion: your live deals show in Home and Explore for people who like what you do",
      "One event boost a month: a labelled Featured spot for an event or opening",
      "Priority help from the Lively team",
    ],
  },
};

export interface Entitlements {
  /** Is the Pro plan switched on in the app at all? */
  launched: boolean;
  plan: PlanId;
  status: string | null;
  deeperStats: boolean;
  dealPromotion: boolean;
  boostsPerMonth: number;
  statsDays: number;
}

/** What this business account can use. Everyone is Free while Pro is switched off. */
export async function entitlements(userId: string): Promise<Entitlements> {
  const launched = await flagOn("business_pro");
  let plan: PlanId = "free";
  let status: string | null = null;
  if (launched) {
    try {
      const [r] = await (await db()).query("select plan, status, ends_at from business_subscriptions where user_id = $1", [userId]);
      const live = r && r.status !== "cancelled" && (!r.ends_at || new Date(r.ends_at) > new Date());
      if (live && r.plan === "pro") plan = "pro";
      status = r?.status ?? null;
    } catch (e) {
      if (!missingTable(e)) throw e;
    }
  }
  const def = PLANS[plan];
  return { launched, plan, status, deeperStats: plan === "pro", dealPromotion: plan === "pro", boostsPerMonth: def.boostsPerMonth, statsDays: def.statsDays };
}

export interface DailyStats { day: string; views: number; saves: number; plans: number; taps: number }

/** Pro: day-by-day numbers for one listing. Totals only, never who. */
export async function proStats(userId: string, activityId: string): Promise<DailyStats[]> {
  const ent = await entitlements(userId);
  if (!ent.deeperStats) throw new AppError(403, "Deeper stats come with Pro, which is coming soon.");
  const d = await db();
  if (!(await ownsListing(d, userId, activityId))) throw new AppError(404, "Listing not found.");
  const rows = await d.query(
    `select to_char(created_at::date, 'YYYY-MM-DD') day,
            count(*) filter (where type = 'view')::int views, count(*) filter (where type = 'save')::int saves,
            count(*) filter (where type = 'plan')::int plans, count(*) filter (where type = 'outbound')::int taps
       from events where activity_id = $1 and created_at > now() - make_interval(days => $2::int)
      group by 1 order by 1`,
    [activityId, ent.statsDays],
  );
  return rows.map((r) => ({ day: r.day, views: Number(r.views), saves: Number(r.saves), plans: Number(r.plans), taps: Number(r.taps) }));
}

/** Pro: live deals from Pro businesses, for a "Deals near you" strip. Empty while Pro is off. */
export async function promotedDeals(limit = 8): Promise<{ id: string; activityId: string; title: string; detail: string; url: string | null }[]> {
  if (!(await flagOn("business_pro"))) return [];
  try {
    const rows = await (await db()).query(
      `select bd.* from business_deals bd join business_subscriptions s on s.user_id = bd.user_id
        where s.plan = 'pro' and s.status <> 'cancelled' and (s.ends_at is null or s.ends_at > now())
          and bd.status = 'published' and (bd.ends_on is null or bd.ends_on >= ${TODAY_SQL})
        order by bd.created_at desc limit $1`,
      [limit],
    );
    return rows.map((r) => ({ id: r.id, activityId: r.activity_id, title: r.title, detail: r.detail, url: r.url ?? null }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Admin: give or take away Pro by hand (no billing yet). */
export async function adminSetPlan(adminId: string, input: { userId?: string; email?: string; plan?: string; months?: number; note?: string }) {
  const d = await db();
  const [me] = await d.query("select role from users where id = $1", [adminId]);
  if (me?.role !== "admin") throw new AppError(403, "Admins only.");
  const plan = input.plan === "pro" ? "pro" : "free";
  const [u] = input.userId
    ? await d.query("select id, email from users where id = $1", [input.userId])
    : await d.query("select id, email from users where lower(email) = lower($1)", [String(input.email ?? "").trim()]);
  if (!u) throw new AppError(404, "No account with that email.");
  const months = Math.max(0, Math.min(24, Number(input.months) || 0));
  const ends = months ? new Date(Date.now() + months * 30 * 86400_000).toISOString() : null;
  await d.query(
    `insert into business_subscriptions (user_id, plan, status, started_at, ends_at, note, granted_by, updated_at)
     values ($1,$2,'comp',$3,$4,$5,$6,$3)
     on conflict (user_id) do update set plan = excluded.plan, status = excluded.status, ends_at = excluded.ends_at, note = excluded.note, granted_by = excluded.granted_by, updated_at = excluded.updated_at`,
    [u.id, plan, now(), ends, String(input.note ?? "").slice(0, 200), adminId],
  );
  return adminSubscriptions(adminId);
}

export async function adminSubscriptions(adminId: string): Promise<{ available: boolean; subs: { userId: string; email: string; plan: PlanId; status: string; endsAt: string | null }[] }> {
  const d = await db();
  const [me] = await d.query("select role from users where id = $1", [adminId]);
  if (me?.role !== "admin") throw new AppError(403, "Admins only.");
  try {
    const rows = await d.query("select s.*, u.email from business_subscriptions s join users u on u.id = s.user_id order by s.updated_at desc limit 100");
    return { available: true, subs: rows.map((r) => ({ userId: r.user_id, email: r.email, plan: r.plan, status: r.status, endsAt: r.ends_at ? new Date(r.ends_at).toISOString() : null })) };
  } catch (e) {
    if (missingTable(e)) return { available: false, subs: [] };
    throw e;
  }
}
