"use client";
import "./pull-refresh.css";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { call } from "@/lib/client";
import Icon from "./Icon";
import { flushEvents } from "./track";

/** How far to pull before letting go refreshes, in pixels the marker moves (half of what the finger does). */
const FAR = 56, MOST = 84;
/** Away this long and the page is out of date: it refreshes by itself the moment they come back, never while they look. */
const AWAY_MS = 3 * 3600_000;
/** Tapping the lit tab again: components/NavBar.tsx sends this, and stops there if it's answered. */
export const AGAIN = "lively:again";
/** The refreshed feed is a new page, so it picks up from here that it should say so. */
let landed = 0;
const NOTE_MS = 2600;
const BUSY = ".modal-back, .modal, .st-root, [role=dialog]";

/**
 * Pull down at the top for a fresh feed, or tap the tab you're already on. `scroller` is the box that scrolls, when it
 * isn't the page itself. `onStart` runs just before the new one is asked for.
 */
export default function PullRefresh({ scroller, href, onStart, top: first, note = "Refreshed" }: { /** What the feed opens with now, so the next one opens with something else. */ top?: string; /** Said once the new one is in. */ note?: string; scroller?: React.RefObject<HTMLElement | null>; /** Where a fresh one lives, when that isn't this address. */ href?: string; onStart?: () => void }) {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [asking, setAsking] = useState(false);
  const [loading, start] = useTransition();
  const busy = useRef(false);
  busy.current = asking || loading;
  const starting = useRef(onStart);
  starting.current = onStart;
  const opens = useRef(first);
  opens.current = first;
  const [said, setSaid] = useState("");
  useEffect(() => { if (Date.now() - landed < 30_000) setSaid(note); landed = 0; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), NOTE_MS); return () => clearTimeout(t); }, [said]);
  const top = useCallback(() => (scroller ? scroller.current?.scrollTop ?? 0 : window.scrollY), [scroller]);
  const toTop = useCallback((smooth: boolean) => (scroller ? scroller.current : window)?.scrollTo({ top: 0, behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" }), [scroller]);

  const refresh = useCallback(async () => {
    // Offline, asking would swap the page for the browser's own error page.
    if (busy.current) return;
    if (!navigator.onLine) return setSaid("You're offline");
    busy.current = true;
    setAsking(true);
    setSaid("");
    try {
      await flushEvents(); // what they just saw has to be known before a new order is worked out
      await call("/api/refresh", { top: opens.current });
      landed = Date.now();
      starting.current?.();
      toTop(false);
      start(() => { if (href) router.replace(href, { scroll: false }); router.refresh(); });
    } catch { setSaid("Couldn't refresh. Try again"); } // the feed they have is still there
    setAsking(false);
  }, [router, href, toTop]);

  useEffect(() => {
    const el: HTMLElement | Document = scroller?.current ?? document;
    let from: { x: number; y: number } | null = null, now = 0;
    const down = (e: TouchEvent) => {
      const t = e.target as Element;
      from = e.touches.length === 1 && top() <= 1 && !busy.current && !t.closest?.(BUSY) ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
      now = 0;
    };
    const move = (e: TouchEvent) => {
      if (!from) return;
      const dx = e.touches[0].clientX - from.x, dy = e.touches[0].clientY - from.y;
      // Sideways is a row of cards or stories; up is reading on.
      if (e.touches.length > 1 || top() > 1 || dy < -8 || (now === 0 && Math.abs(dx) > Math.max(10, dy))) { from = null; now = 0; return setPull(0); }
      now = Math.min(MOST, Math.max(0, dy - 8) / 2);
      setPull(now);
    };
    const up = () => { if (from && now >= FAR) refresh(); from = null; now = 0; setPull(0); };
    const stop = () => { from = null; now = 0; setPull(0); };
    const on = { passive: true } as const;
    el.addEventListener("touchstart", down as EventListener, on);
    el.addEventListener("touchmove", move as EventListener, on);
    el.addEventListener("touchend", up, on);
    el.addEventListener("touchcancel", stop, on);
    return () => {
      el.removeEventListener("touchstart", down as EventListener);
      el.removeEventListener("touchmove", move as EventListener);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", stop);
    };
  }, [scroller, top, refresh]);

  useEffect(() => {
    let left = 0;
    const seen = () => {
      if (document.visibilityState === "hidden") { left = Date.now(); return; }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "");
      if (left && Date.now() - left >= AWAY_MS && !typing && !document.querySelector(BUSY)) refresh();
      left = 0;
    };
    const again = (e: Event) => {
      e.preventDefault();
      if (top() > 4) toTop(true); else refresh();
    };
    document.addEventListener("visibilitychange", seen);
    window.addEventListener(AGAIN, again);
    return () => { document.removeEventListener("visibilitychange", seen); window.removeEventListener(AGAIN, again); };
  }, [refresh, top, toTop]);

  const on = asking || loading;
  return (
    <>
    <div className={`ptr ${on ? "on" : ""} ${pull ? "pulling" : ""}`} style={{ "--pull": `${on ? FAR : pull}px`, "--turn": `${(pull / FAR) * 270}deg`, "--show": on ? 1 : Math.min(1, pull / FAR) } as React.CSSProperties} role="status">
      <span className="ptr-dot" aria-hidden><Icon name="refresh" size={20} /></span>
      {on && <span className="sr-only">Refreshing</span>}
    </div>
    <div className="ptr-said" role="status">{said && <span>{said}</span>}</div>
    </>
  );
}
