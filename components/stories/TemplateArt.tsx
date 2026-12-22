"use client";
// A story template on screen: its shapes, its photos and the spaces still to fill. Sized in cqw like
// everything else on a story, so the same component draws the full stage and the little previews.
import { useMemo } from "react";
import { filterCss } from "@/lib/postMedia";
import type { Filled } from "@/lib/storyPhoto";
import { cropRect, decorSvg, edge, svgUrl, wordsFor, type Template } from "@/lib/storyTemplates";
import Icon from "../Icon";
import { place, StickerFace } from "./StickerLayer";

const u = (n: number) => `${(n / 10.8).toFixed(3)}cqw`;

export default function TemplateArt({ t, back, pct, photos, filter = "none", picked, swapping, onKey }: {
  t: Template; back: [string, string]; pct: number; photos: (Filled | null)[]; filter?: string;
  /** Only while making: which space is picked. Leave out for a preview. */
  picked?: number | null; swapping?: boolean; onKey?: (slot: number) => void;
}) {
  const decor = useMemo(() => decorSvg(t, back, pct), [t, back, pct]);
  const live = picked !== undefined;
  return (
    <>
      {decor && <img className="st-decor" src={svgUrl(decor)} alt="" draggable={false} />}
      {t.slots.map((s, i) => {
        const p = photos[i], e = edge(s), r = p && cropRect(s, p.w, p.h, p.crop);
        return (
          <div key={i} className={`st-slot ${p ? "" : "empty"} ${picked === i ? "sel" : ""} ${swapping ? "swap" : ""}`} data-slot={live ? i : undefined}
            {...(live ? { role: "button", tabIndex: 0, "aria-label": p ? `Photo ${i + 1} of ${t.slots.length}` : `Add photo ${i + 1} of ${t.slots.length}`, onKeyDown: (k: React.KeyboardEvent) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); onKey?.(i); } } } : {})}
            style={{ left: u(s.x), top: u(s.y), width: u(s.w), height: u(s.h), transform: s.rot ? `rotate(${s.rot}deg)` : undefined }}>
            {e.side > 0 && <i className="st-card-back" style={{ left: u(-e.side), right: u(-e.side), top: u(-e.side), bottom: u(-e.bottom), borderRadius: u(e.round) }} />}
            <span className="st-pic" style={{ borderRadius: e.side ? 0 : u(e.round) }}>
              {p && r ? <img src={p.url} alt="" draggable={false} style={{ left: u(r.x), top: u(r.y), width: u(r.w), height: u(r.h), filter: filterCss(filter) }} /> : <Icon name={live ? "plus" : "image"} />}
            </span>
            {s.frame === "tape" && <i className="st-tape" style={{ top: u(-e.side - 28) }} />}
          </div>
        );
      })}
    </>
  );
}

/** A small picture of a template, with your photos in it if you've picked some. */
export function TemplatePreview({ t, photos, bare }: { t: Template; photos: (Filled | null)[]; /** Leave the words out. */ bare?: boolean }) {
  const pct = t.pct ?? 0;
  const words = useMemo(() => wordsFor(t, t.back, pct).stickers, [t, pct]);
  return (
    <span className="st-mini" aria-hidden style={{ background: `linear-gradient(${t.back[0]}, ${t.back[1]})` }}>
      <TemplateArt t={t} back={t.back} pct={pct} photos={photos} />
      {!bare && words.map((s) => <span key={s.id} className="st-item" style={place(s)}><StickerFace s={s} /></span>)}
    </span>
  );
}
