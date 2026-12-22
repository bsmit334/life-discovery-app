// Business dashboard: claim a listing, post deals, add clips, and see how the listing is doing.
// Claims are checked by an admin before anything changes, so nobody can take over a place that
// isn't theirs. Stats are totals only (views, saves, plans, link taps): a business never sees
// who looked at their listing.
import { db, newId, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { notify } from "./notifications";
import { toActivity } from "./repo";
import type { Activity } from "./types";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const https = (v: unknown) => (typeof v === "string" && /^https:\/\/[^\s]+$/.test(v.trim()) ? v.trim().slice(0, 500) : null);
const dateOnly = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : undefined);

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

async function requireAdmin(tx: Tx, userId: string) {
  const [u] = await tx.query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

/** Listings this person manages: ones they claimed (approved) and ones they submitted themselves. */
export async function ownsListing(tx: Tx, userId: string, activityId: string): Promise<boolean> {
  const [r] = await tx.query(
    `select 1 from activities a left join businesses b on b.id = a.business_id
      where a.id = $1 and (b.owner_user_id = $2 or a.submitted_by = $2)`,
    [activityId, userId],
  );
  return !!r;
}

export async function myListings(userId: string): Promise<Activity[]> {
  const rows = await (await db()).query(
    `select a.* from activities a left join businesses b on b.id = a.business_id
      where b.owner_user_id = $1 or a.submitted_by = $1 order by a.title`,
    [userId],
  );
  return rows.map(toActivity);
}

// ---------- claims ----------

export interface Claim {
  id: string;
  activityId: string;
  activityTitle?: string;
  activityWebsite?: string;
  userId: string;
  username?: string;
  email?: string;
  businessName: string;
  roleTitle: string;
  contactEmail: string;
  phone: string;
  note: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}
const toClaim = (r: Record<string, any>): Claim => ({
  id: r.id, activityId: r.activity_id, activityTitle: r.activity_title ?? undefined, activityWebsite: r.activity_website ?? undefined, userId: r.user_id,
  username: r.username ?? undefined, email: r.email ?? undefined, businessName: r.business_name, roleTitle: r.role_title, contactEmail: r.contact_email,
  phone: r.phone, note: r.note, status: r.status, createdAt: new Date(r.created_at).toISOString(),
  ...(r.first_timer ? { firstTimer: true } : {}), ...(r.claims != null ? { claims: Number(r.claims), redeemed: Number(r.redeemed ?? 0) } : {}),
});

/** Places anyone can claim: real listings that nobody manages yet. */
export async function claimableSearch(q: string, limit = 20): Promise<{ id: string; title: string; address?: string }[]> {
  const term = q.trim();
  if (term.length < 2) return [];
  const like = `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  const rows = await (await db()).query(
    `select a.id, a.title, a.address from activities a left join businesses b on b.id = a.business_id
      where a.status = 'published' and a.address is not null and b.owner_user_id is null and (a.title ilike $1 or a.address ilike $1)
      order by (a.title ilike $2) desc, a.title limit $3`,
    [like, `${term}%`, limit],
  );
  return rows.map((r) => ({ id: r.id, title: r.title, address: r.address ?? undefined }));
}

export async function claimListing(
  userId: string,
  input: { activityId: string; businessName?: string; roleTitle?: string; contactEmail?: string; phone?: string; note?: string; confirm?: boolean },
): Promise<Claim> {
  if (!input.confirm) throw new AppError(400, "Please confirm you work for or own this business.");
  const businessName = text(input.businessName, 80);
  const contactEmail = text(input.contactEmail, 120);
  if (!businessName) throw new AppError(400, "Add the business name.");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contactEmail)) throw new AppError(400, "Add a contact email we can reach you at.");
  return guard(async () => {
    const d = await db();
    return d.transaction(async (tx) => {
      const [a] = await tx.query(
        "select a.id, b.owner_user_id from activities a left join businesses b on b.id = a.business_id where a.id = $1 and a.status = 'published'",
        [input.activityId],
      );
      if (!a) throw new AppError(404, "Listing not found.");
      if (a.owner_user_id) throw new AppError(400, a.owner_user_id === userId ? "You already manage this listing." : "This listing is already managed by its business. Contact us if that's wrong.");
      if ((await tx.query("select 1 from listing_claims where activity_id = $1 and user_id = $2 and status = 'pending'", [a.id, userId])).length) {
        throw new AppError(400, "You've already asked to claim this listing. We'll be in touch.");
      }
      const [r] = await tx.query(
        `insert into listing_claims (id, activity_id, user_id, business_name, role_title, contact_email, phone, note, status, created_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9) returning *`,
        [newId("clm"), a.id, userId, businessName, text(input.roleTitle, 60), contactEmail, text(input.phone, 30), text(input.note, 600), now()],
      );
      return toClaim(r);
    });
  });
}

export async function myClaims(userId: string): Promise<Claim[]> {
  try {
    const rows = await (await db()).query(
      "select c.*, a.title as activity_title from listing_claims c join activities a on a.id = c.activity_id where c.user_id = $1 order by c.created_at desc",
      [userId],
    );
    return rows.map(toClaim);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

export async function adminClaims(adminId: string): Promise<Claim[] | null> {
  try {
    const d = await db();
    await requireAdmin(d, adminId);
    const rows = await d.query(
      `select c.*, a.title as activity_title, a.website as activity_website, u.username, u.email
         from listing_claims c join activities a on a.id = c.activity_id join users u on u.id = c.user_id
        where c.status = 'pending' order by c.created_at limit 200`,
    );
    return rows.map(toClaim);
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

/** Approving hands the listing to the claimant's business (created if needed) and makes their account a business account. */
export async function adminReviewClaim(adminId: string, claimId: string, approve: boolean) {
  const out = await guard(() =>
    db().then((d) =>
      d.transaction(async (tx) => {
        await requireAdmin(tx, adminId);
        const [c] = await tx.query("select c.*, a.title from listing_claims c join activities a on a.id = c.activity_id where c.id = $1 and c.status = 'pending'", [claimId]);
        if (!c) throw new AppError(404, "Claim not found.");
        await tx.query("update listing_claims set status = $2, reviewed_at = $3 where id = $1", [claimId, approve ? "approved" : "rejected", now()]);
        if (approve) {
          let [b] = await tx.query("select id from businesses where owner_user_id = $1 and name = $2", [c.user_id, c.business_name]);
          if (!b) {
            b = { id: newId("biz") };
            await tx.query("insert into businesses (id, name, contact_email, website, owner_user_id, created_at) values ($1,$2,$3,null,$4,$5)", [b.id, c.business_name, c.contact_email, c.user_id, now()]);
          }
          await tx.query("update activities set business_id = $2 where id = $1", [c.activity_id, b.id]);
          await tx.query("update users set account_type = 'business' where id = $1", [c.user_id]);
          // Anyone else waiting on the same listing is turned down.
          await tx.query("update listing_claims set status = 'rejected', reviewed_at = $2 where activity_id = $1 and status = 'pending'", [c.activity_id, now()]);
        }
        return c;
      }),
    ),
  );
  await notify(out.user_id, {
    kind: "claim",
    title: approve ? `You now manage ${out.title} on Lively` : `We couldn't confirm your claim for ${out.title}`,
    body: approve ? "Add deals and clips, and see how your listing is doing, from your business dashboard." : "If you do run this business, reply from an email at your business's website domain and we'll take another look.",
    url: "/business",
    dedupe: `claim:${claimId}`,
  });
}

// ---------- deals ----------

export interface Deal { id: string; activityId: string; title: string; detail: string; url?: string; endsOn?: string; status: "published" | "hidden"; createdAt: string; firstTimer?: boolean; claims?: number; redeemed?: number }
const toDeal = (r: Record<string, any>): Deal => ({
  id: r.id, activityId: r.activity_id, title: r.title, detail: r.detail, url: r.url ?? undefined, endsOn: dateOnly(r.ends_on), status: r.status, createdAt: new Date(r.created_at).toISOString(),
  ...(r.first_timer ? { firstTimer: true } : {}), ...(r.claims != null ? { claims: Number(r.claims), redeemed: Number(r.redeemed ?? 0) } : {}),
});

export async function addDeal(userId: string, activityId: string, input: { title?: string; detail?: string; url?: string; endsOn?: string; firstTimer?: boolean }): Promise<Deal> {
  const title = text(input.title, 80);
  if (!title) throw new AppError(400, "Name the deal, e.g. 2-for-1 beginner class on Tuesdays.");
  const endsOn = typeof input.endsOn === "string" && DATE.test(input.endsOn) ? input.endsOn : null;
  return guard(async () => {
    const d = await db();
    if (!(await ownsListing(d, userId, activityId))) throw new AppError(403, "You can only post deals for listings you manage.");
    const [{ n }] = await d.query("select count(*)::int as n from business_deals where activity_id = $1 and status = 'published' and (ends_on is null or ends_on >= current_date)", [activityId]);
    if (n >= 5) throw new AppError(400, "You can have up to 5 live deals per listing. End one first.");
    const id = newId("deal");
    const [r] = await d.query(
      "insert into business_deals (id, activity_id, user_id, title, detail, url, ends_on, status, created_at) values ($1,$2,$3,$4,$5,$6,$7,'published',$8) returning *",
      [id, activityId, userId, title, text(input.detail, 400), https(input.url), endsOn, now()],
    );
    // First-timer offers (claim codes) need migration 026; before it, the deal is simply a normal deal.
    if (input.firstTimer) {
      try {
        const [f] = await d.query("update business_deals set first_timer = true where id = $1 returning *", [id]);
        if (f) return toDeal(f);
      } catch (e) {
        if (!missingTable(e) && !/column/i.test(String((e as Error).message))) throw e;
      }
    }
    return toDeal(r);
  });
}

export async function endDeal(userId: string, dealId: string) {
  await guard(async () => {
    const d = await db();
    const [r] = await d.query("select activity_id from business_deals where id = $1", [dealId]);
    if (!r || !(await ownsListing(d, userId, r.activity_id))) throw new AppError(404, "Deal not found.");
    await d.query("delete from business_deals where id = $1", [dealId]);
  });
}

/** Live deals for an activity page. Empty (not an error) before the tables exist. */
export async function liveDeals(activityId: string): Promise<Deal[]> {
  try {
    const rows = await (await db()).query(
      "select * from business_deals where activity_id = $1 and status = 'published' and (ends_on is null or ends_on >= current_date) order by created_at desc limit 5",
      [activityId],
    );
    return rows.map(toDeal);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

export async function listingDeals(userId: string, activityId: string): Promise<Deal[]> {
  const d = await db();
  if (!(await ownsListing(d, userId, activityId))) throw new AppError(404, "Listing not found.");
  try {
    try {
      return (await d.query(
        `select b.*, (select count(*) from offer_claims c where c.deal_id = b.id) claims, (select count(*) from offer_claims c where c.deal_id = b.id and c.redeemed_at is not null) redeemed
           from business_deals b where b.activity_id = $1 order by b.created_at desc limit 30`,
        [activityId],
      )).map(toDeal);
    } catch (e) {
      if (!missingTable(e)) throw e;
    }
    return (await d.query("select * from business_deals where activity_id = $1 order by created_at desc limit 30", [activityId])).map(toDeal);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

// ---------- stats ----------

export interface ListingStats { views7: number; views30: number; saves30: number; plans30: number; taps30: number; posts: number; likes: number }

/** Totals for a listing the person manages. Never who: only counts. */
export async function listingStats(userId: string, activityId: string): Promise<ListingStats> {
  const d = await db();
  if (!(await ownsListing(d, userId, activityId))) throw new AppError(404, "Listing not found.");
  const count = async (sql: string) => {
    try {
      return Number((await d.query(sql, [activityId]))[0]?.n ?? 0);
    } catch (e) {
      if (missingTable(e)) return 0;
      throw e;
    }
  };
  const ev = (type: string, days: number) => `select count(*)::int n from events where activity_id = $1 and type = '${type}' and created_at > now() - interval '${days} days'`;
  return {
    views7: await count(ev("view", 7)),
    views30: await count(ev("view", 30)),
    saves30: await count(ev("save", 30)),
    plans30: await count(ev("plan", 30)),
    taps30: await count(ev("outbound", 30)),
    posts: await count("select count(*)::int n from posts where activity_id = $1 and status = 'published' and not archived"),
    likes: await count("select count(*)::int n from post_likes l join posts p on p.id = l.post_id where p.activity_id = $1"),
  };
}

/** Is this listing managed by a business? (For the "Is this your business?" link.) */
export async function listingManaged(activityId: string): Promise<boolean> {
  const [r] = await (await db()).query("select b.owner_user_id from activities a left join businesses b on b.id = a.business_id where a.id = $1", [activityId]);
  return !!r?.owner_user_id;
}
