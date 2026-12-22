// Featured placements: a business pays a flat monthly fee for a clearly labelled "Sponsored" card.
// Rules that keep ads from overriding relevance:
//  - at most about 1 card in 10 is featured (FEATURED_EVERY), never the first few cards;
//  - a featured card is only shown to people whose interests match it (their picks or what
//    the recommender has learned); guests and people with no match never see one;
//  - it is always labelled "Sponsored" (Competition Bureau: a paid spot must say so in plain words);
//  - the whole thing is behind the featured_placements switch, which is OFF until Brenden turns it on.
// Businesses see impressions and taps as totals only, never who.
import { db, newId, now } from "./db";
import { AppError, missingTable } from "./errors";
import { flagOn } from "./flags";
import { getActivity, getPreferences } from "./services";
import type { Recommendation } from "./recommend";
import type { Activity, Preferences, PostView } from "./types";

/** The only label a paid card may carry. "Featured" alone does not tell people it was paid for. */
export const PAID_LABEL = "Sponsored";

export const SURFACES = ["home", "explore", "reels"] as const;
export type Surface = (typeof SURFACES)[number];
export const FEATURED_EVERY = 10;
/** First featured card goes after this many organic cards. */
const FIRST_AT = 3;

export interface Placement {
  id: string;
  activityId: string | null;
  activityTitle?: string;
  postId: string | null;
  ownerUserId: string | null;
  advertiser: string;
  label: string;
  surfaces: Surface[];
  interests: string[];
  city: string | null;
  startsOn: string;
  endsOn: string;
  status: "requested" | "active" | "paused" | "ended";
  feeCents: number;
  notes: string;
  impressions?: number;
  clicks?: number;
}
export type FeaturedTag = { placementId: string; label: string; surface: Surface };

const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "").slice(0, 10));
const toPlacement = (r: Record<string, any>): Placement => ({
  id: r.id, activityId: r.activity_id ?? null, activityTitle: r.activity_title ?? undefined, postId: r.post_id ?? null, ownerUserId: r.owner_user_id ?? null,
  advertiser: r.advertiser, label: r.label, surfaces: r.surfaces ?? [], interests: r.interests ?? [], city: r.city ?? null,
  startsOn: day(r.starts_on), endsOn: day(r.ends_on), status: r.status, feeCents: Number(r.fee_cents ?? 0), notes: r.notes ?? "",
  impressions: r.impressions != null ? Number(r.impressions) : undefined, clicks: r.clicks != null ? Number(r.clicks) : undefined,
});

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/** Does this person's taste match the placement? Uses explicit picks and learned weights. */
export function interestsMatch(p: Pick<Placement, "interests">, activity: Pick<Activity, "category" | "tags"> | null, prefs: Pick<Preferences, "interests" | "learned">): boolean {
  const wanted = p.interests.length ? p.interests : activity ? [activity.category] : [];
  if (!wanted.length) return false;
  const picks = new Set<string>(prefs.interests);
  const learned = prefs.learned ?? {};
  return wanted.some((w) => picks.has(w) || (learned[`cat:${w}`] ?? 0) > 0 || (learned[`tag:${w}`] ?? 0) > 0);
}

/** Live placements for a surface and city, in a daily rotation per person. Empty when switched off. */
async function livePlacements(surface: Surface, city: string): Promise<Placement[]> {
  if (!(await flagOn("featured_placements"))) return [];
  try {
    const rows = await (await db()).query(
      `select * from placements where status = 'active' and starts_on <= current_date and ends_on >= current_date
         and surfaces @> jsonb_build_array($1::text) and (city is null or city = $2)`,
      [surface, city],
    );
    return rows.map(toPlacement);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** How many featured cards a list of n organic cards may hold. */
export const featuredSlots = (n: number) => (n < FIRST_AT + 3 ? 0 : 1 + Math.floor((n - FIRST_AT - 1) / (FEATURED_EVERY - 1)));

/** Put featured items into a list: positions 3, 13, 23... (about 1 in 10), never more. */
export function interleave<T>(organic: T[], featured: T[]): T[] {
  const out = [...organic];
  const n = Math.min(featured.length, featuredSlots(organic.length));
  for (let k = 0; k < n; k++) out.splice(FIRST_AT + k * FEATURED_EVERY, 0, featured[k]);
  return out;
}

/** Home and Explore: add matching featured activity cards to a feed. Returns the feed unchanged when off. */
export async function withFeatured(recs: Recommendation[], viewerId: string, surface: "home" | "explore", city: string): Promise<Recommendation[]> {
  if (viewerId === "guest") return recs;
  const live = (await livePlacements(surface, city)).filter((p) => p.activityId);
  if (!live.length) return recs;
  const prefs = await getPreferences(viewerId);
  const seed = viewerId + new Date().toISOString().slice(0, 10);
  const picked: Recommendation[] = [];
  for (const p of live.sort((a, b) => hash(seed + a.id) - hash(seed + b.id))) {
    const a = await getActivity(p.activityId!, viewerId);
    if (!a || a.status !== "published" || !interestsMatch(p, a, prefs)) continue;
    picked.push({ activity: a, score: 0, slot: "familiar", reasons: [], featured: { placementId: p.id, label: PAID_LABEL, surface } });
  }
  if (!picked.length) return recs;
  const ids = new Set(picked.map((r) => r.activity.id));
  return interleave(recs.filter((r) => !ids.has(r.activity.id)), picked);
}

/** Reels: add matching featured posts. */
export async function withFeaturedPosts(posts: PostView[], viewerId: string, city: string, load: (postId: string) => Promise<PostView | null>): Promise<PostView[]> {
  const live = (await livePlacements("reels", city)).filter((p) => p.postId);
  if (!live.length) return posts;
  const prefs = await getPreferences(viewerId);
  const picked: PostView[] = [];
  for (const p of live) {
    const post = await load(p.postId!);
    if (!post) continue;
    const a = p.activityId ? await getActivity(p.activityId, viewerId) : null;
    if (!interestsMatch(p, a, prefs)) continue;
    picked.push({ ...post, featured: { placementId: p.id, label: PAID_LABEL, surface: "reels" } });
  }
  if (!picked.length) return posts;
  const ids = new Set(picked.map((p) => p.id));
  return interleave(posts.filter((p) => !ids.has(p.id)), picked);
}

/** Impressions and taps sent from the browser. Only counts placements that exist. Never stores who. */
export async function recordPlacementEvents(raw: unknown) {
  const items = (Array.isArray(raw) ? raw : []).slice(0, 60) as Record<string, unknown>[];
  const counts = new Map<string, { id: string; surface: Surface; impressions: number; clicks: number }>();
  for (const e of items) {
    if (!e || typeof e.placementId !== "string" || !SURFACES.includes(e.surface as Surface)) continue;
    const kind = e.type === "featured_impression" ? "impressions" : e.type === "featured_click" ? "clicks" : null;
    if (!kind) continue;
    const key = `${e.placementId}|${e.surface}`;
    const c = counts.get(key) ?? { id: e.placementId.slice(0, 64), surface: e.surface as Surface, impressions: 0, clicks: 0 };
    c[kind] = Math.min(c[kind] + 1, 5);
    counts.set(key, c);
  }
  if (!counts.size) return;
  try {
    const d = await db();
    const known = new Set((await d.query("select id from placements where id = any($1::text[])", [[...new Set([...counts.values()].map((c) => c.id))]])).map((r) => r.id));
    for (const c of counts.values()) {
      if (!known.has(c.id)) continue;
      await d.query(
        `insert into placement_stats (placement_id, day, surface, impressions, clicks) values ($1, current_date, $2, $3, $4)
         on conflict (placement_id, day, surface) do update set impressions = placement_stats.impressions + excluded.impressions, clicks = placement_stats.clicks + excluded.clicks`,
        [c.id, c.surface, c.impressions, c.clicks],
      );
    }
  } catch (e) {
    if (!missingTable(e)) console.warn("placement stats not recorded", (e as Error).message);
  }
}

// ---------- admin ----------

async function requireAdmin(userId: string) {
  const [u] = await (await db()).query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

const LIST_SQL = `select p.*, a.title activity_title, coalesce(s.impressions, 0) impressions, coalesce(s.clicks, 0) clicks
  from placements p left join activities a on a.id = p.activity_id
  left join (select placement_id, sum(impressions)::int impressions, sum(clicks)::int clicks from placement_stats group by placement_id) s on s.placement_id = p.id`;

export async function adminPlacements(adminId: string): Promise<{ available: boolean; placements: Placement[] }> {
  await requireAdmin(adminId);
  try {
    const rows = await (await db()).query(`${LIST_SQL} order by (p.status = 'requested') desc, (p.status = 'active') desc, p.starts_on desc limit 200`);
    return { available: true, placements: rows.map(toPlacement) };
  } catch (e) {
    if (missingTable(e)) return { available: false, placements: [] };
    throw e;
  }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export interface PlacementInput {
  activityId?: string; postId?: string; advertiser?: string; label?: string; surfaces?: string[]; interests?: string[];
  city?: string | null; startsOn?: string; endsOn?: string; fee?: number | string; notes?: string;
}

/** Create a placement (admin) and schedule it. Requires a real, published activity. */
export async function createPlacement(adminId: string, input: PlacementInput): Promise<Placement> {
  await requireAdmin(adminId);
  const d = await db();
  const activityId = str(input.activityId, 64);
  const postId = str(input.postId, 64) || null;
  const [a] = activityId ? await d.query("select id, title from activities where id = $1 and status = 'published'", [activityId]) : [];
  if (!a) throw new AppError(400, "Pick a published listing to feature (its id is in the address bar: /activity/<id>).");
  if (postId && !(await d.query("select 1 from posts where id = $1 and status = 'published'", [postId])).length) throw new AppError(400, "That post isn't published.");
  const surfaces = (input.surfaces ?? []).filter((s): s is Surface => SURFACES.includes(s as Surface));
  if (!surfaces.length) throw new AppError(400, "Pick where it shows: Home, Explore or Reels.");
  if (surfaces.includes("reels") && !postId) throw new AppError(400, "Reels need a post or video to feature. Add its post id, or untick Reels.");
  const startsOn = str(input.startsOn, 10), endsOn = str(input.endsOn, 10);
  if (!DATE.test(startsOn) || !DATE.test(endsOn) || endsOn < startsOn) throw new AppError(400, "Set a start and end date (end on or after start).");
  const fee = Math.round(Number(input.fee || 0) * 100);
  if (!Number.isFinite(fee) || fee < 0) throw new AppError(400, "Fee should be a dollar amount.");
  const interests = [...new Set((input.interests ?? []).map((t) => String(t).trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 12);
  const [r] = await d.query(
    `insert into placements (id, activity_id, post_id, advertiser, label, surfaces, interests, city, starts_on, ends_on, status, fee_cents, notes, created_by, created_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active',$11,$12,$13,$14) returning *`,
    [newId("plc"), a.id, postId, str(input.advertiser, 80) || a.title, PAID_LABEL, JSON.stringify(surfaces), JSON.stringify(interests),
      str(input.city ?? "", 20) || null, startsOn, endsOn, fee, str(input.notes, 400), adminId, now()],
  );
  return toPlacement({ ...r, activity_title: a.title });
}

export async function setPlacementStatus(adminId: string, id: string, status: string): Promise<Placement> {
  await requireAdmin(adminId);
  if (!["active", "paused", "ended"].includes(status)) throw new AppError(400, "Unknown status.");
  const [r] = await (await db()).query("update placements set status = $2 where id = $1 returning *", [id, status]);
  if (!r) throw new AppError(404, "Placement not found.");
  return toPlacement(r);
}

// ---------- businesses ----------

/** A business asks for a featured spot. Only when the switch is on; an admin sets dates and price. */
export async function requestPlacement(userId: string, input: { activityId?: string; note?: string }) {
  if (!(await flagOn("featured_placements"))) throw new AppError(403, "Featured placements are coming soon.");
  const d = await db();
  const activityId = str(input.activityId, 64);
  const [own] = await d.query(
    `select a.id, a.title from activities a left join businesses b on b.id = a.business_id
      where a.id = $1 and a.status = 'published' and (b.owner_user_id = $2 or a.submitted_by = $2)`,
    [activityId, userId],
  );
  if (!own) throw new AppError(404, "Listing not found.");
  if ((await d.query("select 1 from placements where activity_id = $1 and status = 'requested'", [own.id])).length) throw new AppError(400, "You've already asked. We'll be in touch.");
  const today = new Date().toISOString().slice(0, 10);
  const [r] = await d.query(
    `insert into placements (id, activity_id, owner_user_id, advertiser, label, surfaces, interests, starts_on, ends_on, status, notes, created_at)
     values ($1,$2,$3,$4,'Sponsored','["home","explore"]','[]',$5,$5,'requested',$6,$7) returning *`,
    [newId("plc"), own.id, userId, own.title, today, str(input.note, 400), now()],
  );
  return toPlacement({ ...r, activity_title: own.title });
}

/** Placements on listings this person manages, with totals. Empty when switched off. */
export async function myPlacements(userId: string): Promise<Placement[]> {
  if (!(await flagOn("featured_placements"))) return [];
  try {
    const rows = await (await db()).query(
      `${LIST_SQL} left join businesses b on b.id = a.business_id
        where p.owner_user_id = $1 or b.owner_user_id = $1 or a.submitted_by = $1 order by p.starts_on desc`,
      [userId],
    );
    return rows.map(toPlacement);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}
