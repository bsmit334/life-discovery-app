// Creator guides: a creator's list ("My 8 favourite ramen spots") or day plan ("A Saturday in
// Stratford") built from Lively's real places. Each stop carries the creator's own note and,
// optionally, their own photo; Lively fills in the address, hours, map and website.
// Published guides are public (anyone with the link), so creators can share them from their bio.
// Followers save a whole guide to their Life Board in one tap. Counts are totals only, never who.
import { hiddenDemo, notDemoSql } from "./demo";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { getPublishedActivities, saveToBoard } from "./services";
import { getOwnProfile } from "./social";
import { kindOfPath, objectExists, ownsPath, publicUrl } from "./storage";
import { toProfile } from "./repo";
import { localDate } from "./notifications";
import { CITIES, cityOfId, type CityId } from "./cities";
import type { Activity, Profile } from "./types";

export const MAX_GUIDES = 30;
export const MAX_STOPS = 20;
export const NOTE_MAX = 400;

export type GuideKind = "list" | "day";

export interface GuideStopInput {
  activityId: string;
  note?: string;
  photoPath?: string;
  /** Day plans: a time like "10:00" or "Lunch". */
  time?: string;
}

export interface GuideStop {
  activityId: string;
  note: string;
  time: string;
  photoPath?: string;
  /** Filled in from the place at read time. */
  title: string;
  summary: string;
  category: string;
  address?: string;
  website?: string;
  costText: string;
  lat?: number;
  lng?: number;
  photo?: string;
  /** Where the photo came from (the creator's own, or a credited website/Wikimedia photo). */
  photoCredit?: string;
}

export interface CreatorGuide {
  id: string;
  author: Profile;
  title: string;
  intro: string;
  kind: GuideKind;
  city: CityId | "any";
  stops: GuideStop[];
  sponsored: boolean;
  status: "published" | "draft" | "hidden";
  saves: number;
  createdAt: string;
  updatedAt: string;
}

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+\n/g, "\n").trim().slice(0, max);

/** The photo for a stop: the creator's own, else the place's website, Wikimedia or stock photo. */
export function stopPhoto(a: Activity | undefined, photoPath?: string): { photo?: string; credit?: string } {
  if (photoPath) return { photo: publicUrl(photoPath), credit: "creator" };
  if (!a) return {};
  if (a.media.site?.image) return { photo: a.media.site.image, credit: a.media.site.label };
  if (a.media.mapTile) return {};
  return { photo: a.media.large ?? a.media.url };
}

/** Which city a guide is about: the city most of its stops are in. */
function guideCity(ids: string[]): CityId | "any" {
  const n = new Map<string, number>();
  for (const id of ids) {
    const c = cityOfId(id);
    if (c !== "any") n.set(c, (n.get(c) ?? 0) + 1);
  }
  const best = [...n.entries()].sort((a, b) => b[1] - a[1])[0];
  return (best?.[0] as CityId | undefined) ?? "any";
}

export const cityLabel = (c: CityId | "any") => (c === "any" ? "" : CITIES[c].full);

async function cleanStops(userId: string, input: unknown): Promise<{ activityId: string; note: string; time: string; photoPath?: string }[]> {
  if (!Array.isArray(input)) return [];
  if (input.length > MAX_STOPS) throw new AppError(400, `A guide can have up to ${MAX_STOPS} stops.`);
  const raw = input.map((x: GuideStopInput) => ({
    activityId: String(x?.activityId ?? ""),
    note: clean(x?.note, NOTE_MAX),
    time: clean(x?.time, 20),
    photoPath: x?.photoPath ? String(x.photoPath) : undefined,
  }));
  const seen = new Set<string>();
  const stops = raw.filter((s) => s.activityId && !seen.has(s.activityId) && seen.add(s.activityId));
  const places = await getPublishedActivities(stops.map((s) => s.activityId));
  for (const s of stops) {
    if (!places.has(s.activityId)) throw new AppError(400, "One of the stops isn't on Lively any more. Remove it and try again.");
    if (s.photoPath) {
      if (!ownsPath(userId, s.photoPath) || kindOfPath(s.photoPath) !== "image") throw new AppError(400, "Stop photos must be photos you uploaded.");
      if (!(await objectExists(s.photoPath))) throw new AppError(400, "A photo didn't finish uploading. Try again.");
    }
  }
  return stops;
}

async function requireCreator(userId: string): Promise<Profile> {
  const p = await getOwnProfile(userId);
  if (p.accountType !== "creator") throw new AppError(400, "Guides are for Creator accounts. Switch in the Creator studio.");
  return p;
}

function guideTable<T>(fn: () => Promise<T>): Promise<T> {
  return fn().catch((e) => {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  });
}

export async function createGuide(userId: string, input: Record<string, unknown>): Promise<CreatorGuide> {
  await requireCreator(userId);
  return guideTable(async () => {
    const d = await db();
    const [{ n }] = await d.query("select count(*)::int as n from creator_guides where user_id = $1", [userId]);
    if (n >= MAX_GUIDES) throw new AppError(400, `You can have up to ${MAX_GUIDES} guides.`);
    const title = clean(input.title, 90);
    if (!title) throw new AppError(400, "Give your guide a title.");
    const stops = await cleanStops(userId, input.stops);
    const id = newId("gd");
    const at = now();
    await d.query(
      `insert into creator_guides (id, user_id, title, intro, kind, city, stops, sponsored, status, created_at, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,'draft',$9,$9)`,
      [id, userId, title, clean(input.intro, 600), input.kind === "day" ? "day" : "list", guideCity(stops.map((s) => s.activityId)), JSON.stringify(stops), !!input.sponsored, at],
    );
    return (await getGuide(id, userId))!;
  });
}

export async function updateGuide(userId: string, id: string, input: Record<string, unknown>): Promise<CreatorGuide> {
  await requireCreator(userId);
  return guideTable(async () => {
    const d = await db();
    const [row] = await d.query("select * from creator_guides where id = $1 and user_id = $2", [id, userId]);
    if (!row) throw new AppError(404, "Guide not found.");
    const title = input.title === undefined ? row.title : clean(input.title, 90);
    if (!title) throw new AppError(400, "Give your guide a title.");
    const stops = input.stops === undefined ? row.stops : await cleanStops(userId, input.stops);
    let status = row.status as string;
    if (input.status === "published" || input.status === "draft") {
      if (row.status === "hidden") throw new AppError(403, "This guide was taken down. Contact us if you think that's a mistake.");
      if (input.status === "published" && stops.length < 1) throw new AppError(400, "Add at least one stop before you publish.");
      status = input.status;
    }
    await d.query(
      `update creator_guides set title = $3, intro = $4, kind = $5, city = $6, stops = $7::jsonb, sponsored = $8, status = $9, updated_at = $10
        where id = $1 and user_id = $2`,
      [
        id, userId, title, input.intro === undefined ? row.intro : clean(input.intro, 600),
        input.kind === undefined ? row.kind : input.kind === "day" ? "day" : "list",
        guideCity(stops.map((s: { activityId: string }) => s.activityId)), JSON.stringify(stops),
        input.sponsored === undefined ? row.sponsored : !!input.sponsored, status, now(),
      ],
    );
    return (await getGuide(id, userId))!;
  });
}

export async function deleteGuide(userId: string, id: string): Promise<{ ok: true }> {
  await guideTable(() => db().then((d) => d.query("delete from creator_guides where id = $1 and user_id = $2", [id, userId])));
  return { ok: true };
}

async function toGuides(rows: Record<string, any>[]): Promise<CreatorGuide[]> {
  if (!rows.length) return [];
  const places = await getPublishedActivities(rows.flatMap((r) => (r.stops ?? []).map((s: { activityId: string }) => s.activityId)));
  return rows.map((r) => ({
    id: r.id,
    author: toProfile({ id: r.user_id, username: r.username, name: r.name, bio: r.bio, avatar_url: r.avatar_url, account_type: r.account_type, is_demo: r.is_demo }),
    title: r.title, intro: r.intro ?? "", kind: r.kind === "day" ? "day" : "list", city: r.city ?? "any",
    sponsored: !!r.sponsored, status: r.status, saves: Number(r.saves ?? 0),
    createdAt: new Date(r.created_at).toISOString(), updatedAt: new Date(r.updated_at).toISOString(),
    // Places taken off Lively drop out of the guide quietly.
    stops: (r.stops ?? []).flatMap((s: { activityId: string; note: string; time: string; photoPath?: string }) => {
      const a = places.get(s.activityId);
      if (!a) return [];
      const ph = stopPhoto(a, s.photoPath);
      return [{
        activityId: a.id, note: s.note ?? "", time: s.time ?? "", photoPath: s.photoPath,
        title: a.title, summary: a.summary, category: a.category, address: a.address, website: a.website, costText: a.costText,
        lat: a.lat, lng: a.lng, photo: ph.photo, photoCredit: ph.credit,
      }];
    }),
  }));
}

const GUIDE_SQL = `select g.*, u.username, u.name, u.bio, u.avatar_url, u.account_type, u.is_demo,
  (select count(*)::int from guide_saves s where s.guide_id = g.id) as saves
  from creator_guides g join users u on u.id = g.user_id`;

/** A guide as the viewer may see it: published guides by creators for everyone, drafts for the author. */
export async function getGuide(id: string, viewerId: string | null): Promise<CreatorGuide | null> {
  try {
    const [row] = await (await db()).query(`${GUIDE_SQL} where g.id = $1`, [id]);
    if (!row || hiddenDemo(row.user_id)) return null;
    const mine = !!viewerId && row.user_id === viewerId;
    if (!mine && (row.status !== "published" || row.account_type !== "creator")) return null;
    return (await toGuides([row]))[0];
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

/** A creator's guides: published ones for others, every guide for the creator. */
export async function guidesBy(userId: string, viewerId: string | null): Promise<CreatorGuide[]> {
  try {
    const mine = viewerId === userId;
    const rows = await (await db()).query(
      `${GUIDE_SQL} where g.user_id = $1 and ${notDemoSql("u.id")} ${mine ? "" : "and g.status = 'published' and u.account_type = 'creator'"} order by g.updated_at desc limit ${MAX_GUIDES}`,
      [userId],
    );
    return toGuides(rows);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Published guides featuring a place (for its page). */
export async function guidesWithPlace(activityId: string, limit = 6): Promise<CreatorGuide[]> {
  try {
    const rows = await (await db()).query(
      `${GUIDE_SQL} where g.status = 'published' and ${notDemoSql("u.id")} and u.account_type = 'creator' and g.stops @> $1::jsonb order by g.updated_at desc limit $2`,
      [JSON.stringify([{ activityId }]), limit],
    );
    return toGuides(rows);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/**
 * Save a whole guide: every stop goes on the viewer's Life Board, and the guide becomes a board of
 * its own (named after the guide) when extra boards are switched on. Saving twice is harmless.
 */
export async function saveGuide(viewerId: string, guideId: string): Promise<{ saved: number; boardId?: string }> {
  const g = await getGuide(guideId, viewerId);
  if (!g) throw new AppError(404, "Guide not found.");
  const items = [];
  for (const s of g.stops) items.push(await saveToBoard(viewerId, s.activityId, "want_to_try"));
  const d = await db();
  await d.query("insert into guide_saves (guide_id, user_id, created_at) values ($1, $2, $3) on conflict do nothing", [g.id, viewerId, now()]);
  let boardId: string | undefined;
  if (g.author.id !== viewerId) {
    try {
      const { createBoard } = await import("./boards");
      const name = `${g.title}`.slice(0, 60);
      const [existing] = await d.query("select id from life_boards where user_id = $1 and name = $2 limit 1", [viewerId, name]);
      boardId = existing?.id ?? (await createBoard(viewerId, { name, itemIds: items.map((i) => i.id) })).id;
    } catch {
      // Extra boards off, or at the board limit: the stops are on the main board, which is enough.
    }
  }
  return { saved: items.length, boardId };
}

export interface GuideStats { id: string; title: string; status: string; stops: number; saves: number; visits30: number }

/** Studio: each guide with its saves and visits in the last 30 days. Totals only. */
export async function guideStats(userId: string): Promise<GuideStats[]> {
  const guides = await guidesBy(userId, userId);
  if (!guides.length) return [];
  let visits = new Map<string, number>();
  try {
    const rows = await (await db()).query(
      "select target_id, sum(guests + members)::int n from page_visits where kind = 'guide' and target_id = any($1::text[]) and day > $2::date - 30 group by target_id",
      [guides.map((g) => g.id), localDate()],
    );
    visits = new Map(rows.map((r) => [r.target_id, Number(r.n)]));
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return guides.map((g) => ({ id: g.id, title: g.title, status: g.status, stops: g.stops.length, saves: g.saves, visits30: visits.get(g.id) ?? 0 }));
}

/** Public, published guides for the sitemap. */
export async function publishedGuideIds(limit = 5000): Promise<{ id: string; updatedAt: string }[]> {
  try {
    const rows = await (await db()).query(
      "select g.id, g.updated_at from creator_guides g join users u on u.id = g.user_id where g.status = 'published' and u.account_type = 'creator' and not coalesce(u.is_demo, false) order by g.updated_at desc limit $1",
      [limit],
    );
    return rows.map((r) => ({ id: r.id, updatedAt: new Date(r.updated_at).toISOString() }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}
