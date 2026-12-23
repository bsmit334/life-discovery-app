// Saved trips (/trip/[id]). The person who made one and the friends on it can read and change it; nobody else can.
// Online the tables arrive with supabase/046_trips.sql; until then tripsOn() is false and the pages keep the plain date button.
import crypto from "node:crypto";
import { db, newId, now, type Row, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { mutualSql, notBlockedSql } from "./going";
import { km } from "./geo";
import { guideFor } from "./guides";
import { localizeGuide } from "./localize";
import { notify, niceDate } from "./notifications";
import { toProfile } from "./repo";
import { allPublished, getActivity, listBoard, saveToBoard, updateBoardItem } from "./services";
import { thumbOf } from "./listed";
import { CITIES, cityOfId, DEFAULT_CITY, type CityId } from "./cities";
import { tripMeta } from "./trips";
import { extrasFor } from "./tripExtras";
import { emptyTrip, fromDayTrip, fromGuide, guideDays, withChoices } from "./tripStart";
import { applyOp, TripError, type Trip, type TripData, type TripIdea, type TripOp } from "./tripPlan";
import type { Activity } from "./types";

const MAX_TRIPS = 60;
const MAX_PEOPLE = 20;
const tidy = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : undefined);
const code = () => crypto.randomBytes(9).toString("base64url");
const parse = (v: unknown): TripData => (typeof v === "string" ? JSON.parse(v) : v) as TripData;
const notFound = () => new AppError(404, "This trip isn't available. It may have been deleted, or you're not on it.");

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    if (e instanceof TripError) throw new AppError(400, e.message);
    throw e;
  }
}

export async function tripsOn(): Promise<boolean> {
  return !!(await (await db()).query("select to_regclass('public.trip_members') as t"))[0]?.t;
}

const REACH = "(t.user_id = $2 or exists (select 1 from trip_members m where m.trip_id = t.id and m.user_id = $2))";
async function rowFor(tx: Tx, userId: string, id: string, lock = false): Promise<Row> {
  const [r] = await tx.query(`select t.* from trips t where t.id = $1 and ${REACH}${lock ? " for update of t" : ""}`, [id, userId]);
  if (!r) throw notFound();
  return r;
}
async function view(tx: Tx, r: Row, userId: string): Promise<Trip> {
  const people = await tx.query("select u.* from users u where u.id = $2 or u.id in (select user_id from trip_members where trip_id = $1) order by (u.id = $2) desc, u.name", [r.id, r.user_id]);
  return {
    id: r.id, title: r.title, place: r.place, startDate: day(r.start_date), activityId: r.activity_id ?? undefined, data: parse(r.data), version: Number(r.version),
    owner: r.user_id === userId, ownerId: r.user_id, inviteCode: r.invite_code,
    people: people.map(toProfile).map((p) => ({ id: p.id, username: p.username, name: p.name || p.username, avatarUrl: p.avatarUrl })),
  };
}

export async function getTrip(userId: string, id: string): Promise<Trip> {
  return guard(async () => { const d = await db(); return view(d, await rowFor(d, userId, id), userId); });
}

export interface TripCardInfo { id: string; title: string; startDate?: string; days: number; activityId?: string; people: number }
/** Your trips and the ones you were added to, soonest first and undated ones last. Empty while trips aren't switched on. */
export async function listTrips(userId: string): Promise<TripCardInfo[]> {
  try {
    const rows = await (await db()).query(
      `select t.id, t.title, t.start_date, t.activity_id, jsonb_array_length(t.data->'days') as days, (select count(*)::int from trip_members m where m.trip_id = t.id) as others
         from trips t where t.user_id = $1 or exists (select 1 from trip_members m where m.trip_id = t.id and m.user_id = $1) order by t.start_date nulls last, t.created_at desc`, [userId]);
    return rows.map((r) => ({ id: r.id, title: r.title, startDate: day(r.start_date), activityId: r.activity_id ?? undefined, days: Number(r.days), people: Number(r.others) + 1 }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

// ---------- starting ----------

const cityOf = (id: string): CityId => { const c = cityOfId(id); return c === "any" ? DEFAULT_CITY : c; };
/** What /trip/new shows, and what the first draft is made from. Null when it isn't a trip. */
export async function startFrom(activityId: string, userId: string, city: CityId): Promise<{ activity: Activity; title: string; place: string; days: number; planned: boolean; data: () => TripData } | null> {
  const a = await getActivity(activityId, userId).catch(() => null);
  if (!a || a.status !== "published") return null;
  const g = guideFor(a.id);
  if (g?.kind === "bigtrip") {
    const own = localizeGuide(g, city);
    return { activity: a, title: a.title, place: (g as { place?: string }).place ?? "", days: guideDays(own), planned: fromGuide(own).days.some((d) => d.stops.length), data: () => fromGuide(own) };
  }
  const m = tripMeta(a.id);
  if (!m) return null;
  const data = fromDayTrip(a, m, CITIES[cityOf(a.id)].name);
  // Search near the town, not at a street number.
  const parts = (a.address ?? "").split(",").map((s) => s.trim());
  const town = parts.filter((s) => s && !/^(ON|QC)$|\d|\b(Dr|Rd|St|Ave)$/.test(s)).pop();
  return { activity: a, title: a.title.replace(/^Day trip: /, ""), place: [town || m.region, parts.includes("QC") ? "Quebec" : "Ontario"].join(", "), days: data.days.length, planned: true, data: () => data };
}

export async function createTrip(userId: string, input: { activityId?: unknown; title?: unknown; place?: unknown; startDate?: unknown; days?: unknown; people?: unknown; budget?: unknown; blank?: unknown }, city: CityId): Promise<{ id: string }> {
  return guard(async () => {
    const d = await db();
    const [{ n }] = await d.query("select count(*)::int as n from trips where user_id = $1", [userId]);
    if (n >= MAX_TRIPS) throw new AppError(400, `You can have up to ${MAX_TRIPS} trips. Delete an old one first.`);
    const from = typeof input.activityId === "string" ? await startFrom(input.activityId, userId, city) : null;
    if (input.activityId && !from) throw new AppError(404, "That trip isn't available.");
    const place = tidy(input.place, 100) || from?.place || "";
    const title = tidy(input.title, 100) || from?.title || place;
    if (!title) throw new AppError(400, "Say where you're going, or give the trip a name.");
    const startDate = isDate(input.startDate) ? input.startDate : null;
    const data = withChoices(from && input.blank !== true ? from.data() : emptyTrip(), input);
    const id = newId("trp");
    await d.query("insert into trips (id, user_id, activity_id, title, place, start_date, data, invite_code, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$9)",
      [id, userId, from?.activity.id ?? null, title, place, startDate, JSON.stringify(data), code(), now()]);
    if (from) {
      const item = await saveToBoard(userId, from.activity.id, "planning");
      if (startDate) await updateBoardItem(userId, item.id, { planDate: startDate });
    }
    return { id };
  });
}

// ---------- changing ----------

/** Name, place and first day. The rest of the trip goes through changeTrip. */
export async function editTrip(userId: string, id: string, input: { title?: unknown; place?: unknown; startDate?: unknown }): Promise<Trip> {
  return guard(async () => {
    const d = await db();
    const out = await d.transaction(async (tx) => {
      const r = await rowFor(tx, userId, id, true);
      const was = day(r.start_date);
      const title = tidy(input.title, 100) || r.title;
      const place = input.place !== undefined ? tidy(input.place, 100) : r.place;
      if (input.startDate && !isDate(input.startDate)) throw new AppError(400, "Pick a day from the calendar.");
      const start = input.startDate === undefined ? was : isDate(input.startDate) ? input.startDate : undefined;
      const [row] = await tx.query("update trips set title = $2, place = $3, start_date = $4, version = version + 1, updated_at = $5 where id = $1 returning *", [id, title, place, start ?? null, now()]);
      return { trip: await view(tx, row, userId), was };
    });
    const t = out.trip;
    if (t.startDate !== out.was) {
      if (t.activityId) await syncBoard(t.ownerId, t.activityId, out.was, t.startDate);
      for (const p of t.people) if (p.id !== userId && t.startDate) await notify(p.id, { kind: "plan_change", title: `${t.title} now starts ${niceDate(t.startDate)}`, url: `/trip/${t.id}`, dedupe: `trip:${t.id}:${t.startDate}` });
    }
    return t;
  });
}
/** The save on the Life Board counts down to the same day, unless they gave it a day of its own. */
async function syncBoard(ownerId: string, activityId: string, was: string | undefined, to: string | undefined) {
  const item = (await listBoard(ownerId)).find((b) => b.activityId === activityId);
  if (item && (item.planDate ?? "") === (was ?? "")) await updateBoardItem(ownerId, item.id, { planDate: to ?? "" });
}

export async function changeTrip(userId: string, id: string, op: TripOp): Promise<Trip> {
  return guard(async () => (await db()).transaction(async (tx) => {
    const r = await rowFor(tx, userId, id, true);
    if (!op || typeof op !== "object") throw new AppError(400, "Something went wrong. Try that again.");
    const data = applyOp(parse(r.data), op);
    const [row] = await tx.query("update trips set data = $2::jsonb, version = version + 1, updated_at = $3 where id = $1 returning *", [id, JSON.stringify(data), now()]);
    return view(tx, row, userId);
  }));
}

export async function deleteTrip(userId: string, id: string): Promise<{ ok: true }> {
  return guard(async () => {
    const d = await db();
    const r = await rowFor(d, userId, id);
    if (r.user_id !== userId) throw new AppError(403, "Only the person who made this trip can delete it. You can leave it instead.");
    await d.query("delete from trips where id = $1 and user_id = $2", [id, userId]);
    if (r.activity_id && r.start_date) await syncBoard(userId, r.activity_id, day(r.start_date), undefined);
    return { ok: true };
  });
}

// ---------- friends ----------

async function addMember(tx: Tx, tripId: string, userId: string) {
  const [{ n }] = await tx.query("select count(*)::int as n from trip_members where trip_id = $1", [tripId]);
  if (n + 1 >= MAX_PEOPLE) throw new AppError(400, `A trip can have up to ${MAX_PEOPLE} people planning it.`);
  return (await tx.query("insert into trip_members (trip_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing returning user_id", [tripId, userId, now()])).length > 0;
}
/** Everyone counted in the trip's cost: at least the people planning it. */
async function countPeople(tx: Tx, id: string) {
  const [r] = await tx.query("select t.data, (select count(*)::int from trip_members m where m.trip_id = t.id) + 1 as n from trips t where t.id = $1", [id]);
  const data = parse(r.data);
  if (data.people < r.n) await tx.query("update trips set data = $2::jsonb where id = $1", [id, JSON.stringify({ ...data, people: r.n })]);
  await tx.query("update trips set version = version + 1 where id = $1", [id]);
}

/** Friends (people who follow each other) can be added by anyone on the trip. */
export async function inviteToTrip(userId: string, id: string, usernames: unknown): Promise<Trip> {
  return guard(async () => {
    const names = [...new Set((Array.isArray(usernames) ? usernames : []).filter((n): n is string => typeof n === "string").map((n) => n.toLowerCase().replace(/^@/, "")))].slice(0, MAX_PEOPLE);
    if (!names.length) throw new AppError(400, "Pick a friend to add.");
    const out = await (await db()).transaction(async (tx) => {
      const r = await rowFor(tx, userId, id, true);
      const found = await tx.query(`select u.id from users u where u.username = any($2::text[]) and ${mutualSql("$1", "u.id")} and ${notBlockedSql("$1", "u.id")} and ${notBlockedSql("$3", "u.id")}`, [userId, names, r.user_id]);
      if (found.length < names.length) throw new AppError(400, "You can only add friends (people you follow who follow you back). Send the link to anyone else.");
      const added: string[] = [];
      for (const f of found) if (f.id !== r.user_id && (await addMember(tx, id, f.id))) added.push(f.id);
      await countPeople(tx, id);
      return { trip: await view(tx, await rowFor(tx, userId, id), userId), added };
    });
    const me = out.trip.people.find((p) => p.id === userId)?.name ?? "A friend";
    for (const f of out.added) await notify(f, { kind: "plan_invite", title: `${me} added you to a trip: ${out.trip.title}`, body: "Have a look, and add your own ideas.", url: `/trip/${id}`, dedupe: `tripadd:${id}` });
    return out.trip;
  });
}

const byCode = async (tx: Tx, userId: string, id: string, c: unknown): Promise<Row | null> => {
  if (typeof c !== "string" || !c) return null;
  const [r] = await tx.query(`select t.*, u.name as owner_name from trips t join users u on u.id = t.user_id where t.id = $1 and t.invite_code = $2 and ${notBlockedSql("$3", "t.user_id")}`, [id, c, userId]);
  return r ?? null;
};
/** What someone sees before they join from a link: the name, where and when. Never the stops or addresses. */
export async function peekTrip(userId: string, id: string, c: unknown): Promise<{ title: string; place: string; startDate?: string; days: number; from: string } | null> {
  return guard(async () => {
    const r = await byCode(await db(), userId, id, c);
    return r && { title: r.title, place: r.place, startDate: day(r.start_date), days: parse(r.data).days.length, from: r.owner_name };
  });
}
export async function joinTrip(userId: string, id: string, c: unknown): Promise<Trip> {
  return guard(async () => {
    const out = await (await db()).transaction(async (tx) => {
      const r = await byCode(tx, userId, id, c);
      if (!r) throw new AppError(404, "This link doesn't work any more. Ask for a new one.");
      await tx.query("select 1 from trips where id = $1 for update", [id]);
      const isNew = r.user_id !== userId && (await addMember(tx, id, userId));
      if (isNew) await countPeople(tx, id);
      return { trip: await view(tx, await rowFor(tx, userId, id), userId), isNew };
    });
    if (out.isNew) await notify(out.trip.ownerId, { kind: "plan_rsvp", title: `${out.trip.people.find((p) => p.id === userId)?.name ?? "Someone"} joined your trip: ${out.trip.title}`, url: `/trip/${id}`, dedupe: `tripjoin:${id}:${userId}` });
    return out.trip;
  });
}

/** Leave a trip, or take someone off your own. Taking someone off also stops the old link from letting them back in. */
export async function leaveTrip(userId: string, id: string, who?: unknown): Promise<{ ok: true }> {
  return guard(async () => (await db()).transaction(async (tx) => {
    const r = await rowFor(tx, userId, id, true);
    const target = typeof who === "string" ? who : userId;
    if (target === r.user_id) throw new AppError(400, "You made this trip, so you can't leave it. Delete it instead.");
    if (target !== userId && r.user_id !== userId) throw new AppError(403, "Only the person who made this trip can take people off it.");
    await tx.query("delete from trip_members where trip_id = $1 and user_id = $2", [id, target]);
    await tx.query("update trips set version = version + 1, invite_code = $2 where id = $1", [id, target === userId ? r.invite_code : code()]);
    return { ok: true as const };
  }));
}

/** Neither stays on a trip the other made, once one blocks the other. */
export async function leaveTripsOf(a: string, b: string) {
  try {
    const d = await db();
    const rows = await d.query("delete from trip_members m using trips t where t.id = m.trip_id and ((t.user_id = $1 and m.user_id = $2) or (t.user_id = $2 and m.user_id = $1)) returning m.trip_id", [a, b]);
    for (const r of rows) await d.query("update trips set invite_code = $2 where id = $1", [r.trip_id, code()]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

/** For "Download my data". */
export async function exportTrips(userId: string) {
  try {
    const d = await db();
    return {
      made: (await d.query("select title, place, start_date, data, created_at from trips where user_id = $1", [userId])).map((r) => ({ title: r.title, place: r.place, startDate: day(r.start_date), ...parse(r.data) })),
      joined: (await d.query("select t.title from trip_members m join trips t on t.id = m.trip_id where m.user_id = $1", [userId])).map((r) => r.title),
    };
  } catch (e) {
    if (missingTable(e)) return { made: [], joined: [] };
    throw e;
  }
}

// ---------- more options ----------

const NEAR_KM = 40;
const TORONTO = { lat: 43.6453, lng: -79.3806 };
/** Real places to add or swap in: hand-checked ones for big trips, and our own listings close to where they're going. */
export async function ideasFor(trip: Pick<Trip, "activityId">, city: CityId): Promise<TripIdea[]> {
  if (!trip.activityId) return [];
  const extras = extrasFor(trip.activityId);
  if (extras.length) return extras;
  const all = await allPublished(cityOfId(trip.activityId) === "any" ? city : cityOf(trip.activityId));
  const here = all.find((a) => a.id === trip.activityId);
  const at = trip.activityId === "gd_trip-toronto-weekend" ? TORONTO : here?.lat != null && here.lng != null ? { lat: here.lat, lng: here.lng } : null;
  if (!at) return [];
  return all
    .filter((a) => a.id !== trip.activityId && a.placeKind === "trip" && a.lat != null && a.lng != null && a.website)
    .map((a) => ({ a, far: km(at, { lat: a.lat!, lng: a.lng! }) }))
    .filter((x) => x.far <= NEAR_KM)
    .sort((x, y) => x.far - y.far)
    .slice(0, 12)
    .map(({ a, far }) => ({ key: a.id, kind: "do" as const, title: a.title.replace(/^Day trip: /, ""), about: far < 1 ? "Right beside it" : `About ${Math.round(far)} km away`, link: a.website!, address: a.address ?? "", activityId: a.id, photo: thumbOf(a.media) }));
}
