"use client";
// Sends first-party analytics events in small batches. No cookies or IDs beyond the login
// session, no device details. Impressions count a card once it has been at least half on
// screen for a second.
import { useEffect, useRef } from "react";

type Ev =
  | { type: "impression" | "outbound"; activityId: string; slot?: string }
  // Featured (paid) cards: counted per placement for the business, never per person.
  | { type: "featured_impression" | "featured_click"; placementId: string; surface: string };
let queue: Ev[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function flush() {
  timer = undefined;
  if (!queue.length) return;
  const events = queue.splice(0, 60);
  const payload = JSON.stringify({ events });
  const sent = typeof navigator !== "undefined" && navigator.sendBeacon?.("/api/events", new Blob([payload], { type: "application/json" }));
  if (!sent) fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
  if (queue.length) timer = setTimeout(flush, 500);
}

/** Take what's waiting, to send along with something else. */
export function takeEvents(): Ev[] {
  clearTimeout(timer);
  timer = undefined;
  return queue.splice(0, 60);
}

/** Send these and wait for them to land (two seconds at most). For just before a feed is worked out again. */
export async function sendNow(events: Ev[]) {
  if (!events.length) return;
  const body = JSON.stringify({ events });
  await fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true, signal: AbortSignal.timeout?.(2000) }).catch(() => {});
}

export function sendEvent(e: Ev) {
  queue.push(e);
  if (e.type === "outbound" || e.type === "featured_click") return flush();
  timer ??= setTimeout(flush, 3000);
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
}

/** Returns a ref callback; attach it to a card with data-activity and optional data-slot. */
export function useImpressions() {
  const observer = useRef<IntersectionObserver | null>(null);
  const timers = useRef(new Map<Element, ReturnType<typeof setTimeout>>());
  const done = useRef(new Set<string>());
  const pending = useRef<Element[]>([]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    observer.current = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          const el = en.target as HTMLElement;
          const id = el.dataset.activity;
          if (!id || done.current.has(id)) continue;
          if (en.isIntersecting) {
            timers.current.set(el, setTimeout(() => {
              done.current.add(id);
              sendEvent({ type: "impression", activityId: id, slot: el.dataset.slot || undefined });
              if (el.dataset.placement) sendEvent({ type: "featured_impression", placementId: el.dataset.placement, surface: el.dataset.surface || "home" });
              observer.current?.unobserve(el);
            }, 1000));
          } else {
            clearTimeout(timers.current.get(el));
            timers.current.delete(el);
          }
        }
      },
      { threshold: 0.5 },
    );
    pending.current.forEach((el) => observer.current!.observe(el));
    pending.current = [];
    const t = timers.current;
    return () => {
      observer.current?.disconnect();
      t.forEach(clearTimeout);
    };
  }, []);
  return (el: Element | null) => {
    if (!el) return;
    if (observer.current) observer.current.observe(el);
    else pending.current.push(el);
  };
}
