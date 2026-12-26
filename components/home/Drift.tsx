"use client";
import { useEffect, useRef } from "react";

/** Pixels a second: slow enough to read and tap. */
const SPEED = 24;
/** Still for a moment to begin with, and at each end before turning back. */
const REST_MS = 1500;

/**
 * Put inside a sideways row: it slides along by itself and back again, so people see what's further on.
 * The first touch, scroll or key stops it for good; a mouse resting on it only pauses it. It never moves for people
 * who asked their device for less motion, or while the row is off the screen.
 */
export default function Drift() {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const row = mark.current?.parentElement;
    if (!row || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0, last = 0, way = 1, rest = REST_MS, at = row.scrollLeft, over = false, seen = true;
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const ms = Math.min(50, last ? now - last : 0); // back from another app: carry on, don't jump
      last = now;
      if (over || !seen) return;
      if (rest > 0) { rest -= ms; return; }
      const end = row.scrollWidth - row.clientWidth;
      if (end < 8) return; // everything fits
      // Counted here, because some browsers keep only whole pixels.
      at = Math.max(0, Math.min(end, at + (way * SPEED * ms) / 1000));
      row.scrollLeft = at;
      if (at === 0 || at === end) { way = at ? -1 : 1; rest = REST_MS; }
    };
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse") over = true; };
    const leave = () => { over = false; at = row.scrollLeft; };
    const io = new IntersectionObserver((es) => { seen = es.at(-1)!.isIntersecting; });
    const stops = ["pointerdown", "touchstart", "wheel", "focusin", "keydown"] as const;
    const stop = () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      stops.forEach((s) => row.removeEventListener(s, stop));
      row.removeEventListener("pointerenter", enter);
      row.removeEventListener("pointerleave", leave);
    };
    stops.forEach((s) => row.addEventListener(s, stop, { passive: true }));
    row.addEventListener("pointerenter", enter);
    row.addEventListener("pointerleave", leave);
    io.observe(row);
    frame = requestAnimationFrame(step);
    return stop;
  }, []);
  return <span ref={mark} hidden />;
}
