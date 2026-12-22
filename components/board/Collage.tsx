"use client";
// The collage layouts: photos cut into shapes, piled on top of each other, taped and tilted,
// with cut-out words. Pieces flow through hand-made "spreads", so it always looks designed.
import type { CSSProperties, ReactNode } from "react";
import type { BoardCard, OverlapLevel, ShapeId } from "@/lib/boardTheme";
import { CardFace, type Piece } from "./Looks";
import { TileMedia, photoOf, type Item } from "./media";

type Label = "cut" | "ransom" | "strip";
type Tape = "top" | "tl" | "tr";
/** A place on a spread. The spread is 100 units wide and 125 tall; r is degrees; z is stacking. */
interface Slot { x: number; y: number; w: number; h: number; r: number; z: number; shape: ShapeId; tape?: Tape; label?: Label }
interface Spread { slots: Slot[]; title?: { x: number; y: number; w: number; r: number }; sticker?: { x: number; y: number } }

const SPREADS: Spread[] = [
  {
    slots: [
      { x: 3, y: 3, w: 56, h: 64, r: -2.5, z: 2, shape: "rect", tape: "top" },
      { x: 52, y: 7, w: 45, h: 50, r: 3.5, z: 3, shape: "polaroid" },
      { x: 4, y: 68, w: 50, h: 36, r: 2, z: 3, shape: "torn", label: "ransom" },
      { x: 57, y: 55, w: 39, h: 39, r: 0, z: 4, shape: "circle" },
      { x: 44, y: 89, w: 53, h: 33, r: -3, z: 2, shape: "round", tape: "tr" },
      { x: 7, y: 100, w: 32, h: 22, r: 6, z: 5, shape: "stamp" },
    ],
    title: { x: 18, y: 54, w: 50, r: -3 },
    sticker: { x: 1, y: 1 },
  },
  {
    slots: [
      { x: 2, y: 4, w: 44, h: 58, r: -4, z: 2, shape: "arch" },
      { x: 40, y: 2, w: 57, h: 50, r: 2, z: 3, shape: "round", tape: "tl", label: "strip" },
      { x: 5, y: 58, w: 42, h: 44, r: 3, z: 4, shape: "polaroid" },
      { x: 46, y: 49, w: 51, h: 41, r: -2, z: 3, shape: "torn", label: "cut" },
      { x: 70, y: 86, w: 27, h: 36, r: -5, z: 5, shape: "rect", tape: "top" },
      { x: 30, y: 95, w: 40, h: 26, r: 4, z: 4, shape: "pill" },
    ],
    sticker: { x: 2, y: 104 },
  },
  {
    slots: [
      { x: 3, y: 3, w: 94, h: 44, r: -1, z: 2, shape: "torn", label: "ransom" },
      { x: 4, y: 43, w: 38, h: 38, r: -5, z: 3, shape: "circle" },
      { x: 38, y: 45, w: 31, h: 44, r: 3, z: 4, shape: "polaroid" },
      { x: 66, y: 41, w: 31, h: 37, r: -3, z: 3, shape: "stamp" },
      { x: 3, y: 82, w: 50, h: 40, r: 2, z: 2, shape: "rect", tape: "tr", label: "cut" },
      { x: 50, y: 80, w: 47, h: 42, r: -2, z: 3, shape: "arch" },
    ],
  },
  {
    slots: [
      { x: 30, y: 2, w: 40, h: 40, r: 0, z: 3, shape: "burst" },
      { x: 2, y: 8, w: 38, h: 50, r: -3, z: 2, shape: "round", tape: "top" },
      { x: 62, y: 10, w: 36, h: 48, r: 4, z: 2, shape: "arch", label: "strip" },
      { x: 6, y: 52, w: 60, h: 42, r: 1.5, z: 4, shape: "rect", tape: "tl", label: "ransom" },
      { x: 60, y: 54, w: 37, h: 37, r: -4, z: 5, shape: "blob" },
      { x: 18, y: 90, w: 66, h: 32, r: -1.5, z: 3, shape: "torn", label: "cut" },
    ],
    sticker: { x: 84, y: 92 },
  },
];

/** How each layout re-cuts the shapes drawn in the spreads. */
const RECUT: Record<"layered" | "shapes" | "torn", Partial<Record<ShapeId, ShapeId>>> = {
  layered: {},
  shapes: { rect: "arch", round: "blob", torn: "circle", polaroid: "pill", stamp: "burst" },
  torn: { rect: "torn", round: "torn", circle: "torn", arch: "torn", pill: "torn", blob: "torn", burst: "stamp" },
};
const SQUARE: ShapeId[] = ["circle", "burst", "blob"];
const BACKS = ["var(--b-accent)", "#f1b5a0", "#9ec5e8", "var(--b-ink)", "#f4d35e"];

const HAND = '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Marker Felt", "Comic Sans MS", cursive';

function hash(s: string) {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
}

/** A ripped edge, the same every visit for the same piece. */
function tornPath(id: string) {
  let h = hash(id) || 1;
  const rnd = () => ((h = (h * 1103515245 + 12345) >>> 0) % 1000) / 1000;
  const pts: string[] = [];
  const n = 14;
  for (let k = 0; k <= n; k++) pts.push(`${((k / n) * 100).toFixed(1)}% ${(rnd() * 4).toFixed(1)}%`);
  for (let k = 1; k <= n; k++) pts.push(`${(100 - rnd() * 3.5).toFixed(1)}% ${((k / n) * 100).toFixed(1)}%`);
  for (let k = n - 1; k >= 0; k--) pts.push(`${((k / n) * 100).toFixed(1)}% ${(100 - rnd() * 4).toFixed(1)}%`);
  for (let k = n - 1; k >= 1; k--) pts.push(`${(rnd() * 3.5).toFixed(1)}% ${((k / n) * 100).toFixed(1)}%`);
  return `polygon(${pts.join(",")})`;
}

const BURST = (() => {
  const pts: string[] = [];
  const n = 28;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const rr = k % 2 ? 43 : 50;
    pts.push(`${(50 + Math.cos(a) * rr).toFixed(1)}% ${(50 + Math.sin(a) * rr).toFixed(1)}%`);
  }
  return `polygon(${pts.join(",")})`;
})();

/** The words of a title as cut-out letters from different magazines. */
function Ransom({ text }: { text: string }) {
  const words = text.split(/\s+/).filter(Boolean).slice(0, 6);
  return (
    <span className="cl-ransom">
      {words.map((w, k) => <span key={k} className={`rw rw-${k % 4}`}>{w}</span>)}
    </span>
  );
}

function Shape({ shape, id, children, back }: { shape: ShapeId; id: string; children: ReactNode; back?: string }) {
  const clip: CSSProperties = shape === "torn" ? { clipPath: tornPath(id) } : shape === "burst" ? { clipPath: BURST } : {};
  return (
    <>
      {back && <span className={`cl-back sh-${shape}`} style={{ ...clip, background: back }} />}
      <span className={`cl-shape sh-${shape}`} style={clip}>{children}</span>
    </>
  );
}

interface Props {
  layout: "layered" | "shapes" | "torn";
  pieces: Piece[];
  photos: Record<string, string>;
  shapes: Record<string, ShapeId>;
  overlap: OverlapLevel;
  onOpen: (i: Item) => void;
  onCard: (c: BoardCard) => void;
  badge: (i: Item) => ReactNode;
  title: string;
  tagline: string;
  year: string;
}

export function CollageLayout({ layout, pieces, photos, shapes, overlap, onOpen, onCard, badge, title, tagline, year }: Props) {
  const per = SPREADS[0].slots.length;
  const spreads: Piece[][] = [];
  for (let k = 0; k < pieces.length; k += per) spreads.push(pieces.slice(k, k + per));
  const spin = overlap === 0 ? 0.35 : overlap === 2 ? 1.7 : 1;
  const grow = overlap === 0 ? -0.09 : overlap === 2 ? 0.08 : 0;
  return (
    <div className={`cl-board cl-${layout} ov-${overlap}`}>
      {spreads.map((group, si) => {
        const sp = SPREADS[si % SPREADS.length];
        const used = sp.slots.slice(0, group.length);
        const bottom = Math.max(...used.map((s) => s.y + s.h), si === 0 && sp.title ? sp.title.y + 30 : 0) + 4;
        return (
          <div key={si} className="cl-spread" style={{ aspectRatio: `100 / ${bottom}` }}>
            {group.map((p, k) => {
              const s = used[k];
              const item = p.kind === "item" ? p.item : null;
              const card = p.kind === "card" ? p.card : null;
              const noPhoto = item && !photoOf(item, photos) && item.cover?.kind !== "video";
              let shape: ShapeId = (item && shapes[item.id]) || (RECUT[layout][s.shape] ?? s.shape);
              if (card && card.kind !== "photo") shape = "rect";
              if (noPhoto && shape !== "circle" && shape !== "burst" && shape !== "blob") shape = layout === "torn" ? "torn" : "round";
              // Grow or shrink around the centre for more or less overlap.
              let { x, y, w, h } = s;
              const dw = w * grow, dh = h * grow;
              x -= dw / 2; y -= dh / 2; w += dw; h += dh;
              if (SQUARE.includes(shape)) {
                const side = Math.min(w, h);
                x += (w - side) / 2; y += (h - side) / 2; w = h = side;
              }
              const style = {
                left: `${x}%`, top: `${(y / bottom) * 100}%`, width: `${w}%`, height: `${(h / bottom) * 100}%`,
                zIndex: s.z, "--r": `${(s.r * spin).toFixed(2)}deg`,
              } as CSSProperties;
              const back = layout === "shapes" && !card ? BACKS[(si * 2 + k) % BACKS.length] : undefined;
              let label = layout === "shapes" ? (s.label ? "strip" : undefined) : layout === "torn" && s.label ? "ransom" : s.label;
              // Cut-out letters only for short titles; long ones get a plain cut label.
              if (label === "ransom" && (item?.title.length ?? 0) > 30) label = "cut";
              if (card) {
                return (
                  <button key={p.id} className={`cl-slot cl-card ${card.kind === "photo" ? "" : "cl-words"}`} style={style} onClick={() => onCard(card)} aria-label={card.text || "Your photo"}>
                    {card.kind === "photo" ? <Shape shape={shape} id={p.id}><CardFace card={card} /></Shape> : <CardFace card={card} />}
                    {s.tape && <span className={`cl-tape t-${s.tape}`} />}
                  </button>
                );
              }
              const i = item!;
              return (
                <button key={p.id} className={`cl-slot s-${shape} ${noPhoto ? "cl-nophoto" : ""}`} style={style} onClick={() => onOpen(i)} aria-label={i.title}>
                  <Shape shape={shape} id={p.id} back={back}>
                    {noPhoto ? <span className="cl-wordtile"><b>{i.title}</b></span> : <TileMedia i={i} photos={photos} large={w * h > 2000} />}
                    {shape === "polaroid" && <span className="cl-polcap" style={{ fontFamily: HAND }}>{i.title}</span>}
                  </Shape>
                  {badge(i)}
                  {!noPhoto && shape !== "polaroid" && label === "cut" && <span className={`cl-cut ${k % 2 ? "dark" : "light"}`}>{i.title}</span>}
                  {!noPhoto && shape !== "polaroid" && label === "strip" && <span className="cl-strip">{i.title}</span>}
                  {!noPhoto && shape !== "polaroid" && label === "ransom" && <Ransom text={i.title} />}
                  {s.tape && layout !== "shapes" && <span className={`cl-tape t-${s.tape}`} />}
                </button>
              );
            })}
            {si === 0 && sp.title && (
              <div className="cl-title" style={{ left: `${sp.title.x}%`, top: `${(sp.title.y / bottom) * 100}%`, width: `${sp.title.w}%`, "--r": `${sp.title.r * spin}deg` } as CSSProperties}>
                <small>{tagline || "This year"}</small>
                <b>{title}</b>
                {layout !== "shapes" && <span className="cl-tape t-top" />}
              </div>
            )}
            {sp.sticker && group.length >= 4 && (
              <span className="cl-sticker" style={{ left: `${sp.sticker.x}%`, top: `${(sp.sticker.y / bottom) * 100}%`, clipPath: BURST }} aria-hidden>
                {si === 0 ? year : si % 2 ? "Go" : "Yes"}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
