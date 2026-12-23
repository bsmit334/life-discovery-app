// Member contributions: places, activities and skills that members add themselves,
// and star ratings with short recommendations on anything in the app.
// Like member events (lib/cityEvents.ts), additions go live right away with the
// member's username on them; anyone can report one and an admin can hide it.
import { hiddenDemo, notDemoSql } from "./demo";
import { screenText } from "./moderationServer";
import { CITIES, TORONTO_PREFIX, DEFAULT_CITY, citySql, type CityId } from "./cities";
import { db, newId, now, type Row } from "./db";
import { AppError } from "./errors";
import { addressLine } from "./place";
import { insertActivity, toProfile } from "./repo";
import { objectExists, ownsPath, publicUrl, kindOfPath } from "./storage";
import { CATEGORIES, type Activity, type Category, type PlaceKind, type Profile } from "./types";

export const MEMBER_PREFIX = "mbr_";
export const isMemberItem = (id: string) => id.startsWith(MEMBER_PREFIX) || id.startsWith(`${TORONTO_PREFIX}${MEMBER_PREFIX}`);

export type AddKind = "place" | "activity" | "skill";

export const PLACE_KINDS: { id: PlaceKind; label: string }[] = [
  { id: "venue", label: "Venue or attraction" },
  { id: "eatery", label: "Restaurant, cafe or bar" },
  { id: "shop", label: "Shop" },
  { id: "studio", label: "Studio or class" },
  { id: "gym", label: "Gym or sports" },
  { id: "park", label: "Park, trail or outdoors" },
  { id: "court", label: "Court or field" },
  { id: "club", label: "Club or group" },
];

export interface AddInput {
  kind: AddKind;
  title: string;
  summary: string;
  category?: string;
  placeKind?: string;
  address?: string;
  /** Unit, suite or floor. Joined onto the address. */
  unit?: string;
  /** Their own words when none of our kinds fits. */
  ownKind?: string;
  website?: string;
  costText?: string;
  timeText?: string;
  steps?: string[];
  tags?: string;
  photoPath?: string;
  /** The member's own star rating, saved with the place (optional). */
  stars?: number;
  review?: string;
}

const GRADIENTS = [
  "linear-gradient(160deg,#164A3A,#2f7a5f)",
  "linear-gradient(160deg,#C5DC58,#7fae3e)",
  "linear-gradient(160deg,#f6d365,#fda085)",
  "linear-gradient(160deg,#84a9c0,#3d5a80)",
  "linear-gradient(160deg,#c08497,#7d4f6d)",
];

const httpsUrl = (s?: string) => {
  const v = String(s ?? "").trim();
  if (!v) return undefined;
  const withScheme = /^https?:\/\//i.test(v) ? v.replace(/^http:/i, "https:") : `https://${v}`;
  try {
    const u = new URL(withScheme);
    return u.hostname.includes(".") ? u.toString() : undefined;
  } catch {
    return undefined;
  }
};

const clean = (s: unknown, max: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Best-effort map pin for a member's address (OpenStreetMap Nominatim, inside the city). Never blocks saving. */
export async function geocode(address: string, city: CityId): Promise<{ lat: number; lng: number } | null> {
  if (process.env.DATA_DIR === "memory" || process.env.NO_GEOCODE) return null;
  const [w, s, e, n] = CITIES[city].bbox;
  const q = /,/.test(address) ? address : `${address}, ${CITIES[city].full}`;
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&bounded=1&viewbox=${w},${n},${e},${s}&q=${encodeURIComponent(q)}`;
  try {
    const res = await fetch(url, { headers: { "user-agent": "LivelyApp/1.0 (member place pins)" }, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const [hit] = (await res.json()) as { lat: string; lon: string }[];
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  } catch {
    return null;
  }
}

const tagOf = (t: unknown) => String(t ?? "").trim().toLowerCase().replace(/[^a-z0-9 &-]/g, "").trim();

/** The parts of an addition a member writes, checked. `before` is the one being edited. */
async function readItem(userId: string, input: AddInput, city: CityId, before?: Activity) {
  const kind: AddKind = input.kind === "place" || input.kind === "skill" ? input.kind : "activity";
  const title = clean(input.title, 100);
  const summary = String(input.summary ?? "").trim().slice(0, 1200);
  if (title.length < 3) throw new AppError(400, "Give it a name.");
  if (summary.length < 20) throw new AppError(400, "Tell people a bit more about it (a sentence or two).");
  const street = clean(input.address, 160);
  const address = addressLine({ address: street, unit: clean(input.unit, 40) }).slice(0, 200);
  if (kind === "place" && street.length < 5) throw new AppError(400, "Add the address so people can find it.");
  const category: Category = kind === "skill" ? "learning" : (CATEGORIES as readonly string[]).includes(input.category ?? "") ? (input.category as Category) : "community";
  const placeKind = kind === "place" ? (PLACE_KINDS.find((k) => k.id === input.placeKind)?.id ?? "venue") : undefined;
  const d = await db();
  if (!before) {
    const [{ n }] = await d.query<{ n: number }>("select count(*)::int as n from activities where submitted_by = $1 and created_at > now() - interval '1 day'", [userId]);
    if (n >= 10) throw new AppError(429, "That's a lot for one day. Try again tomorrow.");
  }
  const [dupe] = await d.query(`select id from activities where status = 'published' and lower(title) = lower($1) and id <> $2 and ${citySql(city)} limit 1`, [title, before?.id ?? ""]);
  if (dupe) throw new AppError(409, `"${title}" is already in the app. Rate it there instead.`);

  let photo: string | undefined;
  if (input.photoPath) {
    if (!ownsPath(userId, input.photoPath) || kindOfPath(input.photoPath) !== "image" || !(await objectExists(input.photoPath))) throw new AppError(400, "That photo didn't upload. Try again.");
    photo = publicUrl(input.photoPath);
  }
  const ownKind = tagOf(clean(input.ownKind, 24));
  const tags = [...new Set([
    "member",
    ...(kind === "skill" ? ["skill"] : []),
    ...(ownKind.length > 1 ? [ownKind] : []),
    ...String(input.tags ?? "").split(/[,#]/).map(tagOf).filter((t) => t.length > 1 && t.length < 25),
  ])].slice(0, 8);
  const steps = (input.steps ?? []).map((s) => clean(s, 160)).filter(Boolean).slice(0, 6);
  // The unit confuses the map search, so only the street goes to it.
  const moved = !before || before.address !== address;
  const pin = kind !== "place" ? null : moved ? await geocode(street, city) : before?.lat != null && before.lng != null ? { lat: before.lat, lng: before.lng } : null;
  return {
    title, summary, category, tags, photo,
    costTier: (/free|\$0/i.test(input.costText ?? "") ? 0 : 1) as Activity["costTier"],
    costText: clean(input.costText, 60) || (kind === "place" ? "Check with the place" : "Varies"),
    timeText: clean(input.timeText, 60) || (kind === "skill" ? "Learn at your own pace" : ""),
    location: kind === "place" ? undefined : address.slice(0, 120) || undefined,
    howToBegin: steps.length ? steps : kind === "place" ? ["Check their hours before you go"] : [],
    bookingUrl: kind === "place" ? undefined : httpsUrl(input.website),
    address: kind === "place" ? address : undefined,
    lat: pin?.lat, lng: pin?.lng,
    website: kind === "place" ? httpsUrl(input.website) : undefined,
    placeKind,
  };
}

export async function addCommunityItem(userId: string, input: AddInput, city: CityId = DEFAULT_CITY): Promise<Activity> {
  const { photo, ...written } = await readItem(userId, input, city);
  const d = await db();
  const id = `${city === "toronto" ? TORONTO_PREFIX : ""}${newId(MEMBER_PREFIX.slice(0, -1))}`;
  const a: Activity = {
    id, ...written,
    skillLevel: "beginner", energy: "medium", social: "either",
    media: { kind: photo ? "image" : "placeholder", emoji: "", gradient: GRADIENTS[written.title.length % GRADIENTS.length], url: photo, large: photo },
    permission: "owned",
    submittedBy: userId,
    status: "published",
    isDemo: false,
    quality: 0.6,
    createdAt: now(),
  };
  await d.transaction((tx) => insertActivity(tx, a));
  if (input.stars) await rateActivity(userId, a.id, { stars: input.stars, text: input.review }, { allowOwn: true });
  return a;
}

async function ownAddition(userId: string, activityId: string): Promise<Activity> {
  const [row] = await (await db()).query("select * from activities where id = $1 and submitted_by = $2 and business_id is null", [activityId, userId]);
  if (!row) throw new AppError(404, "Not found.");
  return (await import("./repo")).toActivity(row);
}

/** What the form needs to edit something you added. */
export async function additionToEdit(userId: string, activityId: string): Promise<AddInput & { id: string; photo?: string }> {
  const a = await ownAddition(userId, activityId);
  const kind: AddKind = a.address ? "place" : a.tags.includes("skill") ? "skill" : "activity";
  return {
    id: a.id, kind, title: a.title, summary: a.summary, category: a.category, placeKind: a.placeKind, address: a.address ?? a.location ?? "",
    website: a.website ?? a.bookingUrl ?? "", costText: /^(Check with the place|Varies)$/.test(a.costText) ? "" : a.costText, timeText: a.timeText === "Learn at your own pace" ? "" : a.timeText,
    steps: a.howToBegin.filter((s) => s !== "Check their hours before you go"), tags: a.tags.filter((t) => t !== "member" && t !== "skill").join(", "), photo: a.media.url,
  };
}

/** Fix something you added. The city, the kind and anyone's ratings stay as they are. */
export async function updateOwnAddition(userId: string, activityId: string, input: AddInput & { removePhoto?: boolean }): Promise<Activity> {
  const before = await ownAddition(userId, activityId);
  const kind: AddKind = before.address ? "place" : before.tags.includes("skill") ? "skill" : "activity";
  const { photo, ...w } = await readItem(userId, { ...input, kind }, activityId.startsWith(TORONTO_PREFIX) ? "toronto" : "london", before);
  const media = photo ? { ...before.media, kind: "image" as const, url: photo, large: photo } : input.removePhoto ? { kind: "placeholder" as const, emoji: "", gradient: before.media.gradient } : before.media;
  const a: Activity = { ...before, ...w, media };
  await (await db()).query(
    `update activities set title=$2, summary=$3, category=$4, tags=$5::jsonb, cost_tier=$6, cost_text=$7, time_text=$8, location=$9, how_to_begin=$10::jsonb, booking_url=$11,
       address=$12, lat=$13, lng=$14, website=$15, place_kind=$16, media=$17::jsonb where id=$1`,
    [a.id, a.title, a.summary, a.category, JSON.stringify(a.tags), a.costTier, a.costText, a.timeText, a.location ?? null, JSON.stringify(a.howToBegin), a.bookingUrl ?? null,
      a.address ?? null, a.lat ?? null, a.lng ?? null, a.website ?? null, a.placeKind ?? null, JSON.stringify(a.media)],
  );
  return a;
}

/** Everything a member has added, newest first (for their own "Added by you" list). */
export async function myAdditions(userId: string): Promise<Activity[]> {
  const show = await (await import("./listed")).listed();
  const rows = await (await db()).query("select * from activities where submitted_by = $1 and business_id is null order by created_at desc", [userId]);
  return rows.map(show);
}

/** Skills members added, for the skills hub. */
export async function memberSkills(city: CityId, limit = 12): Promise<Activity[]> {
  const show = await (await import("./listed")).listed();
  const rows = await (await db()).query(
    `select * from activities where status = 'published' and submitted_by is not null and business_id is null and tags ? 'skill' and ${citySql(city)} order by created_at desc limit $1`,
    [limit],
  );
  return rows.map(show);
}

export async function deleteOwnAddition(userId: string, activityId: string) {
  const d = await db();
  const [row] = await d.query("select submitted_by, business_id from activities where id = $1", [activityId]);
  if (!row || row.submitted_by !== userId || row.business_id) throw new AppError(404, "Not found.");
  await d.query("delete from activities where id = $1", [activityId]);
}

// ---------- star ratings and recommendations ----------

export interface Review {
  stars: number;
  text: string;
  createdAt: string;
  updatedAt: string;
  author: Profile;
  mine: boolean;
}

export interface RatingSummary {
  avg: number; // 0 when nobody has rated it
  count: number;
  /** How many gave 1..5 stars, index 0 = one star. */
  spread: number[];
}

export interface Ratings extends RatingSummary {
  mine?: { stars: number; text: string };
  reviews: Review[];
}

export async function rateActivity(userId: string, activityId: string, input: { stars: number; text?: string }, opts: { allowOwn?: boolean } = {}) {
  const stars = Math.round(Number(input.stars));
  if (!(stars >= 1 && stars <= 5)) throw new AppError(400, "Pick 1 to 5 stars.");
  const text = String(input.text ?? "").trim().slice(0, 600);
  const d = await db();
  const [a] = await d.query("select a.status, b.owner_user_id from activities a left join businesses b on b.id = a.business_id where a.id = $1", [activityId]);
  if (!a || a.status !== "published") throw new AppError(404, "That isn't available to rate.");
  if (!opts.allowOwn && a.owner_user_id === userId) throw new AppError(403, "You can't rate your own business.");
  const [claimed] = await d.query("select 1 from listing_claims where activity_id = $1 and user_id = $2 and status = 'approved'", [activityId, userId]).catch(() => []);
  if (claimed) throw new AppError(403, "You can't rate your own business.");
  const [{ n }] = await d.query<{ n: number }>("select count(*)::int as n from activity_ratings where user_id = $1 and updated_at > now() - interval '1 day'", [userId]);
  if (n >= 40) throw new AppError(429, "That's a lot of ratings for one day. Try again tomorrow.");
  if (text) await screenText(userId, "review", text);
  const t = now();
  await d.query(
    `insert into activity_ratings (user_id, activity_id, stars, text, status, created_at, updated_at) values ($1,$2,$3,$4,'published',$5,$5)
     on conflict (user_id, activity_id) do update set stars = excluded.stars, text = excluded.text, updated_at = excluded.updated_at`,
    [userId, activityId, stars, text, t],
  );
  return ratingsFor(activityId, userId);
}

export async function removeRating(userId: string, activityId: string) {
  await (await db()).query("delete from activity_ratings where user_id = $1 and activity_id = $2", [userId, activityId]);
  return ratingsFor(activityId, userId);
}

export async function ratingsFor(activityId: string, viewerId?: string, limit = 30): Promise<Ratings> {
  const d = await db();
  const rows = await d.query(
    `select r.*, u.id as a_id, u.username as a_username, u.name as a_name, u.bio as a_bio, u.avatar_url as a_avatar_url, u.website as a_website, u.account_type as a_account_type, u.is_demo as a_is_demo
       from activity_ratings r join users u on u.id = r.user_id
      where r.activity_id = $1 and r.status = 'published' and ${notDemoSql("u.id")} and to_jsonb(u)->>'suspended_at' is null
        and not exists (select 1 from user_blocks bk where (bk.blocker_id = $2 and bk.blocked_id = r.user_id) or (bk.blocker_id = r.user_id and bk.blocked_id = $2))
      order by (r.user_id = $2) desc, (length(r.text) > 0) desc, r.updated_at desc`,
    [activityId, viewerId ?? ""],
  );
  const spread = [0, 0, 0, 0, 0];
  for (const r of rows) spread[r.stars - 1]++;
  const count = rows.length;
  const avg = count ? Math.round((rows.reduce((s, r) => s + r.stars, 0) / count) * 10) / 10 : 0;
  const mineRow = rows.find((r) => r.user_id === viewerId);
  return {
    avg, count, spread,
    mine: mineRow ? { stars: mineRow.stars, text: mineRow.text } : undefined,
    reviews: rows.slice(0, limit).map(toReview(viewerId)),
  };
}

const toReview = (viewerId?: string) => (r: Row): Review => ({
  stars: r.stars, text: r.text, createdAt: new Date(r.created_at).toISOString(), updatedAt: new Date(r.updated_at).toISOString(), mine: r.user_id === viewerId,
  author: toProfile({ id: r.a_id, username: r.a_username, name: r.a_name, bio: r.a_bio, avatar_url: r.a_avatar_url, website: r.a_website, account_type: r.a_account_type, is_demo: r.a_is_demo }),
});

/** Average and count for many items at once (cards, lists). */
export async function ratingSummaries(ids: string[]): Promise<Record<string, { avg: number; count: number }>> {
  if (!ids.length) return {};
  const rows = await (await db()).query(
    "select activity_id, avg(stars)::float as avg, count(*)::int as n from activity_ratings where status = 'published' and activity_id = any($1) group by activity_id",
    [ids],
  );
  return Object.fromEntries(rows.map((r) => [r.activity_id, { avg: Math.round(Number(r.avg) * 10) / 10, count: r.n }]));
}

/**
 * Best rated in a city. Ranked by a Bayesian average (pulls items with very few ratings
 * towards the middle), so one 5-star rating doesn't beat twenty 4.8s.
 */
export async function topRated(city: CityId, limit = 12, minCount = 1): Promise<{ activity: Activity; avg: number; count: number }[]> {
  const show = await (await import("./listed")).listed();
  const rows = await (await db()).query(
    `select a.*, s.avg, s.n from (
        select activity_id, avg(stars)::float as avg, count(*)::int as n from activity_ratings where status = 'published' group by activity_id having count(*) >= $2
      ) s join activities a on a.id = s.activity_id
      where a.status = 'published' and ${citySql(city, "a.id")}
      order by (s.avg * s.n + 3.5 * 3) / (s.n + 3) desc, s.n desc limit $1`,
    [limit, minCount],
  );
  return rows.map((r) => ({ activity: show(r), avg: Math.round(Number(r.avg) * 10) / 10, count: r.n }));
}

export async function reportRating(userId: string, activityId: string, authorUsername: string, reason: string) {
  const d = await db();
  const [r] = await d.query("select r.user_id from activity_ratings r join users u on u.id = r.user_id where r.activity_id = $1 and u.username = $2", [activityId, authorUsername]);
  if (!r) throw new AppError(404, "That review is gone.");
  if (r.user_id === userId) throw new AppError(400, "You can delete your own review instead.");
  await d.query(
    "insert into rating_reports (id, user_id, activity_id, author_id, reason, status, created_at) values ($1,$2,$3,$4,$5,'open',$6)",
    [newId("rrp"), userId, activityId, r.user_id, String(reason ?? "").slice(0, 500), now()],
  );
  return { ok: true };
}

async function requireAdmin(userId: string) {
  const [row] = await (await db()).query("select role from users where id = $1", [userId]);
  if (row?.role !== "admin") throw new AppError(403, "Admins only.");
}

export async function adminRatingReports(adminId: string) {
  await requireAdmin(adminId);
  const rows = await (await db()).query(
    `select p.id, p.reason, p.created_at, p.activity_id, a.title, r.stars, r.text, u.username
       from rating_reports p
       join activity_ratings r on r.activity_id = p.activity_id and r.user_id = p.author_id
       join users u on u.id = p.author_id
       left join activities a on a.id = p.activity_id
      where p.status = 'open' order by p.created_at desc`,
  );
  return rows.map((r) => ({ id: r.id, reason: r.reason, activityId: r.activity_id, title: r.title ?? r.activity_id, stars: r.stars, text: r.text, username: r.username, createdAt: new Date(r.created_at).toISOString() }));
}

export async function adminResolveRatingReport(adminId: string, reportId: string, hide: boolean) {
  await requireAdmin(adminId);
  const d = await db();
  await d.transaction(async (tx) => {
    const [p] = await tx.query("select * from rating_reports where id = $1", [reportId]);
    if (!p) throw new AppError(404, "Report not found.");
    if (hide) await tx.query("update activity_ratings set status = 'hidden' where activity_id = $1 and user_id = $2", [p.activity_id, p.author_id]);
    await tx.query("update rating_reports set status = $2 where activity_id = $3 and author_id = $4 and status = 'open' or id = $1", [reportId, hide ? "hidden" : "dismissed", p.activity_id, p.author_id]);
  });
  return { ok: true };
}

/** Who added a member item, for the "Added by" line. */
export async function addedBy(a: Pick<Activity, "id" | "submittedBy" | "businessId">): Promise<Profile | null> {
  if (!a.submittedBy || hiddenDemo(a.submittedBy) || a.businessId || !isMemberItem(a.id)) return null;
  const [r] = await (await db()).query("select id, username, name, bio, avatar_url, website, account_type, is_demo from users where id = $1", [a.submittedBy]);
  return r ? toProfile(r) : null;
}
