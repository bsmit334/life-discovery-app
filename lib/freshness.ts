// When a feed should look new. Ideas someone was already shown step back on their next visit, or when they pull down
// to refresh. Within one visit the order holds still, so nothing moves while they're reading.
import { cookies } from "next/headers";

/** Set by lib/refreshFeed.ts (or /api/refresh) when someone asks for a fresh feed: the server's time in milliseconds, then what was at the top ("1766500000000.p_abc"). */
export const FRESH_COOKIE = "lively_fresh";
/** It only has to outlast one visit. After that, being away does the same job. */
export const FRESH_SECONDS = 12 * 3600;

/** When they last asked for a fresh feed, or 0. */
export async function refreshedAt(now = Date.now()): Promise<number> { return (await refreshed(now)).at; }

/** The same, with what was at the top when they asked, so something else can be there now. */
export async function refreshed(now = Date.now()): Promise<{ at: number; from?: string }> {
  const [, time, from] = /^(\d+)(?:\.(.+))?$/.exec((await cookies()).get(FRESH_COOKIE)?.value ?? "") ?? [];
  const at = Number(time);
  return time && at > now - FRESH_SECONDS * 1000 && at <= now + 1000 ? { at, from: topKey(from) } : { at: 0 };
}
/** What the cookie holds after a refresh. The server's clock, because that's what ideas are stamped with when they're shown. */
export const freshValue = (top: unknown, now = Date.now()) => { const key = topKey(top); return `${now}${key ? `.${key}` : ""}`; };
/** A post's or video's id, and nothing else that might be put in a cookie. */
export const topKey = (v: unknown) => (typeof v === "string" && /^[\w:-]{1,80}$/.test(v) ? v : undefined);
