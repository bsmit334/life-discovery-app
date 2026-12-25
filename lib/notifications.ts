// In-app notifications and gentle reminders. No streaks, no "you haven't opened the app" nudges:
// only things the person asked for (a plan they made, friends who invited them) and at most one
// "your weekend picks" message a week. Every kind can be switched off in Settings, and email is
// opt-in (off until the person turns it on).
// Reminders are created two ways so they work with or without a scheduler: a daily Vercel Cron
// (/api/cron/reminders) and, as a fallback, whenever someone opens the app.
import { askStates } from "./dateAskStore";
import { mailingAddress } from "./email";
import { unsubscribeApi, unsubscribePage } from "./unsubscribe";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { appUrl, sendEmail } from "./email";
import { getFeed } from "./services";
import { CITIES, cityOfId, eventCitySql, type CityId } from "./cities";
import { isSoldOut, toCityEvent } from "./cityEvents";
import { afterResponse, sendPush, type PushTopic } from "./push";

export const TZ = "America/Toronto"; // London, Ontario

/** Today's date (YYYY-MM-DD) in London, Ontario. */
export function localDate(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function addDays(date: string, n: number): string {
  const t = new Date(date + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
/** 0 = Sunday ... 6 = Saturday */
export const weekday = (date: string) => new Date(date + "T12:00:00Z").getUTCDay();
const dateOnly = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null);
export const niceDate = (date: string) => new Date(date + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

// ---------- settings ----------

export interface ReminderSettings {
  weeklyPicks: boolean;
  planReminders: boolean;
  friendActivity: boolean;
  email: boolean;
}
export const DEFAULT_SETTINGS: ReminderSettings = { weeklyPicks: true, planReminders: true, friendActivity: true, email: false };

export async function getReminderSettings(userId: string): Promise<ReminderSettings & { available: boolean }> {
  try {
    const [r] = await (await db()).query("select * from reminder_settings where user_id = $1", [userId]);
    if (!r) return { ...DEFAULT_SETTINGS, available: true };
    return { weeklyPicks: r.weekly_picks, planReminders: r.plan_reminders, friendActivity: r.friend_activity, email: r.email, available: true };
  } catch (e) {
    if (missingTable(e)) return { ...DEFAULT_SETTINGS, available: false };
    throw e;
  }
}

export async function saveReminderSettings(userId: string, patch: Partial<ReminderSettings>): Promise<ReminderSettings> {
  const cur = await getReminderSettings(userId);
  if (!cur.available) throw notSwitchedOn();
  const pick = (k: keyof ReminderSettings) => (typeof patch[k] === "boolean" ? (patch[k] as boolean) : cur[k]);
  const s: ReminderSettings = { weeklyPicks: pick("weeklyPicks"), planReminders: pick("planReminders"), friendActivity: pick("friendActivity"), email: pick("email") };
  await (await db()).query(
    `insert into reminder_settings (user_id, weekly_picks, plan_reminders, friend_activity, email, updated_at) values ($1,$2,$3,$4,$5,$6)
     on conflict (user_id) do update set weekly_picks = excluded.weekly_picks, plan_reminders = excluded.plan_reminders,
       friend_activity = excluded.friend_activity, email = excluded.email, updated_at = excluded.updated_at`,
    [userId, s.weeklyPicks, s.planReminders, s.friendActivity, s.email, now()],
  );
  return s;
}

// ---------- notifications ----------

export type NotifyKind =
  | "plan_invite" | "plan_rsvp" | "plan_change" | "board_invite" | "board_item" // friends
  | "year_invite" | "year_news" // a 2027 board with friends
  | "friend_going" // a friend picked a night out
  | "plan_reminder" | "weekly_picks" // reminders
  | "claim" // business
  | "schedule_change" // a date moved or was called off on a schedule you follow, or a plan you're in
  | "post_hidden" // creators
  | "comment_removed" | "account_review" // curators
  | "reaction" | "comment" | "tag" | "match" | "story" // social
  | "recap" // monthly recap
  | "new_follower" // someone followed you, or followed you back
  | "invite_joined"; // growth: someone joined from your invite

const SETTING_FOR: Partial<Record<NotifyKind, keyof ReminderSettings>> = {
  plan_invite: "friendActivity", plan_rsvp: "friendActivity", plan_change: "friendActivity", board_invite: "friendActivity", board_item: "friendActivity", invite_joined: "friendActivity", new_follower: "friendActivity",
  year_invite: "friendActivity", year_news: "friendActivity",
  friend_going: "friendActivity", plan_reminder: "planReminders", schedule_change: "planReminders", weekly_picks: "weeklyPicks",
  reaction: "friendActivity", comment: "friendActivity", tag: "friendActivity", match: "friendActivity", story: "friendActivity", recap: "weeklyPicks",
};

const PROMOTIONAL = new Set<NotifyKind>(["weekly_picks", "recap"]);

/** The few kinds that also go to phones with alerts turned on (lib/push.ts). The rest wait in the app. */
const PUSH_FOR: Partial<Record<NotifyKind, PushTopic>> = {
  plan_invite: "plans", plan_rsvp: "plans", plan_change: "plans", plan_reminder: "plans", schedule_change: "plans", friend_going: "plans", year_invite: "plans",
  new_follower: "messages",
  weekly_picks: "weekend",
};

export interface Notification {
  id: string;
  kind: NotifyKind;
  title: string;
  body: string;
  url?: string;
  read: boolean;
  createdAt: string;
}

const toNote = (r: Record<string, any>): Notification => ({
  id: r.id, kind: r.kind, title: r.title, body: r.body, url: r.url ?? undefined, read: !!r.read_at, createdAt: new Date(r.created_at).toISOString(),
});

/**
 * Add a notification, unless one with the same dedupe key exists or the person switched that kind off.
 * Sends it to their phone if they turned on alerts (unless push is false) and emails it if they opted
 * in to email. Never throws: a failed notification must not break the
 * action that caused it.
 */
export async function notify(
  userId: string,
  n: { kind: NotifyKind; title: string; body?: string; url?: string; dedupe?: string; push?: boolean },
): Promise<boolean> {
  try {
    const settings = await getReminderSettings(userId);
    if (!settings.available) return false;
    const key = SETTING_FOR[n.kind];
    if (key && !settings[key]) return false;
    const d = await db();
    const id = newId("ntf");
    const rows = await d.query(
      `insert into notifications (id, user_id, kind, title, body, url, dedupe_key, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8)
       on conflict (user_id, dedupe_key) do nothing returning id`,
      [id, userId, n.kind, n.title.slice(0, 160), (n.body ?? "").slice(0, 600), n.url ?? null, n.dedupe ?? null, now()],
    );
    if (!rows.length) return false;
    const topic = PUSH_FOR[n.kind];
    if (topic && n.push !== false) {
      const body = n.body && n.body !== n.title ? n.body : "";
      await afterResponse(() => sendPush(userId, topic, { title: n.title, body, url: n.url, tag: n.dedupe, quiet: true }));
    }
    // Weekend picks and recaps are the closest thing we send to marketing. They wait until a mailing
    // address is set, because Canada's anti-spam law wants one in every such email.
    if (settings.email && (!PROMOTIONAL.has(n.kind) || mailingAddress())) {
      const [u] = await d.query("select email from users where id = $1", [userId]);
      if (u?.email) {
        const text = [n.body || n.title, n.url ? appUrl(n.url) : "", `You're getting this because you turned on email reminders in Lively. Stop these emails: ${unsubscribePage(userId)}`]
          .filter(Boolean)
          .join("\n\n");
        if (await sendEmail({ to: u.email, subject: n.title, text, unsubscribeUrl: unsubscribeApi(userId) })) await d.query("update notifications set emailed = true where id = $1", [id]);
      }
    }
    return true;
  } catch (e) {
    if (!missingTable(e)) console.error("notify failed", e);
    return false;
  }
}

export async function listNotifications(userId: string, limit = 60): Promise<{ available: boolean; items: Notification[] }> {
  try {
    const rows = await (await db()).query("select * from notifications where user_id = $1 order by created_at desc limit $2", [userId, limit]);
    return { available: true, items: rows.map(toNote) };
  } catch (e) {
    if (missingTable(e)) return { available: false, items: [] };
    throw e;
  }
}

export async function unreadCount(userId: string): Promise<number> {
  try {
    const [r] = await (await db()).query("select count(*)::int as n from notifications where user_id = $1 and read_at is null", [userId]);
    return r.n;
  } catch (e) {
    if (missingTable(e)) return 0;
    throw e;
  }
}

export async function markRead(userId: string, ids?: string[]) {
  try {
    if (ids?.length) await (await db()).query("update notifications set read_at = now() where user_id = $1 and id = any($2::text[]) and read_at is null", [userId, ids]);
    else await (await db()).query("update notifications set read_at = now() where user_id = $1 and read_at is null", [userId]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

// ---------- reminders ----------

/** The Saturday this week's "weekend picks" are for, or null outside Thursday to Saturday. */
export function weekendFor(today: string): string | null {
  const wd = weekday(today);
  return wd >= 4 && wd <= 6 ? addDays(today, 6 - wd) : null;
}

/** Events on this weekend (Saturday and Sunday), for the weekend picks. */
export async function weekendEvents(saturday: string, limit = 6, city: CityId = "london"): Promise<{ id: string; title: string; startsOn: string; venue: string }[]> {
  try {
    const rows = await (await db()).query(
      `select * from city_events
        where status = 'published' and ${eventCitySql(city, "id")} and starts_on <= $2 and coalesce(ends_on, starts_on) >= $1
        order by (source = 'curated') desc, starts_on, title limit $3`,
      [saturday, addDays(saturday, 1), limit + 20],
    );
    return rows.map(toCityEvent).filter((e) => !isSoldOut(e)).slice(0, limit).map((e) => ({ id: e.id, startsOn: e.startsOn, title: e.title, venue: e.venue }));
  } catch {
    return [];
  }
}

/**
 * The city someone lives their life in, for messages sent when they aren't here (the city they browse is
 * only a cookie): whichever most of their latest saves, taps and events are in. London if they have none.
 */
export async function homeCity(userId: string): Promise<CityId> {
  const rows = await (await db()).query(
    `select id, event from (
       select activity_id as id, false as event, created_at from board_items where user_id = $1 and activity_id is not null
       union all select activity_id, false, created_at from feedback where user_id = $1
       union all select event_id, true, created_at from city_event_rsvps where user_id = $1
     ) x order by created_at desc limit 60`,
    [userId],
  ).catch(() => []);
  let toronto = 0;
  for (const r of rows) toronto += r.id.startsWith("tor_") ? 1 : r.event || cityOfId(r.id) === "london" ? -1 : 0;
  return toronto > 0 ? "toronto" : "london";
}

const listWords = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/**
 * Create any reminders due for one person today. Safe to call often: every reminder has a
 * dedupe key, so each plan gets one reminder per date and each weekend one picks message.
 * Phones are only alerted by the daily run: someone opening the app is already looking at it.
 */
export async function remindersFor(userId: string, today = localDate(), push = false): Promise<number> {
  const settings = await getReminderSettings(userId);
  if (!settings.available) return 0;
  const d = await db();
  let sent = 0;
  const tomorrow = addDays(today, 1);
  if (settings.planReminders) {
    const due: { key: string; title: string; date: string; url: string; body: string }[] = [];
    const board = await d.query(
      "select id, title, activity_id, plan_date from board_items where user_id = $1 and state = 'planning' and plan_date in ($2, $3)",
      [userId, today, tomorrow],
    );
    for (const b of board) due.push({ key: `remind:${b.activity_id ?? b.id}:${b.plan_date}`, title: b.title, date: b.plan_date, url: b.activity_id ? `/activity/${b.activity_id}` : "/board", body: "" });
    const plans = await d.query(
      `select g.*, (select count(*)::int from plan_members x where x.plan_id = g.id and x.status = 'in') as going
         from group_plans g join plan_members m on m.plan_id = g.id
        where m.user_id = $1 and m.status in ('in','maybe') and g.plan_date in ($2::date, $3::date)`,
      [userId, today, tomorrow],
    );
    const dates = await askStates(d, plans.map((p) => p.id));
    for (const p of plans) {
      const date = dateOnly(p.plan_date)!;
      due.push({ key: `remind:${p.activity_id ?? p.id}:${date}`, title: p.title, date, url: `/plan/${p.id}`, body: dates.has(p.id) ? (p.time_text ? `${p.time_text}.` : "") : `${p.going} going${p.time_text ? ` · ${p.time_text}` : ""}.` });
    }
    // Games and events on schedules they follow. Imported here because lib/pages uses notify too.
    const { followedDates } = await import("./pages");
    for (const i of await followedDates(userId, [today, tomorrow])) due.push({ key: `remind:${i.id}:${i.date}`, title: i.title, date: i.date, url: i.url, body: i.body });
    for (const r of due) {
      const when = r.date === today ? "Today" : "Tomorrow";
      if (await notify(userId, { kind: "plan_reminder", title: `${when}: ${r.title}`, body: `${when}: ${r.title}. ${r.body} Have fun.`.replace(/\s+/g, " ").trim(), url: r.url, dedupe: r.key, push })) sent++;
    }
  }
  // The Friday drop: one message for the weekend, on Friday (or Saturday if Friday was missed).
  const saturday = weekday(today) >= 5 ? weekendFor(today) : null;
  if (settings.weeklyPicks && saturday) {
    const key = `weekly:${saturday}`;
    const exists = await d.query("select 1 from notifications where user_id = $1 and dedupe_key = $2", [userId, key]);
    const [p] = await d.query("select onboarded from preferences where user_id = $1", [userId]);
    if (!exists.length && p?.onboarded) {
      const city = await homeCity(userId);
      const picks = (await getFeed(userId, city)).slice(0, 3).map((r) => r.activity.title);
      const events = await weekendEvents(saturday, 2, city);
      const social = await weekendSocial(userId, today);
      if (picks.length || social.lines.length) {
        const body = [
          ...social.lines,
          picks.length ? `Three ideas for this weekend: ${listWords(picks)}.` : "",
          events.length ? `Also on in ${CITIES[city].name}: ${listWords(events.map((e) => e.title))}.` : "",
          "No pressure, just ideas.",
        ].filter(Boolean).join(" ");
        if (await notify(userId, { kind: "weekly_picks", title: "Your weekend", body, url: social.friendsOut ? "/going?when=weekend" : "/weekend", dedupe: key, push })) sent++;
      }
    }
  }
  // Early in a new month: last month's recap, if there's anything in it.
  if (settings.weeklyPicks) {
    const { recapNotice } = await import("./recap");
    if (await recapNotice(userId, today)) sent++;
  }
  const { yearNotice } = await import("./yearBoards");
  if (await yearNotice(userId, today)) sent++;
  return sent;
}

/** Friends heading out this weekend and friend matches, for the Friday drop. Names follow the usual privacy rules. */
async function weekendSocial(userId: string, today: string): Promise<{ lines: string[]; friendsOut: boolean }> {
  try {
    const { goingOut, weekendNights } = await import("./going");
    const { friendMatches } = await import("./matches");
    const nights = weekendNights(today);
    const spots = [...(await goingOut(userId, nights, "london")).spots, ...(await goingOut(userId, nights, "toronto")).spots].filter((s) => s.people.length);
    const people = [...new Set(spots.flatMap((s) => s.people.map((p) => p.username)))];
    const lines: string[] = [];
    if (people.length) {
      const names = people.length > 3 ? `${people.slice(0, 2).join(", ")} and ${people.length - 2} more friends` : listWords(people);
      lines.push(`${names} ${people.length === 1 ? "is" : "are"} going out this weekend: ${listWords(spots.slice(0, 3).map((s) => s.title))}.`);
    }
    const [m] = await friendMatches(userId, 1);
    if (m) lines.push(`You and ${m.friends[0].username} both want to try ${m.activity.title}. Make it a plan?`);
    return { lines, friendsOut: people.length > 0 };
  } catch (e) {
    console.error("weekend social failed", e);
    return { lines: [], friendsOut: false };
  }
}

/** Daily cron: reminders for everyone who has signed in within the last 30 days. */
export async function runAllReminders(today = localDate()): Promise<{ people: number; sent: number }> {
  const d = await db();
  const users = await d.query(
    `select u.id from users u where u.role = 'user' and not u.is_demo
        and exists(select 1 from sessions s where s.user_id = u.id and s.expires_at > now())
      order by u.created_at limit 2000`,
  );
  let sent = 0;
  for (const u of users) {
    try {
      sent += await remindersFor(u.id, today, true);
    } catch (e) {
      if (missingTable(e)) throw new AppError(503, "Reminders aren't switched on yet (run supabase/008).");
      console.error("reminders failed for a user", e);
    }
  }
  return { people: users.length, sent };
}

/**
 * The daily run, at most once a day and not before 9 a.m. Started by a signed-in member opening the
 * app, so alerts still go out on days the scheduled run doesn't (for example, no CRON_SECRET).
 */
export async function runDailyOnce(at = new Date()): Promise<boolean> {
  const hour = Number(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(at));
  if (hour < 9) return false;
  const today = localDate(at);
  const claimed = await (await db()).query(
    `insert into app_state (key, value, updated_at) values ('reminders_day', $1, now())
     on conflict (key) do update set value = excluded.value, updated_at = now() where app_state.value < excluded.value returning key`,
    [today],
  );
  if (!claimed.length) return false;
  await runAllReminders(today);
  return true;
}
