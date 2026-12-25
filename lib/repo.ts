// Row <-> object mapping. Column names are snake_case in SQL, camelCase in TS.
import type { Tx, Row } from "./db";
import { publicStyle } from "./profileStyle";
import type { Activity, BoardItem, Business, Feedback, Post, Preferences, Profile, Reflection, Report, User } from "./types";
import { cleanAgeRange } from "./ageRange";

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v ? new Date(String(v)).toISOString() : "");
const opt = <T>(v: T | null | undefined) => (v === null ? undefined : v);
const json = (v: unknown) => JSON.stringify(v ?? null);

export const toUser = (r: Row): User => ({ id: r.id, email: r.email, name: r.name, passwordHash: r.password_hash, role: r.role, createdAt: iso(r.created_at), username: opt(r.username) });
export const toProfile = (r: Row): Profile => ({
  id: r.id, username: r.username ?? "", name: r.name, bio: r.bio ?? "", avatarUrl: opt(r.avatar_url), website: opt(r.website),
  accountType: r.account_type === "business" || r.account_type === "creator" ? r.account_type : "person", isDemo: !!r.is_demo,
  links: Array.isArray(r.links) && r.links.length ? r.links : undefined,
  ...publicStyle(r.profile_style),
});
export const toPost = (r: Row): Post => ({
  id: r.id, userId: r.user_id, mediaKind: r.media_kind, mediaUrl: r.media_url, storagePath: opt(r.storage_path), caption: r.caption,
  activityId: opt(r.activity_id), archived: !!r.archived, status: r.status, isDemo: !!r.is_demo, createdAt: iso(r.created_at),
  sponsored: !!r.sponsored,
  format: r.format === "reel" ? "reel" : "post", aspect: opt(r.aspect), slides: Array.isArray(r.slides) && r.slides.length ? r.slides : undefined,
});

export const toPrefs = (r: Row): Preferences => ({
  userId: r.user_id, onboarded: r.onboarded, interests: r.interests ?? [], curiousAbout: r.curious_about, typicalDay: r.typical_day,
  budget: r.budget, energy: r.energy, social: r.social, time: r.time_window, learned: r.learned ?? {}, updatedAt: iso(r.updated_at),
  // The column arrives with supabase/057. Without it, the question stays hidden.
  ...("age_range" in r ? { ageRange: cleanAgeRange(r.age_range) ?? null } : {}),
});

export const toActivity = (r: Row): Activity => ({
  id: r.id, title: r.title, summary: r.summary, category: r.category, tags: r.tags ?? [], costTier: Number(r.cost_tier) as Activity["costTier"],
  costText: r.cost_text, timeText: r.time_text, skillLevel: r.skill_level, energy: r.energy, social: r.social, location: opt(r.location),
  howToBegin: r.how_to_begin ?? [], bookingUrl: opt(r.booking_url), media: r.media, sourceUrl: opt(r.source_url), permission: r.permission,
  businessId: opt(r.business_id), submittedBy: opt(r.submitted_by), status: r.status, isDemo: r.is_demo, accessibility: opt(r.accessibility),
  quality: Math.round(Number(r.quality) * 100) / 100, createdAt: iso(r.created_at),
  address: opt(r.address), lat: r.lat == null ? undefined : Number(r.lat), lng: r.lng == null ? undefined : Number(r.lng),
  website: opt(r.website), placeKind: opt(r.place_kind),
});

export const toBusiness = (r: Row): Business => ({ id: r.id, name: r.name, contactEmail: r.contact_email, website: opt(r.website), ownerUserId: r.owner_user_id, createdAt: iso(r.created_at) });
export const toFeedback = (r: Row): Feedback => ({ id: r.id, userId: r.user_id, activityId: r.activity_id, action: r.action, createdAt: iso(r.created_at) });
export const toBoard = (r: Row): BoardItem => ({
  id: r.id, userId: r.user_id, activityId: opt(r.activity_id), postId: opt(r.post_id), title: r.title, state: r.state, theme: r.theme, notes: r.notes, links: r.links ?? [],
  planDate: opt(r.plan_date), ...(r.place ? { place: r.place } : {}), isPrivate: true, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
});
export const toReflection = (r: Row): Reflection => ({
  id: r.id, userId: r.user_id, boardItemId: opt(r.board_item_id), activityId: opt(r.activity_id), enjoyment: Number(r.enjoyment) as Reflection["enjoyment"],
  wouldDoAgain: r.would_do_again, text: r.text, createdAt: iso(r.created_at),
});
export const toReport = (r: Row): Report => ({ id: r.id, userId: r.user_id, activityId: r.activity_id, reason: r.reason, status: r.status, createdAt: iso(r.created_at) });

export async function insertUser(tx: Tx, u: User) {
  await tx.query("insert into users (id,email,name,password_hash,role,created_at) values ($1,$2,$3,$4,$5,$6)", [u.id, u.email, u.name, u.passwordHash, u.role, u.createdAt]);
}

export async function insertBusiness(tx: Tx, b: Business) {
  await tx.query("insert into businesses (id,name,contact_email,website,owner_user_id,created_at) values ($1,$2,$3,$4,$5,$6)", [b.id, b.name, b.contactEmail, b.website ?? null, b.ownerUserId ?? null, b.createdAt]);
}

export async function insertActivity(tx: Tx, a: Activity) {
  await tx.query(
    `insert into activities (id,title,summary,category,tags,cost_tier,cost_text,time_text,skill_level,energy,social,location,how_to_begin,booking_url,media,source_url,permission,business_id,submitted_by,status,is_demo,accessibility,quality,created_at,address,lat,lng,website,place_kind)
     values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15::jsonb,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29) on conflict (id) do nothing`,
    [a.id, a.title, a.summary, a.category, json(a.tags), a.costTier, a.costText, a.timeText, a.skillLevel, a.energy, a.social, a.location ?? null, json(a.howToBegin),
      a.bookingUrl ?? null, json(a.media), a.sourceUrl ?? null, a.permission, a.businessId ?? null, a.submittedBy ?? null, a.status, a.isDemo, a.accessibility ?? null, a.quality, a.createdAt,
      a.address ?? null, a.lat ?? null, a.lng ?? null, a.website ?? null, a.placeKind ?? null],
  );
}

/** Inserts many activities at once (much faster than one by one over a network connection). */
export async function insertActivities(tx: Tx, list: Activity[], chunk = 100) {
  for (let i = 0; i < list.length; i += chunk) {
    const rows = list.slice(i, i + chunk);
    const params: unknown[] = [];
    const values = rows.map((a) => {
      const b = params.length;
      params.push(a.id, a.title, a.summary, a.category, json(a.tags), a.costTier, a.costText, a.timeText, a.skillLevel, a.energy, a.social, a.location ?? null, json(a.howToBegin),
        a.bookingUrl ?? null, json(a.media), a.sourceUrl ?? null, a.permission, a.businessId ?? null, a.submittedBy ?? null, a.status, a.isDemo, a.accessibility ?? null, a.quality, a.createdAt,
        a.address ?? null, a.lat ?? null, a.lng ?? null, a.website ?? null, a.placeKind ?? null);
      const cast: Record<number, string> = { 5: "::jsonb", 13: "::jsonb", 15: "::jsonb" };
      return "(" + Array.from({ length: 29 }, (_, k) => `$${b + k + 1}${cast[k + 1] ?? ""}`).join(",") + ")";
    });
    await tx.query(
      `insert into activities (id,title,summary,category,tags,cost_tier,cost_text,time_text,skill_level,energy,social,location,how_to_begin,booking_url,media,source_url,permission,business_id,submitted_by,status,is_demo,accessibility,quality,created_at,address,lat,lng,website,place_kind)
       values ${values.join(",")} on conflict (id) do nothing`,
      params,
    );
  }
}

export async function savePrefsRow(tx: Tx, p: Preferences) {
  await tx.query(
    `insert into preferences (user_id,onboarded,interests,curious_about,typical_day,budget,energy,social,time_window,learned,updated_at)
     values ($1,$2,$3::jsonb,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)
     on conflict (user_id) do update set onboarded=excluded.onboarded, interests=excluded.interests, curious_about=excluded.curious_about,
       typical_day=excluded.typical_day, budget=excluded.budget, energy=excluded.energy, social=excluded.social, time_window=excluded.time_window,
       learned=excluded.learned, updated_at=excluded.updated_at`,
    [p.userId, p.onboarded, json(p.interests), p.curiousAbout, p.typicalDay, p.budget, p.energy, p.social, p.time, json(p.learned), p.updatedAt],
  );
}

export async function insertBoard(tx: Tx, b: BoardItem) {
  await tx.query(
    "insert into board_items (id,user_id,activity_id,post_id,title,state,theme,notes,links,plan_date,created_at,updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12)",
    [b.id, b.userId, b.activityId ?? null, b.postId ?? null, b.title, b.state, b.theme, b.notes, json(b.links), b.planDate ?? null, b.createdAt, b.updatedAt],
  );
}

export async function updateBoardRow(tx: Tx, b: BoardItem) {
  await tx.query("update board_items set title=$2,state=$3,theme=$4,notes=$5,links=$6::jsonb,plan_date=$7,updated_at=$8 where id=$1", [b.id, b.title, b.state, b.theme, b.notes, json(b.links), b.planDate ?? null, b.updatedAt]);
}

export async function insertPost(tx: Tx, p: Post) {
  await tx.query(
    "insert into posts (id,user_id,media_kind,media_url,storage_path,caption,activity_id,archived,status,is_demo,created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
    [p.id, p.userId, p.mediaKind, p.mediaUrl, p.storagePath ?? null, p.caption, p.activityId ?? null, p.archived, p.status, p.isDemo, p.createdAt],
  );
}
