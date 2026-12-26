// Opt-in phone alerts (web push). Off until someone taps "Turn on" on a device, and tied to that
// device's login, so logging out stops them there.
//  - Only things worth a buzz: messages, friend requests, plans with friends, the Friday picks.
//    Reactions, comments, stories and matches stay inside the app.
//  - People you don't know yet (friend requests, message requests) get at most STRANGER_ALERTS_A_DAY buzzes a day between them.
//  - The text of a message is never in the alert, only who it's from, because lock screens are public.
//  - Every alert carries how many messages are unread, which public/sw.js puts on the app's icon.
//  - Quiet from 11 p.m. to 8 a.m. for everything except messages. Quiet alerts still show in the app.
// Free: the app signs alerts with its own key pair, made on first use and kept in app_state.
import { generateVAPIDKeys, sendNotification } from "web-push";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { sessionKeys } from "./password";
import { siteUrl } from "./siteUrl";
import { unreadTotal } from "./unread";

export interface PushSettings { messages: boolean; plans: boolean; weekend: boolean }
export type PushTopic = keyof PushSettings;
export interface PushState {
  available: boolean;
  userId: string;
  publicKey?: string;
  /** Alerts are on for the device making this request. */
  on: boolean;
  settings: PushSettings;
}
export interface PushMessage { title: string; body?: string; url?: string; /** A newer alert with the same tag replaces the older one. */ tag?: string; /** Hold to the night-time quiet even where the topic doesn't. */ quiet?: boolean; /** Only brings the number and the words up to date: no sound or buzz. */ silent?: boolean }

const DEFAULTS: PushSettings = { messages: true, plans: true, weekend: true };
const MAX_DEVICES = 10;

// The address comes from the browser and our server posts to it, so only real push services are allowed.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
export function isPushEndpoint(v: unknown): v is string {
  if (typeof v !== "string" || v.length > 2000) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.port && !u.username && !u.password && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

function cleanSubscription(v: unknown): { endpoint: string; p256dh: string; auth: string } {
  const s = v as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | undefined;
  const bytes = (k: unknown) => (typeof k === "string" && /^[\w-]{1,200}=*$/.test(k) ? Buffer.from(k, "base64url") : Buffer.alloc(0));
  const key = bytes(s?.keys?.p256dh);
  if (!isPushEndpoint(s?.endpoint) || key.length !== 65 || key[0] !== 4 || bytes(s?.keys?.auth).length !== 16) {
    throw new AppError(400, "This browser's alerts aren't supported.");
  }
  return { endpoint: s!.endpoint as string, p256dh: s!.keys!.p256dh as string, auth: s!.keys!.auth as string };
}

async function vapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const d = await db();
  const read = async () => (await d.query("select value from app_state where key = 'vapid'"))[0]?.value;
  let value = await read();
  if (!value) {
    // Two servers may get here at once: the first one in wins and both read back the same pair.
    await d.query("insert into app_state (key, value) values ('vapid', $1) on conflict (key) do nothing", [JSON.stringify(generateVAPIDKeys())]);
    value = await read();
  }
  return JSON.parse(value);
}

async function settingsOf(userId: string): Promise<PushSettings> {
  const [r] = await (await db()).query("select messages, plans, weekend from push_settings where user_id = $1", [userId]);
  return r ? { messages: r.messages, plans: r.plans, weekend: r.weekend } : { ...DEFAULTS };
}

export async function getPushState(userId: string, session: string): Promise<PushState> {
  try {
    const rows = await (await db()).query("select 1 from push_subscriptions where user_id = $1 and session_token = $2", [userId, session]);
    return { available: true, userId, publicKey: (await vapidKeys()).publicKey, on: rows.length > 0, settings: await settingsOf(userId) };
  } catch (e) {
    if (missingTable(e)) return { available: false, userId, on: false, settings: { ...DEFAULTS } };
    throw e;
  }
}

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

/** Turn alerts on for this device. */
export async function subscribe(userId: string, session: string, subscription: unknown) {
  const s = cleanSubscription(subscription);
  await guard(async () => {
    const d = await db();
    // A browser has one address, so signing in as someone else on it moves it to the new account.
    await d.query(
      `insert into push_subscriptions (id, user_id, session_token, endpoint, p256dh, auth, created_at) values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (endpoint) do update set user_id = excluded.user_id, session_token = excluded.session_token, p256dh = excluded.p256dh, auth = excluded.auth`,
      [newId("psh"), userId, session, s.endpoint, s.p256dh, s.auth, now()],
    );
    // One address per login: browsers sometimes hand out a new one.
    await d.query("delete from push_subscriptions where session_token = $1 and endpoint <> $2", [session, s.endpoint]);
    await d.query(
      "delete from push_subscriptions where user_id = $1 and id not in (select id from push_subscriptions where user_id = $1 order by created_at desc limit $2)",
      [userId, MAX_DEVICES],
    );
  });
}

/** Turn alerts off for this device. */
export async function unsubscribe(userId: string, session: string) {
  await guard(async () => (await db()).query("delete from push_subscriptions where user_id = $1 and session_token = $2", [userId, session]));
}

/** Another account is in use on this device now. The browser reconnects this one's alerts when it's back. */
export async function pauseAlerts(token: string) {
  try {
    await (await db()).query("delete from push_subscriptions where session_token = any($1::text[])", [sessionKeys(token)]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

export async function savePushSettings(userId: string, patch: Partial<Record<PushTopic, unknown>>): Promise<PushSettings> {
  return guard(async () => {
    const s = await settingsOf(userId);
    for (const k of Object.keys(DEFAULTS) as PushTopic[]) if (typeof patch[k] === "boolean") s[k] = patch[k] as boolean;
    await (await db()).query(
      `insert into push_settings (user_id, messages, plans, weekend, updated_at) values ($1,$2,$3,$4,$5)
       on conflict (user_id) do update set messages = excluded.messages, plans = excluded.plans, weekend = excluded.weekend, updated_at = excluded.updated_at`,
      [userId, s.messages, s.plans, s.weekend, now()],
    );
    return s;
  });
}

/** 11 p.m. to 8 a.m. in London and Toronto. */
export function isQuiet(at = new Date()): boolean {
  const h = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", hourCycle: "h23" }).format(at));
  return h >= 23 || h < 8;
}

/** Send to every device this person turned alerts on for. Returns how many were accepted. Never throws. */
export async function sendPush(userId: string, topic: PushTopic | "test", m: PushMessage, only?: { session: string }): Promise<number> {
  try {
    if (topic !== "test" && (topic !== "messages" || m.quiet) && isQuiet()) return 0;
    const d = await db();
    const devices = await d.query(
      `select p.id, p.endpoint, p.p256dh, p.auth from push_subscriptions p join sessions s on s.token = p.session_token
        where p.user_id = $1 and s.expires_at > now() and ($2::text is null or p.session_token = $2)`,
      [userId, only?.session ?? null],
    );
    if (!devices.length || (topic !== "test" && !(await settingsOf(userId))[topic])) return 0;
    const [keys, unread] = await Promise.all([vapidKeys(), unreadTotal(userId)]);
    const payload = JSON.stringify({ title: m.title.slice(0, 120), body: (m.body ?? "").slice(0, 300), url: m.url ?? "/notifications", tag: m.tag, silent: m.silent, unread });
    const results = await Promise.all(devices.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          vapidDetails: { subject: siteUrl(), ...keys },
          TTL: topic === "messages" ? 86400 : 12 * 3600, // an old alert is worse than none
          urgency: topic === "messages" ? "high" : "normal",
          timeout: 8000,
        });
        return 1;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        // The phone removed the app or switched alerts off: forget this address.
        if (status === 404 || status === 410) await d.query("delete from push_subscriptions where id = $1", [s.id]);
        else console.error("push failed", new URL(s.endpoint).hostname, status ?? (e as Error).message);
        return 0;
      }
    }));
    return results.reduce<number>((a, b) => a + b, 0);
  } catch (e) {
    if (!missingTable(e)) console.error("push failed", e);
    return 0;
  }
}

const STRANGER_ALERTS_A_DAY = 5;

/** Whether one more friend or message request may buzz their phone today (`except`: the conversation it's for). The rest still show in the app. */
export async function strangerMayBuzz(userId: string, except?: string): Promise<boolean> {
  try {
    const [{ n }] = await (await db()).query(
      `select (select count(*) from notifications where user_id = $1 and kind = 'new_follower' and dedupe_key like 'follow:%' and created_at > now() - interval '1 day')::int
            + (select count(*) from conversations where (user_a = $1 or user_b = $1) and started_by <> $1 and status = 'request' and id is distinct from $2 and created_at > now() - interval '1 day')::int as n`,
      [userId, except ?? null],
    );
    return n < STRANGER_ALERTS_A_DAY;
  } catch (e) {
    if (missingTable(e)) return true;
    throw e;
  }
}

/** Run something once the response has been sent, or right away outside a request (tests, scripts). */
export async function afterResponse(fn: () => Promise<unknown>) {
  try {
    const { after } = await import("next/server");
    after(fn);
  } catch {
    await fn();
  }
}

/** For "Download my data": where alerts are on (the service, not the secret address) and your choices. */
export async function exportPush(userId: string) {
  try {
    const rows = await (await db()).query("select endpoint, created_at from push_subscriptions where user_id = $1", [userId]);
    return { devices: rows.map((r) => ({ service: new URL(r.endpoint).hostname, since: r.created_at })), settings: await settingsOf(userId) };
  } catch (e) {
    if (missingTable(e)) return { devices: [], settings: null };
    throw e;
  }
}
