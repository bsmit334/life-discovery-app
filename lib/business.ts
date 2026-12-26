// Business dashboard: claim a listing, post deals, add clips, and see how the listing is doing.
// Claims need proof and an admin's OK before anything changes, so nobody can take over a place that
// isn't theirs. Once approved, the account shows on the location as its official account. Stats are totals only (views, saves, plans, link taps): a business never sees
// who looked at their listing.
import { TODAY_SQL } from "./dates";
import crypto from "node:crypto";
import { db, newId, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { notify } from "./notifications";
import { limit } from "./rateLimit";
import { toActivity, toProfile } from "./repo";
import type { Activity, Profile } from "./types";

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

/** Listings this person manages: ones whose business is theirs, by an approved claim or because they submitted
 * the business themselves. Adding a place as a member doesn't count: that isn't running it. */
export async function ownsListing(tx: Tx, userId: string, activityId: string): Promise<boolean> {
  const [r] = await tx.query("select 1 from activities a join businesses b on b.id = a.business_id where a.id = $1 and b.owner_user_id = $2", [activityId, userId]);
  return !!r;
}

export async function myListings(userId: string): Promise<Activity[]> {
  const rows = await (await db()).query("select a.* from activities a join businesses b on b.id = a.business_id where b.owner_user_id = $1 order by a.title", [userId]);
  return rows.map(toActivity);
}

// ---------- claims ----------
// The checks that prove a claim (website code, work email, phone call) are in lib/claimProof.ts.

export interface Claim {
  id: string;
  activityId: string;
  activityTitle?: string;
  userId: string;
  username?: string;
  email?: string;
  businessName: string;
  roleTitle: string;
  contactEmail: string;
  phone: string;
  note: string;
  status: "pending" | "approved" | "rejected" | "revoked";
  createdAt: string;
  /** Put on the business's website by the claimant. */
  siteCode: string;
  /** Read out by the claimant when we call the number on the listing. */
  phoneCode: string;
  siteVerified: boolean;
  /** Where on the website the code was: a page tag, a file, or words on the page. */
  siteMethod?: "tag" | "file" | "text";
  emailVerified: boolean;
  phoneVerified: boolean;
}
export const toClaim = (r: Record<string, any>): Claim => ({
  id: r.id, activityId: r.activity_id, activityTitle: r.activity_title ?? undefined, userId: r.user_id,
  username: r.username ?? undefined, email: r.email ?? undefined, businessName: r.business_name, roleTitle: r.role_title, contactEmail: r.contact_email,
  phone: r.phone, note: r.note, status: r.status, createdAt: new Date(r.created_at).toISOString(),
  siteCode: r.site_code ?? "", phoneCode: r.phone_code ?? "", siteVerified: !!r.site_verified_at, siteMethod: r.site_method ?? undefined,
  emailVerified: !!r.email_verified_at, phoneVerified: !!r.phone_verified_at,
});

/** SQL: listing `a` has an official account (an approved claim by whoever runs it now). */
const HAS_OFFICIAL = `exists (select 1 from listing_claims oc join businesses ob on ob.id = a.business_id and ob.owner_user_id = oc.user_id
  where oc.activity_id = a.id and oc.status = 'approved')`;

/** Places anyone can claim: real listings with no official account yet. */
export async function claimableSearch(q: string, limit = 20): Promise<{ id: string; title: string; address?: string }[]> {
  const term = q.trim();
  if (term.length < 2) return [];
  const like = `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  const rows = await (await db()).query(
    `select a.id, a.title, a.address from activities a
      where a.status = 'published' and a.address is not null and not ${HAS_OFFICIAL} and (a.title ilike $1 or a.address ilike $1)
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
  await limit("claim", userId, 10, 1440, "That's a lot of claims for one day. Try again tomorrow.");
  const claim = await guard(async () => {
    const d = await db();
    return d.transaction(async (tx) => {
      const [a] = await tx.query(
        `select a.id, a.title, b.owner_user_id, ${HAS_OFFICIAL} as official from activities a left join businesses b on b.id = a.business_id where a.id = $1 and a.status = 'published'`,
        [input.activityId],
      );
      if (!a) throw new AppError(404, "Listing not found.");
      if (a.official) throw new AppError(400, a.owner_user_id === userId ? "You already manage this listing." : "This listing is already managed by its business. If that's wrong, tell us on the contact page.");
      if ((await tx.query("select 1 from listing_claims where activity_id = $1 and user_id = $2 and status = 'pending'", [a.id, userId])).length) {
        throw new AppError(400, "You've already asked to claim this listing. See the steps under Prove it's yours.");
      }
      const [r] = await tx.query(
        `insert into listing_claims (id, activity_id, user_id, business_name, role_title, contact_email, phone, note, status, created_at, site_code, phone_code)
         values ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9,$10,$11) returning *`,
        [newId("clm"), a.id, userId, businessName, text(input.roleTitle, 60), contactEmail, text(input.phone, 30), text(input.note, 600), now(),
          `lively-verify-${crypto.randomBytes(6).toString("hex")}`, String(crypto.randomInt(1_000_000)).padStart(6, "0")],
      );
      return toClaim({ ...r, activity_title: a.title });
    });
  });
  await tellAdmins(`${businessName} wants to claim ${claim.activityTitle}`, "Check their proof in Admin before approving.", `claim-new:${claim.id}`);
  return claim;
}

/** Let every admin know there's a claim to look at. */
export async function tellAdmins(title: string, body: string, dedupe: string) {
  for (const a of await (await db()).query("select id from users where role = 'admin'")) await notify(a.id, { kind: "claim", title, body, url: "/admin#claims", dedupe });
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

/**
 * Approving makes the claimant's account the location's official account and hands them the listing.
 * It needs a passed check (see provenBy), or a note from the admin saying how they checked it themselves.
 */
export async function adminReviewClaim(adminId: string, claimId: string, approve: boolean, noteRaw = "", proven = false) {
  const note = text(noteRaw, 400);
  if (approve && !proven && !note) throw new AppError(400, "No check has passed yet. Say how you confirmed this is really their business.");
  const out = await guard(() =>
    db().then((d) =>
      d.transaction(async (tx) => {
        await requireAdmin(tx, adminId);
        const [c] = await tx.query(
          `select c.*, a.title, ${HAS_OFFICIAL} as official from listing_claims c join activities a on a.id = c.activity_id where c.id = $1 and c.status = 'pending' for update of c, a`,
          [claimId],
        );
        if (!c) throw new AppError(404, "Claim not found.");
        if (approve && c.official) throw new AppError(400, "This location already has an official account. Remove that one first.");
        await tx.query("update listing_claims set status = $2, reviewed_at = $3, review_note = $4 where id = $1", [claimId, approve ? "approved" : "rejected", now(), note]);
        if (approve) {
          let [b] = await tx.query("select id from businesses where owner_user_id = $1 and name = $2", [c.user_id, c.business_name]);
          if (!b) {
            b = { id: newId("biz") };
            await tx.query("insert into businesses (id, name, contact_email, website, owner_user_id, created_at) values ($1,$2,$3,null,$4,$5)", [b.id, c.business_name, c.contact_email, c.user_id, now()]);
          }
          await tx.query("update activities set business_id = $2 where id = $1", [c.activity_id, b.id]);
          await tx.query("update users set account_type = 'business' where id = $1", [c.user_id]);
          // Deals from whoever ran the listing before no longer speak for the business.
          await tx.query("update business_deals set status = 'hidden' where activity_id = $1 and user_id <> $2", [c.activity_id, c.user_id]);
        }
        // Anyone else waiting on the same listing is turned down, and told.
        const others = approve
          ? await tx.query("update listing_claims set status = 'rejected', reviewed_at = $2 where activity_id = $1 and status = 'pending' returning id, user_id", [c.activity_id, now()])
          : [];
        return { c, others };
      }),
    ),
  );
  const { c, others } = out;
  if (approve) {
    // A verified business skips the first look new accounts get before their posts reach Reels.
    // On its own, so approving also works on a database without that column yet.
    await (await db()).query("update users set review_status = 'ok' where id = $1 and review_status = 'new'", [c.user_id]).catch((e) => { if (!missingTable(e)) throw e; });
    await notify(c.user_id, {
      kind: "claim", title: `You're the official account for ${c.title}`, url: "/business", dedupe: `claim:${claimId}`,
      body: "Your account and posts now show on that location. Add deals and clips from your business dashboard.",
    });
  }
  for (const o of approve ? others : [{ id: claimId, user_id: c.user_id }]) {
    await notify(o.user_id, {
      kind: "claim", title: `We couldn't confirm your claim for ${c.title}`, url: "/business", dedupe: `claim:${o.id}`,
      body: !approve && note ? note : "If you do run this business, claim it again and add the code to your website, or tell us on the contact page.",
    });
  }
}

/** Take an official account off its location. The listing stays; it just has no official account again. */
async function release(tx: Tx, claim: Record<string, any>, note: string) {
  await tx.query("update listing_claims set status = 'revoked', reviewed_at = $2, review_note = $3 where id = $1", [claim.id, now(), note]);
  await tx.query("update activities set business_id = null where id = $1 and business_id in (select id from businesses where owner_user_id = $2)", [claim.activity_id, claim.user_id]);
  await tx.query("update business_deals set status = 'hidden' where activity_id = $1 and user_id = $2", [claim.activity_id, claim.user_id]);
}

export async function adminRevokeClaim(adminId: string, claimId: string, noteRaw = "") {
  const note = text(noteRaw, 400);
  const c = await (await db()).transaction(async (tx) => {
    await requireAdmin(tx, adminId);
    const [row] = await tx.query("select c.*, a.title from listing_claims c join activities a on a.id = c.activity_id where c.id = $1 and c.status = 'approved' for update of c", [claimId]);
    if (!row) throw new AppError(404, "Official account not found.");
    await release(tx, row, note);
    return row;
  });
  await notify(c.user_id, {
    kind: "claim", title: `You're no longer the official account for ${c.title}`, url: "/contact?about=appeal", dedupe: `claim-revoked:${claimId}`,
    body: note || "If you think this is a mistake, tell us on the contact page.",
  });
}

/** The claimant changes their mind: cancel a waiting claim, or stop being the official account. */
export async function withdrawClaim(userId: string, claimId: string) {
  await (await db()).transaction(async (tx) => {
    const [c] = await tx.query("select * from listing_claims where id = $1 and user_id = $2 and status in ('pending','approved') for update", [claimId, userId]);
    if (!c) throw new AppError(404, "Claim not found.");
    if (c.status === "pending") await tx.query("delete from listing_claims where id = $1", [claimId]);
    else await release(tx, c, "Given up by the business");
  });
}

export interface OfficialRow { claimId: string; activityId: string; title: string; username: string; since: string }
/** Admin: every official account, so a wrong one can be taken off. */
export async function adminOfficial(adminId: string): Promise<OfficialRow[]> {
  try {
    const d = await db();
    await requireAdmin(d, adminId);
    const rows = await d.query(
      `select c.id, c.activity_id, c.reviewed_at, a.title, u.username from listing_claims c join activities a on a.id = c.activity_id
         join businesses b on b.id = a.business_id and b.owner_user_id = c.user_id join users u on u.id = c.user_id
        where c.status = 'approved' order by c.reviewed_at desc nulls last limit 500`,
    );
    return rows.map((r) => ({ claimId: r.id, activityId: r.activity_id, title: r.title, username: r.username ?? "", since: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : "" }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

// ---------- official accounts ----------

/** The verified account for a location, or null. Hidden from people on either side of a block, and while suspended. */
export async function officialAccount(activityId: string, viewerId: string): Promise<Profile | null> {
  try {
    const [r] = await (await db()).query(
      `select u.* from listing_claims c join activities a on a.id = c.activity_id
         join businesses b on b.id = a.business_id and b.owner_user_id = c.user_id join users u on u.id = c.user_id
        where c.activity_id = $1 and c.status = 'approved' and u.username is not null and to_jsonb(u)->>'suspended_at' is null
          and not exists (select 1 from user_blocks k where (k.blocker_id = u.id and k.blocked_id = $2) or (k.blocker_id = $2 and k.blocked_id = u.id))
        limit 1`,
      [activityId, viewerId],
    );
    return r ? toProfile(r) : null;
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

/** The locations an account is the official account for. */
export async function officialPlacesOf(userId: string): Promise<{ claimId: string; id: string; title: string }[]> {
  try {
    const rows = await (await db()).query(
      `select c.id as claim_id, a.id, a.title from listing_claims c join activities a on a.id = c.activity_id and a.status = 'published'
         join businesses b on b.id = a.business_id and b.owner_user_id = c.user_id
        where c.user_id = $1 and c.status = 'approved' order by a.title`,
      [userId],
    );
    return rows.map((r) => ({ claimId: r.claim_id, id: r.id, title: r.title }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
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
    const [{ n }] = await d.query(`select count(*)::int as n from business_deals where activity_id = $1 and status = 'published' and (ends_on is null or ends_on >= ${TODAY_SQL})`, [activityId]);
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
      `select * from business_deals where activity_id = $1 and status = 'published' and (ends_on is null or ends_on >= ${TODAY_SQL}) order by created_at desc limit 5`,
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
