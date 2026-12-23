// Going out: "I'm going" plans for a night at a place, the Tonight and This weekend view, and the
// privacy rules for who can see whose name.
//
// Privacy, in one place:
//  - Anyone (even signed out) sees only a number of people going, never names. People you can't name
//    are counted only once there are 3 of them on a night (lib/nameRules.ts), so a number is never one person.
//  - Your name shows to friends (people you follow who follow you back) by default.
//  - Per plan you can pick "Everyone" (any signed-in member sees your name) or "Only me" (not
//    shown and not counted).
//  - Blocked accounts never see each other's names, plans, boards or activity.
//  - Plans are for a night and drop off once the night is over. No location, no check-ins.
import { eventImage } from "./photoFilter";
import { db, newId, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { cityOfId, type CityId } from "./cities";
import { toProfile } from "./repo";
import { activitiesByIds, listBoard, saveToBoard, updateBoardItem } from "./services";
import type { Activity, Profile } from "./types";
import { notify } from "./notifications";
import { listedAt, previewPhotosOn } from "./cityEvents";
import { mutualSql, nameVisibleSql, notBlockedSql, shownCount } from "./nameRules";
import { bigNights } from "./bigNights";
import { endNights, exportUsual } from "./usual";

export const VISIBILITIES = ["friends", "public", "private"] as const;
export type Visibility = (typeof VISIBILITIES)[number];
export const VISIBILITY_LABELS: Record<Visibility, { label: string; hint: string }> = {
  friends: { label: "Friends", hint: "Friends see your name and may get an alert. Everyone else only sees a number, once 3 or more are going." },
  public: { label: "Everyone", hint: "Any member can see your name." },
  private: { label: "Only me", hint: "Nobody sees it and you aren't counted." },
};
export const cleanVisibility = (v: unknown): Visibility => (VISIBILITIES.includes(v as Visibility) ? (v as Visibility) : "friends");

const MAX_DAYS_AHEAD = 13;

// ---------- nights ----------

/** Today's date where the pilot cities are (London and Toronto share a time zone). */
export function cityToday(at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}
export function addDays(date: string, n: number): string {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dow = (date: string) => new Date(date + "T12:00:00Z").getUTCDay();

/** "Tonight", "Tomorrow", then "Sat" style names for the week ahead. */
export function nightLabel(date: string, today = cityToday()): string {
  if (date === today) return "Tonight";
  if (date === addDays(today, 1)) return "Tomorrow";
  const d = new Date(date + "T12:00:00Z");
  const days = Math.round((d.getTime() - new Date(today + "T12:00:00Z").getTime()) / 86400000);
  return d.toLocaleDateString("en-CA", { timeZone: "UTC", weekday: days > 0 && days < 7 ? "long" : "short", ...(days > 0 && days < 7 ? {} : { month: "short", day: "numeric" }) });
}

/** The nights you can pick: tonight and the next six. */
export function nightOptions(today = cityToday()) {
  return Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((date) => ({ date, label: nightLabel(date, today) }));
}

export interface Night { date: string; label: string; /** What makes it a big night, like "Super Bowl LXI". */ big?: string }
/** Every night you can say you're going: the next two weeks, then big nights further out. */
export function goingNights(today = cityToday()): Night[] {
  const big = new Map(bigNights(today).map((b) => [b.date, b.name]));
  const soon = Array.from({ length: MAX_DAYS_AHEAD + 1 }, (_, i) => addDays(today, i));
  return [...soon, ...[...big.keys()].filter((d) => d > soon[soon.length - 1])].map((date) => ({ date, label: nightLabel(date, today), big: big.get(date) }));
}

/** Friday to Sunday of this weekend (or what's left of it, if it's already the weekend). */
export function weekendNights(today = cityToday()): string[] {
  const d = dow(today); // 0 Sun ... 6 Sat
  const start = d === 0 || d === 5 || d === 6 ? today : addDays(today, 5 - d);
  const sunday = addDays(start, (7 - dow(start)) % 7);
  const out: string[] = [];
  for (let x = start; x <= sunday; x = addDays(x, 1)) out.push(x);
  return out;
}

// ---------- who can see what (SQL pieces) ----------

// They live in lib/nameRules.ts, so events can use them too.
export { mutualSql, notBlockedSql } from "./nameRules";

async function guard<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e) || /column .* does not exist/i.test(String((e as Error)?.message))) {
      if (fallback !== undefined) return fallback;
      throw notSwitchedOn();
    }
    throw e;
  }
}

// ---------- plans ----------

export interface MyPlan { id: string; activityId: string; night: string; visibility: Visibility }
export interface GoingPerson { profile: Profile; night: string }
export interface GoingSummary {
  /** People counted (not "Only me"), per night, from tonight on. */
  nights: { night: string; count: number }[];
  total: number;
  /** Names this viewer is allowed to see, never their own. */
  people: GoingPerson[];
  mine: MyPlan[];
  available: boolean;
}

const toMyPlan = (r: Record<string, any>): MyPlan => ({ id: r.id, activityId: r.activity_id, night: dateStr(r.night), visibility: cleanVisibility(r.visibility) });
const dateStr = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

/** Old nights drop off. All that's kept is each person's own private tally of their usual spots (lib/usual.ts). */
export const purgePast = (tx: Tx) => endNights(tx, addDays(cityToday(), -1));

export async function setGoing(userId: string, input: { activityId?: unknown; night?: unknown; visibility?: unknown }): Promise<MyPlan> {
  const activityId = typeof input.activityId === "string" ? input.activityId : "";
  const night = typeof input.night === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.night) ? input.night : "";
  const today = cityToday();
  if (!goingNights(today).some((n) => n.date === night)) throw new AppError(400, "Pick a night in the next two weeks, or one of the big nights.");
  const visibility = cleanVisibility(input.visibility);
  const d = await db();
  const [a] = await d.query("select status from activities where id = $1", [activityId]);
  if (!a || a.status !== "published") throw new AppError(404, "That place isn't available.");
  const plan = await guard(async () => {
    await purgePast(d);
    const [{ n }] = await d.query("select count(*)::int as n from night_plans where user_id = $1", [userId]);
    if (n >= 40) throw new AppError(400, "That's a lot of plans. Cancel a few first.");
    const [r] = await d.query(
      `insert into night_plans (id, user_id, activity_id, night, visibility, created_at) values ($1,$2,$3,$4,$5,$6)
       on conflict (user_id, activity_id, night) do update set visibility = excluded.visibility returning *`,
      [newId("ngt"), userId, activityId, night, visibility, now()],
    );
    return toMyPlan(r);
  });
  // It goes on your Life Board as a plan for that night (without undoing "Tried" if you've been before).
  const existing = (await listBoard(userId)).find((b) => b.activityId === activityId);
  const item = existing ?? (await saveToBoard(userId, activityId, "planning"));
  await updateBoardItem(userId, item.id, { planDate: night, ...(item.state === "curious" || item.state === "want_to_try" ? { state: "planning" as const } : {}) });
  return plan;
}

export async function updateGoing(userId: string, planId: string, input: { visibility?: unknown }): Promise<MyPlan> {
  const [r] = await guard(async () => (await db()).query("update night_plans set visibility = $3 where id = $1 and user_id = $2 returning *", [planId, userId, cleanVisibility(input.visibility)]));
  if (!r) throw new AppError(404, "Not found.");
  return toMyPlan(r);
}

export async function cancelGoing(userId: string, planId: string) {
  const [r] = await guard(async () => (await db()).query("delete from night_plans where id = $1 and user_id = $2 returning activity_id, night", [planId, userId]));
  // The Life Board got this day from the plan, so it goes too, unless they've picked another day since.
  if (r) await (await db()).query("update board_items set plan_date = null, updated_at = $4 where user_id = $1 and activity_id = $2 and plan_date = $3", [userId, r.activity_id, dateStr(r.night), now()]);
}

export const NOBODY: GoingSummary = { nights: [], total: 0, people: [], mine: [], available: false };

/** Who's going to one place, as this viewer is allowed to see it. */
export async function goingFor(activityId: string, viewerId: string): Promise<GoingSummary> {
  return (await goingForAll([activityId], viewerId)).get(activityId) ?? NOBODY;
}

/** The same for a list of places, in one question to the database. Places nobody is going to come back empty. */
export async function goingForAll(activityIds: string[], viewerId: string): Promise<Map<string, GoingSummary>> {
  if (!activityIds.length) return new Map();
  return guard(async () => {
    const rows = await (await db()).query(
      `select np.*, ${nameVisibleSql("$1", "np.user_id", "np.visibility")} as visible, u.username, u.name, u.avatar_url, u.account_type, u.is_demo, u.bio, u.website, u.id as uid
         from night_plans np join users u on u.id = np.user_id
        where np.activity_id = any($2::text[]) and np.night >= $3 order by np.night, np.created_at`,
      [viewerId, activityIds, cityToday()],
    );
    const byPlace = Map.groupBy(rows, (r) => String(r.activity_id));
    return new Map(activityIds.map((id) => {
      const here = byPlace.get(id) ?? [];
      const nights = countNights(here);
      return [id, {
        available: true, nights, total: nights.reduce((s, n) => s + n.count, 0),
        people: here.filter((r) => r.visible && r.user_id !== viewerId).map((r) => ({ profile: toProfile({ ...r, id: r.uid }), night: dateStr(r.night) })),
        mine: here.filter((r) => r.user_id === viewerId).map(toMyPlan),
      }] as const;
    }));
  }, new Map());
}

/** The number to show for each night, leaving out nights with too few people to mention. */
function countNights(rows: Record<string, any>[]): { night: string; count: number }[] {
  return [...Map.groupBy(rows, (r) => dateStr(r.night))].map(([night, rs]) => ({ night, count: shownCount(rs as any) })).filter((n) => n.count > 0).sort((a, b) => a.night.localeCompare(b.night));
}

/** Names on an event's "going" list that this viewer may see, plus their own setting. */
export async function eventGoing(eventId: string, viewerId: string): Promise<{ people: Profile[]; myVisibility: Visibility | null }> {
  return guard(async () => {
    const rows = await (await db()).query(
      `select r.user_id, r.visibility, ${nameVisibleSql("$1", "r.user_id", "r.visibility")} as visible, u.*
         from city_event_rsvps r join users u on u.id = r.user_id
        where r.event_id = $2 and r.state = 'going' order by r.created_at limit 200`,
      [viewerId, eventId],
    );
    const mine = rows.find((r) => r.user_id === viewerId);
    return { people: rows.filter((r) => r.visible && r.user_id !== viewerId && r.username).map(toProfile), myVisibility: mine ? cleanVisibility(mine.visibility) : null };
  }, { people: [], myVisibility: null });
}

export async function setEventVisibility(userId: string, eventId: string, visibility: unknown) {
  await guard(async () => (await db()).query("update city_event_rsvps set visibility = $3 where user_id = $1 and event_id = $2", [userId, eventId, cleanVisibility(visibility)]));
}

// ---------- Tonight and This weekend ----------

export interface OutSpot {
  kind: "place" | "event";
  id: string;
  href: string;
  title: string;
  sub: string;
  activity?: Activity;
  image?: string;
  /** People to show, over the nights in the window. */
  count: number;
  nights: string[];
  /** People this viewer follows come first. */
  people: Profile[];
  /** How many of those the viewer follows. The rest chose to share with everyone. */
  followed: number;
}

/** What the map needs: places only, small, with first names' photos for the people this viewer may see. */
export interface PlaceCrowd { id: string; count: number; people: { username: string; name: string; avatarUrl?: string }[]; mine: boolean }

/** Places with someone going on these nights. The number and names follow the same rules as everywhere else. */
export async function placesGoing(viewerId: string, nights: string[], city: CityId): Promise<PlaceCrowd[]> {
  return guard(async () => {
    const rows = await (await db()).query(
      `select np.activity_id, np.night, np.user_id, np.visibility, ${nameVisibleSql("$1", "np.user_id", "np.visibility")} as visible, u.username, u.name, u.avatar_url
         from night_plans np join users u on u.id = np.user_id join activities a on a.id = np.activity_id
        where np.night between $2 and $3 and a.status = 'published' order by np.created_at`,
      [viewerId, nights[0], nights[nights.length - 1]],
    );
    return [...Map.groupBy(rows, (r) => String(r.activity_id))].filter(([id]) => cityMatch(id, city)).map(([id, here]) => ({
      id, count: countNights(here).reduce((s, n) => s + n.count, 0), mine: here.some((r) => r.user_id === viewerId),
      people: [...new Map(here.filter((r) => r.visible && r.user_id !== viewerId).map((r) => [r.user_id, { username: r.username, name: r.name, avatarUrl: r.avatar_url ?? undefined }])).values()],
    })).filter((s) => s.count > 0 || s.mine);
  }, []);
}

/** Where people are going on these nights, busiest first, with the names this viewer may see. */
export async function goingOut(viewerId: string, nights: string[], city: CityId): Promise<{ available: boolean; spots: OutSpot[]; mine: { title: string; href: string; night: string; planId?: string; visibility: Visibility }[] }> {
  const from = nights[0];
  const to = nights[nights.length - 1];
  return guard(async () => {
    const d = await db();
    const placeRows = await d.query(
      `select np.activity_id, np.night, np.user_id, np.visibility, np.id as plan_id, ${nameVisibleSql("$1", "np.user_id", "np.visibility")} as visible,
              u.username, u.name as u_name, u.avatar_url, u.account_type, u.is_demo as u_demo, u.bio, u.website
         from night_plans np join users u on u.id = np.user_id join activities a on a.id = np.activity_id
        where np.night between $2 and $3 and a.status = 'published'`,
      [viewerId, from, to],
    );
    const eventRows = await d.query(
      `select r.event_id, r.user_id, r.visibility, ${nameVisibleSql("$1", "r.user_id", "r.visibility")} as visible,
              u.username, u.name as u_name, u.avatar_url, u.account_type, u.is_demo as u_demo, u.bio, u.website
         from city_event_rsvps r join users u on u.id = r.user_id join city_events e on e.id = r.event_id
        where r.state = 'going' and e.status = 'published' and e.starts_on <= $3 and coalesce(e.ends_on, e.starts_on) >= $2`,
      [viewerId, from, to],
    );
    const actIds = [...new Set(placeRows.map((r) => r.activity_id))].filter((id) => cityMatch(id, city));
    const evIds = [...new Set(eventRows.map((r) => r.event_id))].filter((id) => cityMatch(id, city));
    const acts = [...(await activitiesByIds(actIds)).values()];
    const previews = await previewPhotosOn();
    const evs: Record<string, any>[] = evIds.length ? (await d.query("select id, title, venue, starts_on, ends_on, time_text, image_url, image_credit, category, hosted from city_events where id = any($1::text[])", [evIds])).map((e) => ({ ...e, ...listedAt(e.id, { title: e.title, venue: e.venue }) })) : [];
    const person = (r: Record<string, any>) => toProfile({ id: r.user_id, username: r.username, name: r.u_name, avatar_url: r.avatar_url, account_type: r.account_type, is_demo: r.u_demo, bio: r.bio, website: r.website });
    // People you follow first, then those sharing with everyone.
    const ids = [...new Set([...placeRows, ...eventRows].filter((r) => r.visible).map((r) => r.user_id))];
    const follows = new Set(ids.length ? (await d.query("select followee_id from follows where follower_id = $1 and followee_id = any($2::text[])", [viewerId, ids])).map((r) => r.followee_id) : []);
    const seen = (rs: Record<string, any>[]) => {
      const people = uniq(rs.filter((r) => r.visible && r.user_id !== viewerId && r.username).map(person)).sort((x, y) => Number(follows.has(y.id)) - Number(follows.has(x.id)));
      return { people, followed: people.filter((p) => follows.has(p.id)).length };
    };
    const spots: OutSpot[] = [];
    const mine: { title: string; href: string; night: string; planId?: string; visibility: Visibility }[] = [];
    for (const a of acts) {
      const rs = placeRows.filter((r) => r.activity_id === a.id);
      const counts = countNights(rs);
      for (const r of rs.filter((x) => x.user_id === viewerId)) mine.push({ title: a.title, href: `/activity/${a.id}`, night: dateStr(r.night), planId: r.plan_id, visibility: cleanVisibility(r.visibility) });
      if (!counts.length) continue;
      spots.push({
        kind: "place", id: a.id, href: `/activity/${a.id}`, title: a.title, sub: a.address ?? a.location ?? "", activity: a,
        count: counts.reduce((s, n) => s + n.count, 0), nights: counts.map((n) => n.night),
        ...seen(rs),
      });
    }
    for (const e of evs) {
      const rs = eventRows.filter((r) => r.event_id === e.id);
      const count = e.hosted ? rs.filter((r) => r.visibility !== "private").length : shownCount(rs as any);
      const night = dateStr(e.starts_on) < from ? from : dateStr(e.starts_on);
      for (const r of rs.filter((x) => x.user_id === viewerId)) mine.push({ title: e.title, href: `/events/${e.id}`, night, visibility: cleanVisibility(r.visibility) });
      if (!count) continue;
      spots.push({
        kind: "event", id: e.id, href: `/events/${e.id}`, title: e.title, sub: [e.venue, e.time_text].filter(Boolean).join(" · "), image: e.image_credit && !previews ? undefined : eventImage(e.image_url),
        count, nights: [night], ...seen(rs),
      });
    }
    spots.sort((x, y) => y.followed - x.followed || y.people.length - x.people.length || y.count - x.count || x.title.localeCompare(y.title));
    mine.sort((x, y) => x.night.localeCompare(y.night));
    return { available: true as boolean, spots, mine };
  }, { available: false, spots: [], mine: [] });
}

const cityMatch = (id: string, city: CityId) => {
  const c = cityOfId(id);
  return c === "any" || c === city;
};
const uniq = (ps: Profile[]) => [...new Map(ps.map((p) => [p.id, p])).values()];

/** A person's upcoming plans that this viewer is allowed to see (for their profile). */
export async function visiblePlansOf(ownerId: string, viewerId: string): Promise<{ title: string; href: string; night: string }[]> {
  return guard(async () => {
    const rows = await (await db()).query(
      `select np.night, a.id, a.title from night_plans np join activities a on a.id = np.activity_id
        where np.user_id = $2 and np.night >= $3 and a.status = 'published' and ${nameVisibleSql("$1", "np.user_id", "np.visibility")}
        order by np.night limit 6`,
      [viewerId, ownerId, cityToday()],
    );
    return rows.map((r) => ({ title: r.title, href: `/activity/${r.id}`, night: dateStr(r.night) }));
  }, []);
}

/** For "download my data". */
export async function exportGoing(userId: string) {
  return guard(async () => {
    const d = await db();
    const [plans, blocks, usual] = await Promise.all([
      d.query("select activity_id, night, visibility, created_at from night_plans where user_id = $1 order by night", [userId]),
      d.query("select u.username, b.created_at from user_blocks b join users u on u.id = b.blocked_id where b.blocker_id = $1", [userId]),
      exportUsual(userId),
    ]);
    const [u] = await d.query("select board_visibility from users where id = $1", [userId]);
    return { nightPlans: plans, usualSpots: usual, blocked: blocks, boardVisibility: u?.board_visibility ?? "private" };
  }, { nightPlans: [], usualSpots: [], blocked: [], boardVisibility: "private" });
}

/** For reactions: the owner of a night-out plan, if this viewer may see their name on it. */
export async function planOwnerFor(viewerId: string, planId: string): Promise<{ ownerId: string; activityId: string; title: string } | null> {
  return guard(async () => {
    const [r] = await (await db()).query(
      `select np.user_id, np.activity_id, a.title from night_plans np join activities a on a.id = np.activity_id
        where np.id = $2 and np.night >= $3 and ${nameVisibleSql("$1", "np.user_id", "np.visibility")}`,
      [viewerId, planId, cityToday()],
    );
    return r ? { ownerId: r.user_id, activityId: r.activity_id, title: r.title } : null;
  }, null);
}

// ---------- telling friends ----------

/** A few seconds to change your mind or switch to "Only me" before friends hear about it. */
export const GOING_GRACE_MS = 20_000;
const GOING_ALERTS_A_DAY = 2; // more than this still show in the app, but don't buzz

/**
 * "Sam is going to The Early Bird on Saturday. Want in?" for friends (people who follow each other).
 * Reads the plan as it is now, so one that was cancelled or made private tells nobody. Each friend
 * hears about one plan per person per night.
 */
export async function tellFriendsGoing(userId: string, what: { activityId: string; night: string } | { eventId: string }): Promise<number> {
  return guard(async () => {
    const d = await db();
    const [p] = "eventId" in what
      ? await d.query(
          `select e.title, e.starts_on as night, '/events/' || e.id as url from city_event_rsvps r join city_events e on e.id = r.event_id
            where r.user_id = $1 and r.event_id = $2 and r.state = 'going' and r.visibility <> 'private' and e.status = 'published'`,
          [userId, what.eventId])
      : await d.query(
          `select a.title, np.night, '/activity/' || a.id as url from night_plans np join activities a on a.id = np.activity_id
            where np.user_id = $1 and np.activity_id = $2 and np.night = $3 and np.visibility <> 'private' and a.status = 'published'`,
          [userId, what.activityId, what.night]);
    if (!p) return 0;
    const today = cityToday();
    const night = dateStr(p.night);
    // Only the coming week: "Sam is going out in March" can wait until March.
    if (night < today || night > addDays(today, 7)) return 0;
    const [me] = await d.query("select name from users where id = $1", [userId]);
    const label = nightLabel(night, today);
    const when = label === "Tonight" || label === "Tomorrow" ? label.toLowerCase() : `on ${label}`;
    const friends = await d.query(
      `select u.id, (select count(*)::int from notifications n where n.user_id = u.id and n.kind = 'friend_going' and n.created_at > now() - interval '1 day') as recent
         from users u where u.id <> $1 and not u.is_demo and ${mutualSql("$1", "u.id")} and ${notBlockedSql("$1", "u.id")} limit 200`,
      [userId],
    );
    let told = 0;
    for (const f of friends) {
      if (await notify(f.id, { kind: "friend_going", title: `${me.name} is going to ${p.title} ${when}`, body: "Want in?", url: p.url, dedupe: `going:${userId}:${night}`, push: f.recent < GOING_ALERTS_A_DAY })) told++;
    }
    return told;
  }, 0);
}
