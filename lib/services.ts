import { forgetAnswers } from "./dateAskStore";
import { everydayRank, isMainstreamEatery } from "./chains";
// Domain operations. Every function that touches user data takes the acting
// userId and enforces ownership here, so API routes and pages can't forget to.
import { citySql, DEFAULT_CITY, type CityId } from "./cities";
import crypto from "node:crypto";
import { db, listingsVersion, newId, now, type Tx } from "./db";
import { checkPassword, hashPassword, hashSession, MAX_PASSWORD, NO_ACCOUNT_HASH, sessionKeys, verifyPassword } from "./password";
import { buildFeed, defaultPreferences, type FriendPicks } from "./recommend";
import { fade, forget, learn, learnedList, learnFromReflection, type Learned, type Signal } from "./taste";
import { topicsOf, type About } from "./topics";
import { photosInMemory, sitePhotoMap } from "./sitephoto";
import { present } from "./listed";
import { localizeActivity } from "./localize";
import { NOT_LISTED } from "./notListed";
import { oncePerPlace } from "./samePlace";
import { feedHistory, shownBefore, track, trackFromClient, viewedBefore, type EventType } from "./analytics";
import {
  insertActivity, insertBoard, insertBusiness, insertUser, savePrefsRow, toActivity, toBoard, toBusiness, toFeedback,
  toPrefs, toReflection, toReport, toUser, updateBoardRow,
} from "./repo";
import { getBoardStyle, ownUploadsIn } from "./boardStyle";
import { deleteJourneyPhoto, journeyPaths, listJourneyPhotos } from "./journey";
import { cityToday } from "./dates";
import type { Activity, BoardItem, BoardState, Category, FeedbackAction, Preferences, Reflection, User } from "./types";
import { BOARD_STATES, CATEGORIES } from "./types";
import { cleanBudget } from "./ownRange";

import { afterPage } from "./afterPage";
import { markOf, ROW_MARK, TABLE_MARK } from "./sameRows";
import { AppError } from "./errors";
import { cleanPlace, type OwnPlace } from "./place";
import { screenProfileText } from "./moderationServer";
import { removeObject, removePrivate, removeUserFiles } from "./storage";
import { exportPlansAndGoals } from "./plans";
import { exportTrust } from "./trust";
import { cleanAgeRange } from "./ageRange";
export { AppError };

const SESSION_DAYS = 30;

export type PublicUser = Pick<User, "id" | "email" | "name" | "role"> & { username: string; avatarUrl?: string };
const toPublic = (u: User): PublicUser => ({ id: u.id, email: u.email, name: u.name, role: u.role, username: u.username ?? "" });

// ---------- auth ----------

export async function signup(input: { email: string; name: string; password: string }): Promise<PublicUser> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim().slice(0, 60);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, "Please enter a valid email.");
  if (!name) throw new AppError(400, "Please enter a first name.");
  checkPassword(input.password);
  await screenProfileText(null, "name", name);
  const d = await db();
  return d.transaction(async (tx) => {
    if ((await tx.query("select 1 from users where email = $1", [email])).length) throw new AppError(409, "An account with that email already exists.");
    const user: User = { id: newId("usr"), email, name, passwordHash: hashPassword(input.password), role: "user", createdAt: now() };
    await insertUser(tx, user);
    user.username = await (await import("./social")).assignUsername(tx, user.id, name);
    await savePrefsRow(tx, defaultPreferences(user.id));
    return toPublic(user);
  });
}

export async function login(emailRaw: string, password: string): Promise<{ token: string; user: PublicUser }> {
  const email = emailRaw.trim().toLowerCase();
  const d = await db();
  const [row] = await d.query("select * from users where email = $1", [email]);
  const user = row && toUser(row);
  // Check a password either way, so the time taken doesn't reveal who has an account.
  const right = verifyPassword(password.slice(0, MAX_PASSWORD), user?.passwordHash ?? NO_ACCOUNT_HASH);
  if (!user || !right) throw new AppError(401, "Email or password is incorrect.");
  if (row.suspended_at) throw new AppError(403, "This account is suspended for breaking the community guidelines. You can appeal from the Contact page.");
  const token = crypto.randomBytes(32).toString("hex");
  await d.query("delete from sessions where expires_at < now()");
  await d.query("insert into sessions (token,user_id,expires_at) values ($1,$2,$3)", [hashSession(token), user.id, new Date(Date.now() + SESSION_DAYS * 864e5).toISOString()]);
  return { token, user: toPublic(user) };
}

export async function logout(token: string) {
  await (await db()).query("delete from sessions where token = any($1::text[])", [sessionKeys(token)]);
}

/** Whoever is logged in. `onboarded` comes along because every page checks it: one trip to the database instead of two. */
export type SessionUser = PublicUser & { onboarded: boolean };
export async function userFromSession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  const [row] = await (await db()).query("select u.*, coalesce(p.onboarded, false) as onboarded from sessions s join users u on u.id = s.user_id left join preferences p on p.user_id = u.id where s.token = any($1::text[]) and s.expires_at > now()", [sessionKeys(token)]);
  return row && !row.suspended_at ? { ...toPublic(toUser(row)), avatarUrl: (row.avatar_url as string | null) ?? undefined, onboarded: !!row.onboarded } : null;
}

/** The key this login is stored under, for things tied to a device (phone alerts). */
export async function storedSession(token: string): Promise<string> {
  const [r] = await (await db()).query("select token from sessions where token = any($1::text[]) limit 1", [sessionKeys(token)]);
  return r?.token ?? "";
}

async function requireAdmin(tx: Tx, userId: string) {
  const [row] = await tx.query("select role from users where id = $1", [userId]);
  if (!row || row.role !== "admin") throw new AppError(403, "Admins only.");
}

// ---------- preferences ----------

async function prefsFor(tx: Tx, userId: string): Promise<Preferences> {
  const [row] = await tx.query("select * from preferences where user_id = $1", [userId]);
  if (!row) return defaultPreferences(userId);
  const p = toPrefs(row);
  p.learned = fade(p.learned, p.updatedAt);
  return p;
}

/** Change what's been learned about someone. Saving the date with it is what lets old tastes fade. */
async function teach(tx: Tx, userId: string, change: (p: Preferences) => void): Promise<void> {
  const p = await prefsFor(tx, userId);
  change(p);
  p.updatedAt = now();
  await savePrefsRow(tx, p);
}

export async function getPreferences(userId: string): Promise<Preferences> {
  return prefsFor(await db(), userId);
}

/** "What Lively has learned", for Settings. */
export async function getLearned(userId: string): Promise<Learned[]> {
  return learnedList((await getPreferences(userId)).learned);
}
export async function forgetLearned(userId: string, key: unknown): Promise<Learned[]> {
  await (await db()).transaction((tx) => teach(tx, userId, (p) => { forget(p, String(key)); }));
  return getLearned(userId);
}

const ENERGIES = ["low", "medium", "high", "any"];
const SOCIALS = ["solo", "social", "either"];
const TIMES = ["evening", "weekend", "flexible"];

export async function savePreferences(userId: string, input: Partial<Preferences>): Promise<Preferences> {
  return (await db()).transaction(async (tx) => {
    const p = await prefsFor(tx, userId);
    if (input.interests) p.interests = input.interests.filter((c): c is Category => (CATEGORIES as readonly string[]).includes(c));
    if (typeof input.curiousAbout === "string") p.curiousAbout = input.curiousAbout.slice(0, 500);
    if (typeof input.typicalDay === "string") p.typicalDay = input.typicalDay.slice(0, 500);
    p.budget = cleanBudget(input.budget) ?? p.budget;
    if (input.energy && ENERGIES.includes(input.energy)) p.energy = input.energy;
    if (input.social && SOCIALS.includes(input.social)) p.social = input.social;
    if (input.time && TIMES.includes(input.time)) p.time = input.time;
    if (typeof input.onboarded === "boolean") p.onboarded = input.onboarded;
    p.updatedAt = now();
    await savePrefsRow(tx, p);
    const age = cleanAgeRange(input.ageRange);
    if (age !== undefined && p.ageRange !== undefined) {
      await tx.query("update preferences set age_range = $2 where user_id = $1", [userId, age]);
      p.ageRange = age;
    }
    return p;
  });
}

/** "Reset my recommendations": clears learned signals and feedback, keeps explicit answers. */
export async function resetLearning(userId: string) {
  await (await db()).transaction(async (tx) => {
    const p = await prefsFor(tx, userId);
    p.learned = {};
    await savePrefsRow(tx, p);
    await tx.query("delete from feedback where user_id = $1", [userId]);
  });
  // Also forget what they've been shown, so nothing carries over into the fresh start.
  await (await db()).query("delete from events where user_id = $1", [userId]).catch(() => {});
}

// ---------- feed & feedback ----------

const LISTINGS_FRESH_MS = 2 * 60_000;
/** Older than this and a page waits for a new copy. Long, because the first visit after a quiet spell used to wait for all of them. */
const LISTINGS_MAX_MS = 6 * 3600_000;
const keptListings = new Map<CityId, { at: number; v: number; list: Activity[]; mark: string; rows: Record<string, unknown>[]; photos: Map<string, string>; renewing?: boolean }>();

/**
 * Every published listing for one city (plus the ones that suit any city). There are thousands and nearly
 * every page needs them, so each server keeps them in memory: changes made on this server show at once,
 * changes made on another one within about two minutes, or on the second page after a quiet spell. Shared between visitors: never edit an item in place.
 */
export async function allPublished(city: CityId = DEFAULT_CITY): Promise<Activity[]> {
  await db(); // a first start adds listings: count those before looking at what we kept
  const kept = keptListings.get(city);
  const v = listingsVersion();
  if (kept && kept.v === v) {
    const age = Date.now() - kept.at;
    // New photos count as newer too: the listings carry them.
    if (age < LISTINGS_FRESH_MS && kept.photos === photosInMemory()) return [...kept.list];
    // A little old: answer now, and fetch a newer copy for the next page.
    if (age < LISTINGS_MAX_MS) {
      if (!kept.renewing) {
        kept.renewing = true;
        afterPage(() => renewPublished(city, v).finally(() => { kept.renewing = false; }));
      }
      return [...kept.list];
    }
  }
  return [...await loadOnce(city, v)];
}

const loadingListings = new Map<string, Promise<Activity[]>>();
/** Two pages asking at the same moment share one read. */
function loadOnce(city: CityId, v: number): Promise<Activity[]> {
  const key = `${city}:${v}`;
  let p = loadingListings.get(key);
  if (!p) loadingListings.set(key, p = loadPublished(city, v).finally(() => loadingListings.delete(key)));
  return p;
}

const publishedIn = (city: CityId) => `from activities a where status = 'published' and ${citySql(city)}`;
/** A newer copy, unless nothing changed: then the one we have is as good as new. */
async function renewPublished(city: CityId, v: number): Promise<unknown> {
  const kept = keptListings.get(city);
  const [[now], photos] = await Promise.all([(await db()).query(`select ${TABLE_MARK("a")} ${publishedIn(city)}`), sitePhotoMap()]);
  if (kept?.v !== v || kept.mark !== now.mark) return loadPublished(city, v);
  // Only a photo changed: put it on the rows we have. New photos are found all day, and must not mean reading everything again.
  if (kept.photos !== photos) keepPublished(city, v, kept.rows, kept.mark, photos);
  else kept.at = Date.now();
}

/** Check the copies this server already has. Never reads a city nobody here has asked for (app/api/cron/warm). */
export async function renewKept(): Promise<void> {
  for (const [city, kept] of keptListings) if (kept.v === listingsVersion() && Date.now() - kept.at >= LISTINGS_FRESH_MS) await renewPublished(city, kept.v);
}

async function loadPublished(city: CityId, v: number): Promise<Activity[]> {
  const [rows, photos] = await Promise.all([(await db()).query(`select a.*, ${ROW_MARK("a")} ${publishedIn(city)}`), sitePhotoMap()]);
  return keepPublished(city, v, rows, markOf(rows), photos);
}

function keepPublished(city: CityId, v: number, rows: Record<string, unknown>[], mark: string, photos: Map<string, string>): Activity[] {
  // Chains and fast-food brands stay out of discovery (feed, Guide, search, related places).
  // Shared guides read for the city being browsed, here as on their own pages, and a place two sources both list shows once.
  const list = oncePerPlace(rows.map((r) => localizeActivity(present(r, photos), city)).filter((a) => !NOT_LISTED.has(a.id) && !(a.placeKind === "eatery" && isMainstreamEatery(a))));
  keptListings.set(city, { at: Date.now(), v, list, mark, rows, photos });
  return list;
}

/** Every place in a city that has a spot on the map. */
export async function mapPlaces(city: CityId = DEFAULT_CITY): Promise<Activity[]> {
  return (await allPublished(city)).filter((a) => a.lat != null && a.lng != null);
}

/** `refreshedAt`: when they last pulled down for a fresh feed (lib/freshness.ts). */
export async function getFeed(userId: string, city: CityId = DEFAULT_CITY, refreshedAt = 0) {
  const d = await db();
  const [activities, prefs, feedback, board, history, friends, shown] = await Promise.all([
    allPublished(city),
    prefsFor(d, userId),
    d.query("select * from feedback where user_id = $1", [userId]).then((r) => r.map(toFeedback)),
    d.query("select * from board_items where user_id = $1", [userId]).then((r) => r.map(toBoard)),
    feedHistory(userId),
    // Loaded here because sharing.ts uses this file (tests/importCircles).
    import("./sharing").then((m) => m.friendPicks(userId)).then((f) => f.activities).catch((): FriendPicks => new Map()),
    shownBefore(userId, refreshedAt),
  ]);
  const day = new Date().toISOString().slice(0, 10);
  // Score freshness against the start of the day, so the order holds steady between loads
  // (and pages) instead of reshuffling near-ties every millisecond.
  const nowMs = Date.parse(day);
  return buildFeed({ activities: feedPool(activities, userId + day, prefs.learned, friends), prefs, feedback, board, friends, shown, ...history, seed: userId + day, nowMs });
}

/** Teach the recommender from something someone did with a listing. `undo` takes one back. */
export async function learnSignal(userId: string, activityId: string, signal: Signal, undo = false) {
  await (await db()).transaction(async (tx) => {
    const [row] = await tx.query("select * from activities where id = $1", [activityId]);
    if (row) await teach(tx, userId, (p) => learn(p, toActivity(row), signal, undo));
  });
}

/** The same for things that aren't listings: events and posts. */
export async function learnAbout(userId: string, about: About, signal: Signal, undo = false) {
  await (await db()).transaction((tx) => teach(tx, userId, (p) => learn(p, about, signal, undo)));
}

/** Someone opened an activity's page. Only the first open nudges their recommendations. */
export async function recordView(userId: string, activityId: string) {
  if (!(await viewedBefore(userId, activityId))) await learnSignal(userId, activityId, "view");
  await track(userId, { type: "view", activityId });
}

/** Events sent from the browser: cards shown in the feed, and taps on website/booking links. */
export async function recordClientEvents(userId: string, events: unknown) {
  await (await import("./placements")).recordPlacementEvents(events);
  const res = await trackFromClient(userId, events);
  const outbound = new Set(
    (Array.isArray(events) ? events : []).filter((e) => e?.type === "outbound" && typeof e.activityId === "string").map((e) => e.activityId as string),
  );
  if (outbound.size) {
    const live = new Set((await (await db()).query("select id from activities where id = any($1::text[]) and status = 'published'", [[...outbound]])).map((r) => r.id));
    for (const id of live) await learnSignal(userId, id, "outbound");
  }
  return res;
}

/** Map a Life Board state to the analytics event and learning signal it represents. */
function boardSignal(state: BoardState): { event: EventType; signal?: Signal } {
  if (state === "planning") return { event: "plan", signal: "plan" };
  if (state === "tried" || state === "ongoing") return { event: "tried", signal: "went" };
  return { event: "save", signal: "save" };
}

/**
 * The places-to-eat directory has ~900 entries; showing them all would bury everything else, and map-only listings
 * (pubs, parks, shops...) are thin on detail. The feed gets a small daily sample of each, plus the ones about something
 * this person has shown they like: someone saving boxing classes should see the boxing gyms.
 */
/** Rec leagues have their own page: a season is a commitment, and 40 of them would fill "Picked for you". */
const isLeague = (id: string) => /^(tor_)?lg_/.test(id);
const isOsmOnly = (id: string) => /^(tor_)?(osm|spot)_/.test(id);
function feedPool(all: Activity[], seed: string, learned: Preferences["learned"], friends: FriendPicks) {
  const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const liked = (a: Activity) => Math.max(0, ...topicsOf(a).map((t) => learned[`topic:${t}`] ?? 0));
  const sample = (list: Activity[], some: number, matching: number, order: (a: Activity) => number = () => 0) => {
    const mixed = list.map((a) => ({ a, o: order(a), h: hash(seed + a.id), l: liked(a) })).sort((x, y) => x.o - y.o || x.h - y.h);
    const fits = mixed.filter((x) => x.l >= 0.5).sort((x, y) => y.l - x.l).slice(0, matching);
    return [...new Set([...fits, ...mixed.slice(0, some), ...mixed.filter((x) => friends.has(x.a.id)).slice(0, 10)].map((x) => x.a))];
  };
  const rest: Activity[] = [], eateries: Activity[] = [], gyms: Activity[] = [], osm: Activity[] = [], leagues: Activity[] = [];
  for (const a of all) {
    if (a.placeKind === "eatery") { if (a.tags.includes("local")) eateries.push(a); }
    else if (a.placeKind === "gym") { if (a.tags.includes("local")) gyms.push(a); }
    else (isLeague(a.id) ? leagues : isOsmOnly(a.id) ? osm : rest).push(a);
  }
  // Unusual cuisines first (Ethiopian before another pizza place), shuffled daily within each group.
  return [...rest, ...sample(eateries, 10, 8, (a) => everydayRank(a.costText)), ...sample(gyms, 3, 8), ...sample(osm, 5, 10), ...sample(leagues, 2, 4)];
}

let batch: { ids: Set<string>; rows: Promise<Map<string, Record<string, unknown>>> } | null = null;
/** One listing row. A page that asks for many at once (a Life Board) gets them in a single trip to the database. */
async function listingRow(id: string): Promise<Record<string, unknown> | undefined> {
  const d = await db();
  if (!batch) {
    const ids = new Set<string>();
    const rows = new Promise<void>((r) => { setImmediate(r); }).then(async () => {
      batch = null; // anyone asking from here on starts a new trip
      return new Map((await d.query("select * from activities where id = any($1::text[])", [[...ids]])).map((r) => [r.id as string, r]));
    });
    batch = { ids, rows };
  }
  batch.ids.add(id);
  return (await batch.rows).get(id);
}

export async function getActivity(activityId: string, viewerId?: string): Promise<Activity | null> {
  const d = await db();
  const [row, photos] = await Promise.all([listingRow(activityId), sitePhotoMap()]);
  if (!row) return null;
  const a = present(row, photos);
  if (a.status === "published") return a;
  // Unpublished content is only visible to admins and the submitter.
  if (!viewerId) return null;
  if (a.submittedBy === viewerId) return a;
  const [v] = await d.query("select role from users where id = $1", [viewerId]);
  return v?.role === "admin" ? a : null;
}

/** Several published activities at once, refined like getActivity (photos, place fixes). */
export async function getPublishedActivities(ids: string[]): Promise<Map<string, Activity>> {
  const want = [...new Set(ids)].filter(Boolean);
  if (!want.length) return new Map();
  const rows = await (await db()).query("select * from activities where id = any($1::text[]) and status = 'published'", [want]);
  const photos = await sitePhotoMap();
  return new Map(rows.map((r) => {
    const a = present(r, photos);
    return [a.id, a] as const;
  }));
}

/** Search published places and ideas by name, for pickers (creator guides). */
export async function searchActivities(q: string, limit = 12): Promise<Activity[]> {
  const term = q.trim().slice(0, 60);
  if (term.length < 2) return [];
  const rows = await (await db()).query(
    `select * from activities where status = 'published' and title ilike $1
      order by (address is not null) desc, (lower(title) like lower($2)) desc, length(title) limit $3`,
    [`%${term.replace(/[%_\\]/g, "")}%`, `${term.replace(/[%_\\]/g, "")}%`, limit],
  );
  const photos = await sitePhotoMap();
  return rows.map((r) => present(r, photos));
}

/** Published listings by id, with the same read-time fixes as their own pages. */
export async function activitiesByIds(ids: string[]): Promise<Map<string, Activity>> {
  if (!ids.length) return new Map();
  const rows = await (await db()).query("select * from activities where id = any($1::text[]) and status = 'published'", [ids]);
  const photos = await sitePhotoMap();
  return new Map(rows.map((r) => [r.id as string, present(r, photos)]));
}

async function publishedActivity(tx: Tx, activityId: string): Promise<Activity> {
  const [row] = await tx.query("select * from activities where id = $1 and status = 'published'", [activityId]);
  if (!row) throw new AppError(404, "Activity not found.");
  return toActivity(row);
}

const ACTIONS: FeedbackAction[] = ["interested", "want_to_try", "not_for_me"];

export async function recordFeedback(userId: string, activityId: string, action: FeedbackAction) {
  if (!ACTIONS.includes(action)) throw new AppError(400, "Unknown action.");
  const out = await (await db()).transaction(async (tx) => {
    const a = await publishedActivity(tx, activityId);
    await tx.query("insert into feedback (id,user_id,activity_id,action,created_at) values ($1,$2,$3,$4,$5)", [newId("fb"), userId, activityId, action, now()]);
    await teach(tx, userId, (p) => learn(p, a, action));
    let boardItem: BoardItem | undefined;
    if (action === "want_to_try") boardItem = await upsertBoard(tx, userId, a, "want_to_try");
    return { ok: true, boardItem };
  });
  await track(userId, { type: action, activityId });
  return out;
}

// ---------- life board ----------

async function upsertBoard(tx: Tx, userId: string, a: Activity, state: BoardState): Promise<BoardItem> {
  const [row] = await tx.query("select * from board_items where user_id = $1 and activity_id = $2", [userId, a.id]);
  if (row) {
    const existing = toBoard(row);
    existing.state = state;
    existing.updatedAt = now();
    await updateBoardRow(tx, existing);
    return existing;
  }
  const item: BoardItem = {
    id: newId("brd"), userId, activityId: a.id, title: a.title, state, theme: a.category, notes: "",
    links: a.bookingUrl ? [a.bookingUrl] : [], isPrivate: true, createdAt: now(), updatedAt: now(),
  };
  await insertBoard(tx, item);
  return item;
}

export async function saveToBoard(userId: string, activityId: string, state: BoardState = "curious") {
  if (!BOARD_STATES.includes(state)) throw new AppError(400, "Unknown state.");
  const item = await (await db()).transaction(async (tx) => upsertBoard(tx, userId, await publishedActivity(tx, activityId), state));
  const { event, signal } = boardSignal(state);
  if (signal) await learnSignal(userId, activityId, signal);
  await track(userId, { type: event, activityId });
  return item;
}

/** Whether a save can carry its own place yet (migration 042). */
export async function boardPlacesOn(): Promise<boolean> {
  // Not information_schema: that takes 5 ms, and every board asks.
  return (await (await db()).query("select 1 from pg_attribute where attrelid = to_regclass('public.board_items') and attname = 'place' and not attisdropped")).length > 0;
}

export async function addCustomBoardItem(userId: string, input: { title: string; theme?: string; notes?: string; state?: BoardState; place?: unknown; planDate?: unknown; links?: unknown }) {
  const title = (input.title || "").trim().slice(0, 120);
  if (!title) throw new AppError(400, "Give it a name.");
  const state = input.state && BOARD_STATES.includes(input.state) ? input.state : "curious";
  const item: BoardItem = {
    id: newId("brd"), userId, title, state, theme: (input.theme || "my ideas").slice(0, 40), notes: (input.notes || "").slice(0, 2000),
    links: cleanLinks(input.links), planDate: isDate(input.planDate) ? input.planDate : undefined, isPrivate: true, createdAt: now(), updatedAt: now(),
  };
  if (item.planDate && state === "curious") item.state = "planning";
  const place = cleanPlace(input.place);
  await insertBoard(await db(), item);
  return place && (await boardPlacesOn()) ? savePlace(item, place) : item;
}

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
/** Links as people type them: "lively.ca/x" works as well as the full address. */
const cleanLinks = (v: unknown): string[] =>
  (Array.isArray(v) ? v : []).filter((l): l is string => typeof l === "string").map((l) => l.trim()).filter(Boolean)
    .map((l) => (/^https?:\/\//i.test(l) ? l : `https://${l}`)).filter((l) => URL.canParse(l) && new URL(l).hostname.includes(".")).slice(0, 10);

async function savePlace(item: BoardItem, place: OwnPlace | null): Promise<BoardItem> {
  if (!(await boardPlacesOn())) throw new AppError(503, "Saving a place needs a quick database update. Try again soon.");
  await (await db()).query("update board_items set place = $2::jsonb where id = $1", [item.id, place ? JSON.stringify(place) : null]);
  return { ...item, place: place ?? undefined };
}

/** Only ever returns the caller's own items. Boards are private by default. */
export async function listBoard(userId: string): Promise<BoardItem[]> {
  return (await (await db()).query("select * from board_items where user_id = $1 order by updated_at desc", [userId])).map(toBoard);
}

async function ownedItem(tx: Tx, userId: string, itemId: string): Promise<BoardItem> {
  // Same 404 whether it doesn't exist or belongs to someone else: don't leak existence.
  const [row] = await tx.query("select * from board_items where id = $1 and user_id = $2", [itemId, userId]);
  if (!row) throw new AppError(404, "Board item not found.");
  return toBoard(row);
}

export async function updateBoardItem(
  userId: string,
  itemId: string,
  patch: Partial<Pick<BoardItem, "state" | "theme" | "notes" | "links" | "planDate" | "title">> & { place?: unknown },
) {
  let changed: BoardState | undefined;
  const updated = await (await db()).transaction(async (tx) => {
    const item = await ownedItem(tx, userId, itemId);
    if (patch.state && patch.state !== item.state) changed = patch.state;
    if (patch.state) {
      if (!BOARD_STATES.includes(patch.state)) throw new AppError(400, "Unknown state.");
      item.state = patch.state;
    }
    if (typeof patch.title === "string" && patch.title.trim()) item.title = patch.title.trim().slice(0, 120);
    if (typeof patch.theme === "string") item.theme = patch.theme.slice(0, 40);
    if (typeof patch.notes === "string") item.notes = patch.notes.slice(0, 2000);
    if (Array.isArray(patch.links)) item.links = cleanLinks(patch.links);
    if (typeof patch.planDate === "string") item.planDate = patch.planDate.slice(0, 10) || undefined;
    item.updatedAt = now();
    await updateBoardRow(tx, item);
    return item;
  });
  if (changed && updated.activityId) {
    const { event, signal } = boardSignal(changed);
    if (signal && signal !== "save") await learnSignal(userId, updated.activityId, signal);
    await track(userId, { type: event, activityId: updated.activityId });
  }
  // Null clears it. The item was read above as this member's own.
  if (patch.place !== undefined) return savePlace(updated, cleanPlace(patch.place));
  return updated;
}

export async function deleteBoardItem(userId: string, itemId: string) {
  await (await db()).transaction(async (tx) => {
    await ownedItem(tx, userId, itemId);
    await tx.query("delete from board_items where id = $1 and user_id = $2", [itemId, userId]);
  });
  await (await import("./boards")).dropFromBoards(userId, itemId);
}

/** Undo a removal: the save comes back as it was, with the same id, so its Journey entry and look still match. */
export async function restoreBoardItem(userId: string, raw: unknown): Promise<BoardItem> {
  const r = (raw ?? {}) as Partial<Record<keyof BoardItem, unknown>>;
  const id = String(r.id ?? "");
  if (!/^brd_[a-z0-9]{6,40}$/i.test(id)) throw new AppError(400, "That can't be put back.");
  const d = await db();
  const [there] = await d.query("select * from board_items where id = $1", [id]);
  if (there) {
    if (there.user_id !== userId) throw new AppError(404, "Board item not found.");
    return toBoard(there);
  }
  const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const when = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : now());
  // An idea or post taken down in the meantime leaves just the save.
  const [a] = r.activityId ? await d.query("select id from activities where id = $1", [String(r.activityId)]) : [];
  const [p] = r.postId ? await d.query("select id from posts where id = $1", [String(r.postId)]) : [];
  const item: BoardItem = {
    id, userId, activityId: a?.id, postId: p?.id, title: text(r.title, 120) || "My idea", state: BOARD_STATES.includes(r.state as BoardState) ? (r.state as BoardState) : "curious",
    theme: text(r.theme, 40) || "my ideas", notes: text(r.notes, 2000), links: cleanLinks(r.links), planDate: isDate(r.planDate) ? r.planDate : undefined,
    isPrivate: true, createdAt: when(r.createdAt), updatedAt: when(r.updatedAt),
  };
  await insertBoard(d, item);
  const place = cleanPlace(r.place);
  return place && (await boardPlacesOn()) ? savePlace(item, place) : item;
}

// ---------- journey / reflections ----------

// Not a diagnostic. If someone writes something that suggests serious distress,
// we show support resources alongside saving their entry.
export const DISTRESS = /\b(suicid\w*|kill myself|end it all|self[- ]?harm|hurt myself|don'?t want to (be here|live)|no reason to live|hopeless)\b/i;

/** Something you did that was never on your board keeps its name at the front of the note, as "name: note". */
const ownTitle = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").replace(/: /g, " - ").trim().slice(0, 120);
/** The day it happened, at noon so no time zone moves it. Today keeps the real time. Nothing in the future. */
function dayDone(v: unknown): string | undefined {
  if (!isDate(v) || v === cityToday()) return undefined;
  if (v > cityToday() || v < "1950-01-01") throw new AppError(400, "Pick a day that's already happened.");
  return `${v}T17:00:00.000Z`;
}

export async function addReflection(
  userId: string,
  input: { boardItemId?: string; enjoyment: number; wouldDoAgain: boolean; text: string; title?: string; date?: string },
): Promise<{ reflection: Reflection; showSupport: boolean; title?: string }> {
  const enjoyment = Math.round(Number(input.enjoyment));
  if (!(enjoyment >= 1 && enjoyment <= 5)) throw new AppError(400, "Enjoyment must be 1 to 5.");
  const own = input.boardItemId ? "" : ownTitle(input.title);
  const createdAt = dayDone(input.date) ?? now();
  const out = await (await db()).transaction(async (tx) => {
    let activityId: string | undefined;
    let title: string | undefined;
    if (input.boardItemId) {
      const item = await ownedItem(tx, userId, input.boardItemId);
      title = item.title;
      item.state = item.state === "ongoing" ? "ongoing" : "tried";
      item.updatedAt = now();
      await updateBoardRow(tx, item);
      activityId = item.activityId;
    }
    const reflection: Reflection = {
      id: newId("rfl"), userId, boardItemId: input.boardItemId, activityId, enjoyment: enjoyment as Reflection["enjoyment"],
      wouldDoAgain: !!input.wouldDoAgain, text: `${own ? `${own}: ` : ""}${String(input.text || "")}`.slice(0, 4000), createdAt,
    };
    await tx.query(
      "insert into reflections (id,user_id,board_item_id,activity_id,enjoyment,would_do_again,text,created_at) values ($1,$2,$3,$4,$5,$6,$7,$8)",
      [reflection.id, userId, reflection.boardItemId ?? null, activityId ?? null, enjoyment, reflection.wouldDoAgain, reflection.text, reflection.createdAt],
    );
    if (activityId) {
      const [row] = await tx.query("select * from activities where id = $1", [activityId]);
      if (row) await teach(tx, userId, (p) => learnFromReflection(p, toActivity(row), enjoyment, reflection.wouldDoAgain));
    }
    return { reflection, showSupport: DISTRESS.test(reflection.text), title: title ?? (own || undefined) };
  });
  if (out.reflection.activityId) await track(userId, { type: "reflect", activityId: out.reflection.activityId });
  return out;
}

/** Change your own entry: the rating, the note, the day, or the name when it was never a save. */
export async function updateReflection(userId: string, id: string, input: { enjoyment?: number; wouldDoAgain?: boolean; text?: string; title?: string; date?: string }): Promise<{ reflection: Reflection; showSupport: boolean }> {
  const d = await db();
  const [row] = await d.query("select * from reflections where id = $1 and user_id = $2", [id, userId]);
  if (!row) throw new AppError(404, "Entry not found.");
  const r = toReflection(row);
  const enjoyment = input.enjoyment === undefined ? r.enjoyment : Math.round(Number(input.enjoyment));
  if (!(enjoyment >= 1 && enjoyment <= 5)) throw new AppError(400, "Enjoyment must be 1 to 5.");
  const own = r.boardItemId || r.activityId ? "" : ownTitle(input.title);
  const text = input.text === undefined ? r.text : `${own ? `${own}: ` : ""}${String(input.text)}`.slice(0, 4000);
  // Leaving the day alone keeps the exact time it was saved.
  const sameDay = !input.date || input.date === cityToday(new Date(r.createdAt));
  const createdAt = sameDay ? r.createdAt : dayDone(input.date) ?? now();
  const next: Reflection = { ...r, enjoyment: enjoyment as Reflection["enjoyment"], wouldDoAgain: input.wouldDoAgain ?? r.wouldDoAgain, text, createdAt };
  await d.query("update reflections set enjoyment=$3, would_do_again=$4, text=$5, created_at=$6 where id=$1 and user_id=$2", [id, userId, next.enjoyment, next.wouldDoAgain, next.text, next.createdAt]);
  return { reflection: next, showSupport: DISTRESS.test(text) };
}

/** Delete your own entry and the photos on it. The save on your board stays. */
export async function deleteReflection(userId: string, id: string) {
  const d = await db();
  const [row] = await d.query("select 1 from reflections where id = $1 and user_id = $2", [id, userId]);
  if (!row) throw new AppError(404, "Entry not found.");
  for (const p of (await listJourneyPhotos(userId)).photos[id] ?? []) await deleteJourneyPhoto(userId, p.id);
  await d.query("delete from reflections where id = $1 and user_id = $2", [id, userId]);
}

export async function listReflections(userId: string): Promise<Reflection[]> {
  return (await (await db()).query("select * from reflections where user_id = $1 order by created_at desc", [userId])).map(toReflection);
}

// ---------- reports ----------

export async function reportActivity(userId: string, activityId: string, reason: string) {
  const d = await db();
  if (!(await d.query("select 1 from activities where id = $1", [activityId])).length) throw new AppError(404, "Activity not found.");
  const r = { id: newId("rpt"), userId, activityId, reason: String(reason || "").slice(0, 500), status: "open" as const, createdAt: now() };
  await d.query("insert into reports (id,user_id,activity_id,reason,status,created_at) values ($1,$2,$3,$4,$5,$6)", [r.id, userId, activityId, r.reason, r.status, r.createdAt]);
  return r;
}

// ---------- privacy: export & delete ----------

export async function exportMyData(userId: string) {
  const d = await db();
  const [u] = await d.query("select * from users where id = $1", [userId]);
  if (!u) throw new AppError(404, "Not found.");
  const q = (t: string) => d.query(`select * from ${t} where user_id = $1`, [userId]);
  const [prefs] = await q("preferences");
  return {
    exportedAt: now(),
    account: toPublic(toUser(u)),
    preferences: prefs ? toPrefs(prefs) : null,
    feedback: (await q("feedback")).map(toFeedback),
    board: (await q("board_items")).map(toBoard),
    reflections: (await q("reflections")).map(toReflection),
    reports: (await q("reports")).map(toReport),
    profile: { username: u.username, bio: u.bio, website: u.website, accountType: u.account_type, avatarUrl: u.avatar_url, style: u.profile_style ?? {} },
    highlights: await (await import("./highlights")).exportHighlights(userId),
    community: { school: u.community ?? null, club: u.community_note ?? "", inviteCode: u.invite_code ?? null, invitedBy: u.invited_by ?? null },
    posts: await q("posts"),
    videoSkills: await d.query("select ps.post_id, ps.skill, ps.kind from post_skills ps join posts p on p.id = ps.post_id where p.user_id = $1", [userId]).catch(() => []),
    seeMore: await (await import("./postMore")).exportMore(userId),
    following: (await d.query("select u.username from follows f join users u on u.id = f.followee_id where f.follower_id = $1", [userId])).map((r) => r.username),
    likedPosts: (await q("post_likes")).map((r) => r.post_id),
    ...(await exportPlansAndGoals(userId)),
    ...(await exportTrust(userId)),
    boardStyle: (await getBoardStyle(userId)).style,
    otherBoards: (await (await import("./boards")).listBoards(userId)).boards.filter((b) => b.role === "owner"),
    boardPieces: await (await import("./boardBlocks")).exportPieces(userId),
    journalPages: await (await import("./journalStore")).exportJournals(userId),
    workouts: await (await import("./workoutStore")).exportWorkouts(userId),
    recipesAndPlans: await (await import("./ownGuides")).exportOwnGuides(userId),
    calendar: await (await import("./calendar")).exportCalendar(userId),
    yearBoards: await (await import("./yearBoards")).exportYear(userId),
    trips: await (await import("./tripStore")).exportTrips(userId),
    helperChanges: await (await import("./helper/store")).exportChanges(userId),
    foodDiary: await (await import("./foodDiary")).exportDiary(userId),
    journeyPhotos: Object.values((await listJourneyPhotos(userId)).photos).flat(),
    boardPhotos: await (await import("./boardPhotos")).exportPhotos(userId),
    photoNotes: await (await import("./photoNotes")).exportNotes(userId),
    // Loaded here because these files use this one: two files importing each other can break a server (tests/importCircles).
    ...(await (await import("./friends")).exportTogether(userId)),
    ...(await (await import("./messages")).exportMessages(userId)),
    ...(await (await import("./pages")).exportPages(userId)),
    ...(await (await import("./groupChats")).exportGroups(userId)),
    swiping: await (await import("./swipe")).exportSwipes(userId),
    phoneAlerts: await (await import("./push")).exportPush(userId),
    goingOut: await (await import("./going")).exportGoing(userId),
    social: await (await import("./interact")).exportInteractions(userId),
    ratings: (await q("activity_ratings")).map((r) => ({ activityId: r.activity_id, stars: r.stars, text: r.text, at: r.updated_at })),
    added: (await d.query("select id, title, status, created_at from activities where submitted_by = $1 and business_id is null", [userId])),
    events: await d.query("select id, title, starts_on, status, created_at from city_events where submitted_by = $1 and source = 'member'", [userId]),
    eventAnswers: (await q("city_event_rsvps")).map((r) => ({ eventId: r.event_id, answer: r.state, at: r.created_at })),
    eventNotes: (await q("city_event_notes")).map((r) => ({ eventId: r.event_id, kind: r.kind, text: r.text, url: r.url, at: r.created_at })),
    guides: await d.query("select id, title, intro, kind, stops, status, created_at from creator_guides where user_id = $1", [userId]).catch(() => []),
    savedGuides: await q("guide_saves").then((rows) => rows.map((r) => r.guide_id)).catch(() => []),
    offers: await d.query("select deal_id, code, created_at, redeemed_at from offer_claims where user_id = $1", [userId]).catch(() => []),
    activityLog: await q("events").then((rows) => rows.map((r) => ({ type: r.type, activityId: r.activity_id, slot: r.slot, at: r.created_at }))).catch(() => []),
  };
}

export async function deleteMyAccount(userId: string) {
  let paths: string[] = [];
  const storyFiles = await (await db()).query("select storage_path from stories where user_id = $1 and storage_path is not null", [userId]).then((r) => r.map((x) => x.storage_path as string)).catch(() => [] as string[]);
  const extra = [...(await journeyPaths(userId)), ...ownUploadsIn((await getBoardStyle(userId)).style, userId), ...storyFiles,
    ...(await (await import("./boards")).boardUploads(userId)).flatMap((st) => ownUploadsIn(st, userId))];
  const album = await (await import("./boardPhotos")).photoFiles(userId);
  const { passOnYearBoards } = await import("./yearBoards");
  const { forgetNotes } = await import("./photoNotes");
  await (await db()).transaction(async (tx) => {
    const [u] = await tx.query("select role from users where id = $1", [userId]);
    if (!u) throw new AppError(404, "Not found.");
    if (u.role === "admin") {
      const [{ n }] = await tx.query("select count(*)::int as n from users where role = 'admin'");
      if (n === 1) throw new AppError(400, "Can't delete the only admin account.");
    }
    paths = (await tx.query("select storage_path from posts where user_id = $1 and storage_path is not null", [userId])).map((r) => r.storage_path);
    // Places, skills and events they added go too (business listings stay, without their name).
    await tx.query("delete from activities where submitted_by = $1 and business_id is null", [userId]);
    await tx.query("delete from city_events where submitted_by = $1 and source = 'member'", [userId]);
    await forgetAnswers(tx, userId);
    await passOnYearBoards(tx, userId);
    // Everything the user owns (posts, follows, likes, board, reflections) cascades from the users row.
    await tx.query("delete from users where id = $1", [userId]);
  });
  await forgetNotes(userId);
  // Group chats nobody is left in.
  await (await db()).query("delete from group_chats g where not exists (select 1 from group_chat_members m where m.chat_id = g.id and m.status = 'active')").catch(() => {});
  for (const p of [...paths, ...extra]) await removeObject(p);
  await removePrivate(album);
  await (await import("./chatFiles")).sweepChatFiles();
  // Then whatever else is in their folder: carousel photos, old profile pictures, unfinished uploads.
  await removeUserFiles(userId);
}

// ---------- business submissions ----------

export interface SubmissionInput {
  businessName: string;
  contactEmail: string;
  website?: string;
  title: string;
  summary: string;
  category: Category;
  costText: string;
  timeText: string;
  location: string;
  bookingUrl?: string;
  mediaUrl?: string;
  rightsConfirmed: boolean;
}

export async function submitActivity(userId: string, input: SubmissionInput): Promise<Activity> {
  if (!input.rightsConfirmed) throw new AppError(400, "Please confirm you own or have permission to use this content.");
  if (!input.title?.trim() || !input.summary?.trim() || !input.businessName?.trim()) {
    throw new AppError(400, "Business name, title and description are required.");
  }
  if (!(CATEGORIES as readonly string[]).includes(input.category)) throw new AppError(400, "Pick a category.");
  const url = (s?: string) => (s && /^https:\/\//.test(s.trim()) ? s.trim() : undefined);
  return (await db()).transaction(async (tx) => {
    const name = input.businessName.trim().slice(0, 80);
    const [existing] = await tx.query("select * from businesses where owner_user_id = $1 and name = $2", [userId, name]);
    let biz = existing && toBusiness(existing);
    if (!biz) {
      biz = { id: newId("biz"), name, contactEmail: (input.contactEmail || "").trim().slice(0, 120), website: url(input.website), ownerUserId: userId, createdAt: now() };
      await insertBusiness(tx, biz);
    }
    const a: Activity = {
      id: newId("act"),
      title: input.title.trim().slice(0, 100),
      summary: input.summary.trim().slice(0, 600),
      category: input.category,
      tags: [],
      costTier: 1,
      costText: (input.costText || "Ask the business").slice(0, 60),
      timeText: (input.timeText || "").slice(0, 60),
      skillLevel: "beginner",
      energy: "medium",
      social: "either",
      location: (input.location || "").slice(0, 120) || undefined,
      howToBegin: ["Check details on the business's page", "Book or get in touch via the link"],
      bookingUrl: url(input.bookingUrl),
      media: { kind: input.mediaUrl ? "image" : "placeholder", emoji: "✨", gradient: "linear-gradient(160deg,#f6d365,#fda085)", url: url(input.mediaUrl), large: url(input.mediaUrl) },
      sourceUrl: url(input.mediaUrl),
      permission: "owned",
      businessId: biz.id,
      submittedBy: userId,
      status: "pending", // nothing goes live without curator review
      isDemo: false,
      quality: 0.7,
      createdAt: now(),
    };
    await insertActivity(tx, a);
    return a;
  });
}

export async function mySubmissions(userId: string): Promise<Activity[]> {
  return (await (await db()).query("select * from activities where submitted_by = $1 order by created_at desc", [userId])).map(toActivity);
}

// ---------- admin curation ----------

const ADMIN_PAGE = 60;

/** One screenful of listings for the admin table. Sending all 11,000 made the page 26 MB. */
export async function adminFindActivities(adminId: string, q = "") {
  const d = await db();
  await requireAdmin(d, adminId);
  const like = `%${q.trim().toLowerCase().replace(/[\\%_]/g, (c) => "\\" + c)}%`;
  const where = "lower(title || ' ' || category || ' ' || tags::text) like $1";
  const [{ n }] = await d.query(`select count(*)::int n from activities where ${where}`, [like]);
  const rows = await d.query(`select * from activities where ${where} order by created_at desc, id limit ${ADMIN_PAGE}`, [like]);
  return { total: Number(n), activities: rows.map(toActivity) };
}

export async function adminOverview(adminId: string) {
  const d = await db();
  await requireAdmin(d, adminId);
  const reports = await d.query("select r.*, a.title as activity_title from reports r left join activities a on a.id = r.activity_id where r.status = 'open' order by r.created_at desc");
  return {
    pending: (await d.query("select * from activities where status = 'pending' order by created_at desc")).map(toActivity),
    ...(await adminFindActivities(adminId)),
    reports: reports.map((r) => ({ ...toReport(r), title: String(r.activity_title ?? r.activity_id) })),
    stats: await metrics(d),
  };
}

export async function adminSetStatus(adminId: string, activityId: string, status: Activity["status"]) {
  if (!["published", "pending", "rejected", "hidden"].includes(status)) throw new AppError(400, "Bad status.");
  return (await db()).transaction(async (tx) => {
    await requireAdmin(tx, adminId);
    const [row] = await tx.query("update activities set status = $2 where id = $1 returning *", [activityId, status]);
    if (!row) throw new AppError(404, "Activity not found.");
    return toActivity(row);
  });
}

export async function adminUpdateActivity(adminId: string, activityId: string, patch: { tags?: string[]; quality?: number }) {
  return (await db()).transaction(async (tx) => {
    await requireAdmin(tx, adminId);
    const [row] = await tx.query("select * from activities where id = $1", [activityId]);
    if (!row) throw new AppError(404, "Activity not found.");
    const a = toActivity(row);
    if (patch.tags) a.tags = patch.tags.map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10);
    if (typeof patch.quality === "number" && !Number.isNaN(patch.quality)) a.quality = Math.max(0, Math.min(1, patch.quality));
    await tx.query("update activities set tags = $2::jsonb, quality = $3 where id = $1", [a.id, JSON.stringify(a.tags), a.quality]);
    return a;
  });
}

export async function adminResolveReport(adminId: string, reportId: string, hideActivity: boolean) {
  await (await db()).transaction(async (tx) => {
    await requireAdmin(tx, adminId);
    const [r] = await tx.query("update reports set status = 'resolved' where id = $1 returning activity_id", [reportId]);
    if (!r) throw new AppError(404, "Report not found.");
    if (hideActivity) await tx.query("update activities set status = 'hidden' where id = $1", [r.activity_id]);
  });
}

/** Pilot metrics from the brief: saves→plans→tried conversion, not watch time. */
async function metrics(tx: Tx) {
  const one = async (sql: string) => Number((await tx.query(sql))[0].n);
  const saved = await one("select count(*)::int n from board_items");
  const planning = await one("select count(*)::int n from board_items where state in ('planning','tried','ongoing')");
  const tried = await one("select count(*)::int n from board_items where state in ('tried','ongoing')");
  return {
    users: await one("select count(*)::int n from users where role = 'user' and not is_demo"),
    activeThisWeek: await one("select count(distinct user_id)::int n from feedback where created_at > now() - interval '7 days'"),
    feedbackEvents: await one("select count(*)::int n from feedback"),
    saved,
    savesToPlans: saved ? Math.round((planning / saved) * 100) : 0,
    plansToTried: planning ? Math.round((tried / planning) * 100) : 0,
    reflections: await one("select count(*)::int n from reflections"),
    categoriesTried: await one("select count(distinct a.category)::int n from board_items b join activities a on a.id = b.activity_id where b.state = 'tried'"),
    businesses: await one("select count(*)::int n from businesses"),
    publishedActivities: await one("select count(*)::int n from activities where status = 'published'"),
  };
}
