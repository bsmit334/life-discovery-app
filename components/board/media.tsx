"use client";
import { useEffect, useRef, useState } from "react";
import type { Activity, BoardItem } from "@/lib/types";
import { CATEGORY_LABELS, type Category } from "@/lib/types";

export type Item = BoardItem & { activity: Activity | null; cover?: { kind: "image" | "video"; url: string; href: string } | null;
  /** On a board you share with friends: the friend who added it (their save, not yours). */
  addedBy?: string };

export const themeLabel = (t: string) => CATEGORY_LABELS[t as Category] ?? (t ? t.replace(/^./, (c) => c.toUpperCase()) : "My ideas");
export const openHref = (i: Item) => (i.cover ? i.cover.href : i.activityId ? `/activity/${i.activityId}` : null);

/** The best photo for a tile: the one you picked, then the saved post, then the idea's own photo. */
export function photoOf(i: Item, photos: Record<string, string>, large = false): string | null {
  if (photos[i.id]) return photos[i.id];
  if (i.cover?.kind === "image") return i.cover.url;
  const m = i.activity?.media;
  if (!m) return null;
  if (m.site?.image) return m.site.image;
  return (large ? m.large || m.url : m.url || m.large) ?? null;
}

/** Photo, muted autoplay video (only while on screen), or a type-only card for your own ideas. */
export function TileMedia({ i, photos, large, controls }: { i: Item; photos: Record<string, string>; large?: boolean; controls?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const picked = photos[i.id];
  useEffect(() => {
    const v = ref.current;
    if (!v || controls) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.4 });
    io.observe(v);
    return () => io.disconnect();
  }, [controls]);
  if (!picked && i.cover?.kind === "video") {
    return <video ref={ref} className="tm" src={i.cover.url} muted loop playsInline preload="metadata" autoPlay={controls} controls={controls} />;
  }
  const src = photoOf(i, photos, large);
  if (src && !failed) return <img className="tm" src={src} alt="" loading={large ? "eager" : "lazy"} referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
  return (
    <div className="tm tm-note">
      <span className="tm-note-kicker">{themeLabel(i.theme)}</span>
      <span className="tm-note-title">{i.title}</span>
    </div>
  );
}

export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" }) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date(iso);
  return d.toLocaleDateString(undefined, opts);
}

export function daysUntil(date: string) {
  const t = new Date(`${date}T12:00:00`).getTime();
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Math.round((t - today.getTime()) / 86400000);
}

export function countdown(date: string) {
  const n = daysUntil(date);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n > 1 && n < 60) return `In ${n} days`;
  return fmtDate(date, { month: "short", day: "numeric" });
}

/** A small rotation per tile for the pinned layout, stable across visits. */
export function tilt(id: string) {
  const h = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return ((h % 7) - 3) * 0.8;
}
