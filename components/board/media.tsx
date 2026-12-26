"use client";
import { useEffect, useRef, useState } from "react";
import type { Activity, BoardItem } from "@/lib/types";
import { CATEGORY_LABELS, type Category } from "@/lib/types";
import { daysUntil } from "@/lib/dates";
import type { Piece as PlanPiece } from "@/lib/boardPieces";
import type { JournalPeek } from "@/lib/journalKinds";
import type { WorkoutLog } from "@/lib/workoutKinds";
import type { TileSize } from "@/lib/boardTheme";
import { photoSrc, type AlbumPhoto, type SharedPhoto } from "@/lib/albums";
import PlanFace from "./PlanFace";
import { PairFace } from "./Album";
import { fmtDate } from "@/lib/dates";
import { shortName } from "@/lib/shortName";

export type Item = BoardItem & { activity: Activity | null; cover?: { kind: "image" | "video"; url: string; href: string; /** A picture from the video. */ still?: string } | null;
  /** The name you gave it on this board, in place of its title. */
  label?: string;
  /** On a board you share with friends: the friend who added it (their save, not yours). */
  addedBy?: string;
  /** Not a save: a section of the board, shown as a photo that opens its own board. */
  section?: { key: string; href?: string; count: number; plan: boolean; photos?: number };
  /** Not a save either: a plan piece (flow chart, booking, list...) sitting on the board. */
  piece?: { of: PlanPiece; photo: string | null; /** A journal: which pages are written. */ peek?: JournalPeek; /** A workout plan: which workouts you did lately. */ trained?: WorkoutLog[] | null; /** The board's paper colour. */ follow?: string };
  /** One of your own photos, in an album section. Visitors get theirs without the day it was taken. */
  own?: AlbumPhoto | SharedPhoto;
  /** Your first and latest photo, side by side. */
  pair?: [AlbumPhoto, AlbumPhoto];
  /** There's a note on it (components/board/PhotoNote.tsx). */
  noted?: boolean };

/** Things on the board that are there to be read, so they're never cropped, covered or captioned. */
export const sheetSize = (i: Item): "big" | "small" | null => (i.pair || i.piece?.of.kind === "flow" ? "big" : i.piece ? "small" : null);
/** How big one of your own photos is on a tile layout: roughly its own shape. */
export const ownSize = (p: { w: number; h: number }, n: number, layout: string): TileSize => (layout === "grid" ? "s" : n % 5 === 0 ? "l" : p.h > p.w * 1.15 ? "t" : p.w > p.h * 1.15 ? "w" : "s");
export const spokenTitle = (i: Item) => i.title || (i.own ? ("mine" in i.own ? "Your photo" : "Photo") : "");

/** The same for a screen reader, which can't see the mark for a note. */
export const heardTitle = (i: Item) => `${spokenTitle(i)}${i.noted ? ", has a note" : ""}`;

/** The words on its tile: the name you chose, or its title made short enough to show whole. */
export const labelOf = (i: Item, max?: number) => i.label || (i.section ? i.title : shortName(i.title, max));

export const themeLabel = (t: string) => CATEGORY_LABELS[t as Category] ?? (t ? t.replace(/^./, (c) => c.toUpperCase()) : "My ideas");
export const openHref = (i: Item) => (i.cover ? i.cover.href : i.activityId ? `/activity/${i.activityId}` : null);

const sectionLine = (i: Item) => [i.section!.photos ? `${i.section!.photos} ${i.section!.photos === 1 ? "photo" : "photos"}` : "", i.section!.count ? `${i.section!.count} saved` : i.section!.plan || i.section!.photos ? "" : "Start this board", i.section!.plan ? "Plan" : ""].filter(Boolean).join(" · ");

/** The best photo for a tile: the one you picked, then the saved post, then the idea's own photo. */
export function photoOf(i: Item, photos: Record<string, string>, large = false): string | null {
  if (i.own) return photoSrc(i.own.id, large ? "full" : "small");
  if (photos[i.id]) return photos[i.id];
  if (i.cover?.kind === "image") return i.cover.url;
  if (i.cover?.still) return i.cover.still;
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
  if (i.pair) return <PairFace a={i.pair[0]} b={i.pair[1]} />;
  if (i.piece) return <PlanFace piece={i.piece.of} photo={i.piece.photo} peek={i.piece.peek} trained={i.piece.trained} follow={i.piece.follow} />;
  if (!picked && i.cover?.kind === "video") {
    return <video ref={ref} className="tm" src={i.cover.still ? i.cover.url : `${i.cover.url}#t=0.1`} poster={i.cover.still} muted loop playsInline preload="metadata" autoPlay={controls} controls={controls} />;
  }
  const src = photoOf(i, photos, large);
  if (src && !failed) {
    const img = <img className="tm" src={src} alt="" loading={large ? "eager" : "lazy"} referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
    // A section always wears its name, whatever the layout.
    return i.section ? <>{img}<span className="sec-name" data-sec={i.section.key || i.id}><b>{i.title}</b><small>{sectionLine(i)}</small></span></> : img;
  }
  return (
    <div className="tm tm-note" data-sec={i.section ? i.section.key || i.id : undefined}>
      <span className="tm-note-kicker">{i.section ? sectionLine(i) : themeLabel(i.theme)}</span>
      <span className="tm-note-title">{labelOf(i, 48)}</span>
    </div>
  );
}

export { fmtDate };

export { daysUntil };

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
