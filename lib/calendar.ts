// Connect Lively to your calendar (/calendar). Each person who connects gets one private address, and their calendar
// app keeps reading it: Apple, Google and Outlook all can, with no sign-in between us and them.
//
// Calendars get shared with partners, family and work, and the address works for anyone who has it. So an entry holds
// what, when and a public place, and never a home address, a booking code, a note somebody wrote, or who else is
// coming. Everything else is behind the link back to Lively, which checks who's asking.
import crypto from "node:crypto";
import { bookingEntry, cleanInclude, eventEntry, nightParts, readerOf, timesIn, type CalendarEntry, type Include, type NightParts, type Reader } from "./calendarKinds";
import type { Booking } from "./boardPieces";
import { toCityEvent } from "./cityEvents";
import { loadAsk } from "./dateAsk";
import { askStates, asksOn } from "./dateAskStore";
import { addDays, cityToday } from "./dates";
import { db, now, type Tx } from "./db";
import { missingTable, notSwitchedOn } from "./errors";
import { notBlockedSql } from "./going";
import { looksLikeAddress } from "./ownPlace";
import { itemPath } from "./pages";
import { loadNight } from "./planStops";
import { siteUrl } from "./siteUrl";
import type { TripData } from "./tripPlan";

/** How far back entries stay, so last week doesn't empty out. */
const KEEP_DAYS = 30;
const MAX_ENTRIES = 500;

const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : "");
const parse = <T>(v: unknown): T => (typeof v === "string" ? JSON.parse(v) : v) as T;
const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(", ") || undefined;
/** Reads that wait for a table that isn't there yet give nothing. */
const none = (e: unknown): never[] => { if (missingTable(e)) return []; throw e; };

// ---------- the connection ----------

export interface Connection { available: boolean; connected: boolean; feed?: string; include: Include; readers: Partial<Record<Reader, string>> }

const newToken = () => crypto.randomBytes(32).toString("base64url");
const feedUrl = (token: string) => `${siteUrl()}/calendar/feed/${token}.ics`;

export async function connection(userId: string): Promise<Connection> {
  try {
    const [r] = await (await db()).query("select * from calendar_feeds where user_id = $1", [userId]);
    return { available: true, connected: !!r, ...(r ? { feed: feedUrl(r.token) } : {}), include: cleanInclude(r ? parse(r.include) : {}), readers: r ? parse(r.readers) : {} };
  } catch (e) {
    if (missingTable(e)) return { available: false, connected: false, include: cleanInclude({}), readers: {} };
    throw e;
  }
}

async function change(userId: string, sql: string, values: unknown[]): Promise<Connection> {
  try {
    await (await db()).query(sql, values);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  return connection(userId);
}

/** Makes the address the first time, and gives back the same one after that. */
export const connect = (userId: string) => change(userId, "insert into calendar_feeds (user_id, token, created_at) values ($1,$2,$3) on conflict (user_id) do nothing", [userId, newToken(), now()]);
export const setInclude = (userId: string, include: unknown) => change(userId, "update calendar_feeds set include = $2::jsonb where user_id = $1", [userId, JSON.stringify(cleanInclude(include))]);
/** A new address, for when the old one got out. The old one stops working right away. */
export const renewLink = (userId: string) => change(userId, "update calendar_feeds set token = $2, readers = '{}' where user_id = $1", [userId, newToken()]);
export const disconnect = (userId: string) => change(userId, "delete from calendar_feeds where user_id = $1", [userId]);

/** Whose calendar an address is for, noting which app asked and when. Null when it doesn't work any more. */
export async function openFeed(token: string, agent: string): Promise<{ userId: string; include: Include } | null> {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const d = await db();
  const [r] = await d.query("select f.* from calendar_feeds f join users u on u.id = f.user_id and u.suspended_at is null where f.token = $1", [token]).catch(none);
  if (!r) return null;
  const reader = readerOf(agent);
  const last = reader && parse<Connection["readers"]>(r.readers)[reader];
  if (reader && (!last || Date.now() - Date.parse(last) > 10 * 60_000)) {
    await d.query("update calendar_feeds set readers = readers || jsonb_build_object($2::text, $3::text) where user_id = $1", [r.user_id, reader, now()]);
  }
  return { userId: r.user_id, include: cleanInclude(parse(r.include)) };
}

// ---------- what goes in it ----------

type Found = CalendarEntry & { /** The listing it's about, so the same thing isn't there twice. */ about?: string[] };

async function plans(d: Tx, userId: string, from: string, maybe: boolean): Promise<Found[]> {
  const rows = await d.query(
    `select g.*, m.status as my_status, a.title as a_title, a.address as a_address, i.title as i_title, i.venue as i_venue, i.status as i_status,
            exists (select 1 from plan_stops s where s.plan_id = g.id and s.kind <> 'when') as stops
       from group_plans g join plan_members m on m.plan_id = g.id and m.user_id = $1
       left join activities a on a.id = g.activity_id and a.status = 'published' left join page_items i on i.id = g.page_item_id
      where g.plan_date >= $2 and m.status = any($3::text[]) order by g.plan_date limit 150`,
    [userId, from, maybe ? ["in", "maybe"] : ["in"]],
  ).catch(none);
  const dates = await askStates(d, rows.map((r) => r.id));
  const homes = new Set((await d.query("select plan_id from plan_homes where plan_id = any($1::text[])", [rows.map((r) => r.id)]).catch(none)).map((r) => r.plan_id));
  const out: Found[] = [];
  for (const r of rows) {
    if (dates.has(r.id)) continue;
    const night: NightParts = r.stops ? nightParts(await loadNight(r.id, userId, true, r.owner_id)) : {};
    const typed = timesIn(r.time_text);
    out.push({
      uid: `plan-${r.id}`, title: r.title, date: day(r.plan_date), path: `/plan/${r.id}`, maybe: r.my_status === "maybe",
      place: r.i_venue || join(r.a_title, r.a_address), ...typed, ...night,
      notes: [
        ...(r.time_text && !typed && night.start === undefined ? [`Time: ${r.time_text}`] : []),
        ...(r.i_status === "cancelled" ? ["The organizer cancelled this."] : []),
        ...(night.notes ?? []),
        ...(homes.has(r.id) ? ["The address is on the plan in Lively."] : []),
      ],
      about: [r.activity_id, r.page_item_id, ...(night.about ?? [])].filter(Boolean),
    });
  }
  return out;
}

/** Dates that got a yes. The entry says where, not that it's a date or who with: other people see calendars. */
async function dates(d: Tx, userId: string, from: string): Promise<Found[]> {
  if (!(await asksOn(d))) return [];
  const rows = await d.query("select a.plan_id from date_asks a join group_plans g on g.id = a.plan_id where a.status = 'yes' and (g.owner_id = $1 or a.by_user = $1) and g.plan_date >= $2 limit 50", [userId, from]);
  const out: Found[] = [];
  for (const r of rows) {
    const p = (await loadAsk(r.plan_id, { userId }))?.picked;
    if (p) out.push({ uid: `plan-${r.plan_id}`, title: p.idea.title, date: p.day, ...timesIn(p.idea.timeText), place: p.idea.kind === "own" ? undefined : join(p.idea.title, p.idea.address), path: `/plan/${r.plan_id}` });
  }
  return out;
}

async function events(d: Tx, userId: string, from: string, maybe: boolean): Promise<Found[]> {
  const rows = await d.query(
    `select e.*, r.state as my_state, r.created_at as answered_at from city_event_rsvps r join city_events e on e.id = r.event_id
      where r.user_id = $1 and e.status = 'published' and coalesce(e.ends_on, e.starts_on) >= $2 and r.state = any($3::text[]) order by e.starts_on limit 200`,
    [userId, from, maybe ? ["going", "interested"] : ["going"]],
  );
  return rows.map((r) => ({ ...eventEntry(toCityEvent(r), cityToday(new Date(r.answered_at))), maybe: r.my_state === "interested", about: [r.id] }));
}

async function goingOut(d: Tx, userId: string, from: string): Promise<Found[]> {
  const rows = await d.query("select np.id, np.night, a.id as a_id, a.title, a.address from night_plans np join activities a on a.id = np.activity_id and a.status = 'published' where np.user_id = $1 and np.night >= $2", [userId, from]).catch(none);
  return rows.map((r) => ({ uid: `going-${r.id}`, title: r.title, date: day(r.night), place: join(r.title, r.address), path: `/activity/${r.a_id}`, about: [r.a_id] }));
}

async function trips(d: Tx, userId: string, from: string): Promise<Found[]> {
  const rows = await d.query(
    `select t.* from trips t where t.start_date is not null and t.start_date + greatest(jsonb_array_length(t.data->'days'), 1) > $2::date
        and (t.user_id = $1 or exists (select 1 from trip_members m where m.trip_id = t.id and m.user_id = $1))`, [userId, from]).catch(none);
  return rows.map((r) => {
    const days = parse<TripData>(r.data).days;
    const date = day(r.start_date);
    return {
      uid: `trip-${r.id}`, title: r.title, date, lastDate: days.length > 1 ? addDays(date, days.length - 1) : undefined, place: r.place && !looksLikeAddress(r.place) ? r.place : undefined, path: `/trip/${r.id}`,
      // Hours stay in the notes: the trip may be in another time zone.
      notes: days.flatMap((x, i) => {
        const stops = x.stops.filter((s) => s.kind !== "stay" && !looksLikeAddress(s.title)).map((s) => [s.time, s.title].filter(Boolean).join(" "));
        return stops.length ? [`Day ${i + 1}: ${stops.join("; ")}`] : [];
      }),
      about: r.activity_id ? [r.activity_id] : [],
    };
  });
}

async function board(d: Tx, userId: string, from: string): Promise<Found[]> {
  const items = await d.query(
    `select b.id, b.title, b.plan_date, b.activity_id, a.title as a_title, a.address from board_items b left join activities a on a.id = b.activity_id and a.status = 'published'
      where b.user_id = $1 and b.plan_date ~ '^\\d{4}-\\d{2}-\\d{2}$' and b.plan_date >= $2 and b.state <> 'tried' order by b.plan_date limit 200`, [userId, from]);
  const booked = await d.query("select id, data from board_blocks where user_id = $1 and kind = 'booking' and data->>'start' >= $2 limit 200", [userId, from]).catch(none);
  return [
    ...items.map((r): Found => ({ uid: `board-${r.id}`, title: r.title, date: r.plan_date, place: join(r.address && r.a_title, r.address), path: r.a_title ? `/activity/${r.activity_id}` : "/board", about: r.activity_id ? [r.activity_id] : [] })),
    ...booked.flatMap((r): Found[] => {
      const b = parse<Booking>(r.data);
      // A plan put on the board is already here as a plan, or left out because they can't make it.
      if (b.link && b.link.startsWith(siteUrl()) && /\/plan\//.test(b.link)) return [];
      const e = bookingEntry(r.id, b);
      return e ? [e] : [];
    }),
  ];
}

async function schedules(d: Tx, userId: string): Promise<Found[]> {
  const rows = await d.query(
    `select i.*, u.username, u.name as owner_name from page_section_follows f join page_sections s on s.id = f.section_id and s.status = 'published'
       join page_items i on i.section_id = s.id and i.status = 'published' join users u on u.id = s.user_id
      where f.user_id = $1 and i.item_date >= $2 and u.account_type = 'business' and u.username is not null and u.suspended_at is null and ${notBlockedSql("$1", "u.id")} order by i.item_date limit 300`,
    [userId, cityToday()],
  ).catch(none);
  const min = (t: string | null) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : undefined);
  return rows.map((r) => {
    const start = min(r.start_time), end = min(r.end_time);
    return { uid: r.id, title: `${r.owner_name}: ${r.title}`, date: day(r.item_date), ...(start !== undefined ? { start, ...(end !== undefined ? { end: end > start ? end : end + 1440 } : {}) } : {}), place: r.venue || undefined, path: itemPath({ username: r.username }, r.id), about: [r.id] };
  });
}

/** Everything on someone's calendar, soonest first. The same thing on the same day shows once, as the fullest version. */
export async function calendarOf(userId: string, include: Include, from = addDays(cityToday(), -KEEP_DAYS)): Promise<CalendarEntry[]> {
  const d = await db();
  const found = (await Promise.all([
    plans(d, userId, from, include.maybe), dates(d, userId, from), events(d, userId, from, include.maybe),
    include.trips ? trips(d, userId, from) : [], goingOut(d, userId, from), include.board ? board(d, userId, from) : [], include.schedules ? schedules(d, userId) : [],
  ])).flat();
  const seen = new Set<string>();
  const out: CalendarEntry[] = [];
  for (const { about = [], ...e } of found) {
    const keys = about.map((a) => `${a}|${e.date}`);
    if (keys.some((k) => seen.has(k))) continue;
    for (const k of keys) seen.add(k);
    out.push(e);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? -1) - (b.start ?? -1)).slice(0, MAX_ENTRIES);
}

/** For "Download my data". Not the address itself, which would open the calendar to whoever has the file. */
export async function exportCalendar(userId: string) {
  const c = await connection(userId);
  return { connected: c.connected, include: c.include, lastRead: c.readers };
}
