"use client";
import { useEffect, useSyncExternalStore } from "react";
import type { Live, LiveItem } from "@/lib/live";
import { showOnIcon } from "./appIcon";
import { sawVersion } from "./newVersion";

// One place in the browser that knows what's new: the numbers in the top bar and the banners read from it.
// It lives outside the pages, so moving between them doesn't lose or repeat anything.

const EVERY_MS = 20_000;
const NONE = { messages: 0, alerts: 0 };

let counts = NONE;
let unread = 0; // messages, as on the app's icon
let since: string | null = null;
let askedAt = 0;
let asking: Promise<void> | null = null;
let bars = 0; // signed-in top bars on screen
let timer: ReturnType<typeof setInterval> | undefined;
let queue: LiveItem[] = [];
let said: { text: string; key: number } | null = null;
const shown = new Set<string>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());
const listen = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** A burst (ten likes at once) becomes one banner with the number, so it never turns into a slideshow. */
export function fold(items: LiveItem[]): LiveItem[] {
  return (["message", "alert"] as const).flatMap((kind) => {
    const of = items.filter((i) => i.kind === kind);
    if (of.length < 3) return of;
    const last = of[of.length - 1];
    const [what, url] = kind === "message" ? ["messages", "/messages"] : ["notifications", "/notifications"];
    return [{ ...last, id: `all:${last.id}`, icon: kind === "message" ? "chat" as const : "bell" as const, title: `${of.length} new ${what}`, body: `Latest: ${last.title}`, url }];
  });
}

/** Ask the server now. Called on a timer, when the app comes back to the front, and after something is read. */
export function refreshLive(): Promise<void> {
  asking ??= (async () => {
    try {
      const r = await fetch(`/api/live${since ? `?since=${encodeURIComponent(since)}` : ""}`);
      if (!r.ok) return;
      const live = (await r.json()) as Live & { version?: string };
      sawVersion(live.version);
      askedAt = Date.now();
      since = live.now;
      unread = live.unread;
      showOnIcon(live.unread, live.waiting);
      if (live.messages !== counts.messages || live.alerts !== counts.alerts) counts = { messages: live.messages, alerts: live.alerts };
      const add = live.fresh.filter((f) => !shown.has(f.id) && decodeURIComponent(location.pathname) !== f.url);
      live.fresh.forEach((f) => shown.add(f.id));
      // A few at most: after a while away, the numbers say the rest.
      if (add.length) queue = [...queue, ...fold(add)].slice(-4);
      changed();
    } catch {} finally { asking = null; }
  })();
  return asking;
}

/** A chat was just opened, which marks it read: the numbers follow right away. An answer already on its way may be from before that. */
export const recheckLive = () => (asking ? asking.then(refreshLive) : refreshLive());

const whenSeen = () => { if (document.visibilityState === "visible") void refreshLive(); };

/** Leaving the app: what was read in the last few seconds comes off the icon. Banners wait for the next real check. */
async function whenLeft() {
  if (document.visibilityState === "visible" || !unread) return;
  try {
    const r = await fetch(`/api/live?since=${encodeURIComponent(new Date().toISOString())}`, { keepalive: true });
    if (!r.ok) return;
    const live = (await r.json()) as Live;
    unread = live.unread;
    showOnIcon(live.unread, live.waiting);
  } catch { /* the next time they open it */ }
}

/** The unread numbers, kept fresh while a signed-in page is open. `always`: this page changes them, so ask again on arrival. */
export function useLiveCounts(on: boolean, always: boolean) {
  const now = useSyncExternalStore(listen, () => counts, () => NONE);
  useEffect(() => {
    if (!on) return;
    if (!bars++) {
      timer = setInterval(whenSeen, EVERY_MS);
      document.addEventListener("visibilitychange", whenSeen);
      document.addEventListener("visibilitychange", whenLeft);
    }
    return () => {
      if (--bars) return;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", whenSeen);
      document.removeEventListener("visibilitychange", whenLeft);
    };
  }, [on]);
  useEffect(() => { if (on && (always || Date.now() - askedAt > EVERY_MS)) void refreshLive(); }, [on, always]);
  return now;
}

/** Signed out: the next person on this browser starts from nothing. */
export function forgetLive() {
  counts = NONE; unread = 0; since = null; askedAt = 0; queue = []; shown.clear();
  showOnIcon(0, []);
  changed();
}

/** A short confirmation at the bottom of the screen, on whatever page they're on. */
export function say(text: string) {
  said = { text, key: Date.now() };
  changed();
}

const top = () => queue[0] ?? null;
export const useBanner = () => useSyncExternalStore(listen, top, () => null);
export const nextBanner = () => { queue = queue.slice(1); changed(); };
export const useSaid = () => useSyncExternalStore(listen, () => said, () => null);
export const unsay = () => { said = null; changed(); };
