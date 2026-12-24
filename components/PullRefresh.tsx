"use client";
import "./pull-refresh.css";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { call } from "@/lib/client";
import Icon from "./Icon";
import { refreshFeed } from "@/lib/refreshFeed";
import { sendNow, takeEvents } from "./track";

/** How far to pull before letting go refreshes, in pixels the marker moves (half of what the finger does). */
const FAR = 56, MOST = 84;
/** Away this long and the page is out of date: it refreshes by itself the moment they come back, never while they look. */
const AWAY_MS = 3 * 3600_000;
/** Tapping the lit tab again: components/NavBar.tsx sends this, and stops there if it's answered. */
export const AGAIN = "lively:again";
/** The refreshed feed is a new page, so it picks up from here that it should say so. */
let landed = 0;
const NOTE_MS = 2600;
/** Resting at the top this long before a pull counts, so a fast flick back up that bounces doesn't refresh. */
const REST_MS = 250;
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
    const events = takeEvents(), key = opens.current;
    const land = () => { landed = Date.now(); starting.current?.(); toTop(false); };
    try {
      // The usual way: one trip that brings the new page back with it. It answers for the address they're on.
      let done = false;
      if (!href || href === location.pathname + location.search) {
        land();
        // It fails when a new version went live while this page was open: the longer way below still works.
        done = await refreshFeed(key, events).then(() => true, () => false);
      }
      if (!done) {
        landed = 0;
        await sendNow(events);
        await call("/api/refresh", { top: key });
        land();
        start(() => { if (href) router.replace(href, { scroll: false }); router.refresh(); });
      }
    } catch { landed = 0; setSaid("Couldn't refresh. Try again"); } // the feed they have is still there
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
    // A video player keeps its touches to itself, and Home often opens with one, so a pull that starts there is never
    // heard above. On an iPhone the page still stretches past its top (see pull-refresh.css), and that is.
    let rested = Date.now(), held = false; // when it last came to rest at the top (0: it hasn't), and whether this stretch counts
    const stretch = () => {
      const y = top();
      if (y >= 0) {
        if (held) setPull(0);
        held = false;
        rested = y === 0 ? Date.now() : 0;
        return;
      }
      // A touch we do hear is counted above, so the page springing back after it isn't a second pull.
      if (from) rested = 0;
      if (from || busy.current || document.querySelector(BUSY)) return;
      if (!held) {
        held = rested > 0 && Date.now() - rested >= REST_MS;
        rested = 0;
        if (!held) return;
      }
      if (-y < FAR) return setPull(-y);
      held = false;
      setPull(0);
      refresh();
    };
    if (!scroller) window.addEventListener("scroll", stretch, on);
    el.addEventListener("touchstart", down as EventListener, on);
    el.addEventListener("touchmove", move as EventListener, on);
    el.addEventListener("touchend", up, on);
    el.addEventListener("touchcancel", stop, on);
    return () => {
      window.removeEventListener("scroll", stretch);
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
