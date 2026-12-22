"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Img from "./Img";
import type { Media } from "@/lib/types";

export type Slide = { id: string; title: string; label: string; meta: string; media: Media };

/** Home banner that rotates through suggestions on its own; swipe or tap the dots to jump. */
export default function HeroCarousel({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const n = slides.length;
  // These photos are the biggest on Home: fetch the one showing and the next, not all six at once.
  const [reached, setReached] = useState(1);
  useEffect(() => setReached((r) => Math.max(r, i + 1)), [i]);

  useEffect(() => {
    // No self-moving banner for people who ask their device for less motion.
    if (paused || n < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((x) => (x + 1) % n), 5000);
    return () => clearTimeout(t);
  }, [i, paused, n]);

  if (!n) return null;
  return (
    <div
      className="hero-carousel"
      role="group"
      aria-label="Picks for you"
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const start = touchX.current;
        touchX.current = null;
        if (start === null) return;
        const dx = e.changedTouches[0].clientX - start;
        if (Math.abs(dx) > 40) setI((x) => (x + (dx < 0 ? 1 : n - 1)) % n);
      }}
    >
      {slides.map((s, k) => (
        <Link prefetch={false} key={s.id} href={`/activity/${s.id}`} className={`hero-slide ${k === i ? "on" : ""}`} aria-hidden={k !== i} tabIndex={k === i ? 0 : -1}>
          {(k <= reached || k === i) && <Img media={s.media} large alt={s.title} />}
          <div className="shade">
            <span className="small" style={{ fontWeight: 600, opacity: 0.9 }}>{s.label}</span>
            <h2 className="hero-title">{s.title}</h2>
            <span style={{ opacity: 0.9 }}>{s.meta}</span>
          </div>
        </Link>
      ))}
      {n > 1 && (
        <div className="hero-dots">
          {slides.map((s, k) => (
            <button key={s.id} className={k === i ? "on" : ""} aria-label={`Show ${s.title}`} onClick={() => setI(k)}>
              {k === i && !paused && <span key={i} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
