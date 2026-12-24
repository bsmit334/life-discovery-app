"use server";
import { cookies, headers } from "next/headers";
import { FRESH_COOKIE, FRESH_SECONDS, freshValue } from "./freshness";
import { recordClientEvents } from "./services";
import { cookieOptionsFor, currentUser } from "./session";

/** Saving what they just saw may hold a refresh up this long, and no longer. */
const SAVE_MS = 2000;

/**
 * Pull to refresh in one trip: saves what they just saw (`events`, as in /api/events), marks the feed as asked for again,
 * and because that sets a cookie, Next sends the new page back in the same answer. It used to take three trips, one after
 * another. `top`: what the feed opened with.
 */
export async function refreshFeed(top: unknown, events: unknown): Promise<void> {
  const u = await currentUser();
  if (u) {
    // What they just saw has to be known before a new order is worked out.
    const saved = recordClientEvents(u.id, events).catch((e) => console.warn("refresh: events not saved", (e as Error).message));
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([saved, new Promise((r) => { timer = setTimeout(r, SAVE_MS); })]);
    clearTimeout(timer);
  }
  const https = (await headers()).get("x-forwarded-proto") === "https";
  (await cookies()).set(FRESH_COOKIE, freshValue(top), { ...cookieOptionsFor(https), maxAge: FRESH_SECONDS });
}
