// When a feed should look new. Ideas someone was already shown step back on their next visit, or when they pull down
// to refresh. Within one visit the order holds still, so nothing moves while they're reading.
import { cookies } from "next/headers";

/** Set by /api/refresh when someone asks for a fresh feed: the server's time in milliseconds. */
export const FRESH_COOKIE = "lively_fresh";
/** It only has to outlast one visit. After that, being away does the same job. */
export const FRESH_SECONDS = 12 * 3600;

/** When they last asked for a fresh feed, or 0. */
export async function refreshedAt(now = Date.now()): Promise<number> {
  const at = Number((await cookies()).get(FRESH_COOKIE)?.value);
  return Number.isFinite(at) && at > now - FRESH_SECONDS * 1000 && at <= now + 1000 ? at : 0;
}
