"use client";
// The vision-board looks: a packed vision collage, a taped scrapbook and a magazine cover.
// Board items and your own cards (words and photos) are laid out together.
import { shortName } from "@/lib/shortName";
import type { CSSProperties, ReactNode } from "react";
import { isDark, type BoardCard } from "@/lib/boardTheme";
import { TileMedia, labelOf, photoOf, sheetSize, spokenTitle, tilt, type Item } from "./media";

export type Piece = { kind: "item"; id: string; item: Item } | { kind: "card"; id: string; card: BoardCard };

/** Shapes drawn with a clip path (the rest are border radius in CSS). */
export const SHAPE_CLIP: Partial<Record<string, CSSProperties>> = {
  burst: { clipPath: (() => { const p: string[] = []; for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, r = k % 2 ? 43 : 50; p.push(`${(50 + Math.cos(a) * r).toFixed(1)}% ${(50 + Math.sin(a) * r).toFixed(1)}%`); } return `polygon(${p.join(",")})`; })() },
  star: { clipPath: "polygon(50% 0%, 61.8% 35.4%, 100% 38.2%, 69.1% 61.8%, 79.4% 100%, 50% 76.4%, 20.6% 100%, 30.9% 61.8%, 0% 38.2%, 38.2% 35.4%)" },
  heart: { clipPath: "polygon(50% 100%, 8% 58%, 1% 40%, 3% 22%, 13% 9%, 27% 4%, 40% 8%, 50% 19%, 60% 8%, 73% 4%, 87% 9%, 97% 22%, 99% 40%, 92% 58%)" },
  torn: { clipPath: "polygon(0 4%, 12% 0, 26% 3%, 41% 0, 57% 4%, 72% 1%, 88% 4%, 100% 1%, 97% 30%, 100% 58%, 98% 100%, 80% 96%, 63% 100%, 45% 97%, 28% 100%, 10% 96%, 0 99%, 3% 62%, 0 33%)" },
};

const HAND = '"Segoe Print", "Bradley Hand", "Chalkboard SE", "Marker Felt", "Comic Sans MS", cursive';
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

/** Your own words or photo, drawn as a cut-out. */
export function CardFace({ card, compact }: { card: BoardCard; compact?: boolean }) {
  const ink = isDark(card.color) ? "#ffffff" : "#1f1b17";
  const base: CSSProperties = { background: card.color, color: ink };
  if (card.kind === "photo") {
    return (
      <span className="cf cf-photo">
        {card.photo && <img src={card.photo} alt={card.text || "Your photo"} loading="lazy" referrerPolicy="no-referrer" />}
        {card.text && <span className="cf-photo-cap" style={{ fontFamily: HAND }}>{card.text}</span>}
      </span>
    );
  }
  if (card.kind === "shape") {
    return (
      <span className={`cf cf-shape ${compact ? "compact" : ""}`}>
        <span className={`cf-shape-fill sh-${card.shape ?? "circle"}`} style={{ ...base, ...SHAPE_CLIP[card.shape ?? "circle"] }}>
          {card.text && <span className="cf-shape-text">{card.text}</span>}
        </span>
      </span>
    );
  }
  const text = card.kind === "statement" || card.kind === "big" || card.kind === "label" ? card.text.toUpperCase() : card.text;
  const font: CSSProperties =
    card.kind === "quote" ? { fontFamily: SERIF, fontStyle: "italic" }
    : card.kind === "big" ? { fontFamily: SERIF, fontWeight: 800 }
    : card.kind === "hand" ? { fontFamily: HAND }
    : {};
  return (
    <span className={`cf cf-${card.kind} ${compact ? "compact" : ""}`} style={{ ...base, ...font }}>
      <span className="cf-text">{card.kind === "quote" ? `“${text}”` : text}</span>
    </span>
  );
}

const VISION_SPANS: [number, number][] = [[2, 4], [2, 3], [2, 2], [2, 3], [2, 4], [2, 2], [3, 3], [2, 3], [1, 3], [2, 2], [2, 4], [3, 2], [2, 3], [1, 2]];
const cardSpan = (c: BoardCard): [number, number] =>
  c.kind === "photo" ? [2, 3] : c.kind === "label" ? [2, 1] : c.text.length > 60 ? [3, 3] : c.text.length > 24 ? [2, 3] : [2, 2];

interface Common {
  pieces: Piece[];
  photos: Record<string, string>;
  onOpen: (i: Item) => void;
  onCard: (c: BoardCard) => void;
  /** A badge for an item: a "Tried" stamp or a countdown. */
  badge: (i: Item) => ReactNode;
}

/** A packed collage: photos edge to edge, muted, with your words cut in and a title card in the middle. */
export function VisionLayout({ pieces, photos, onOpen, onCard, badge, title, year }: Common & { title: string; year: string }) {
  const mid = Math.min(4, pieces.length);
  let n = 0;
  const cells: ReactNode[] = [];
  pieces.forEach((p, idx) => {
    if (idx === mid) {
      cells.push(
        <div key="__title" data-pid="__title" className="vb-cell vb-title" style={{ gridColumn: "span 4", gridRow: "span 2" }}>
          <b>{year}</b>
          <span>{title}</span>
        </div>,
      );
    }
    if (p.kind === "card") {
      const [c, r] = cardSpan(p.card);
      cells.push(
        <button key={p.id} data-pid={p.id} className="vb-cell vb-card" style={{ gridColumn: `span ${c}`, gridRow: `span ${r}` }} onClick={() => onCard(p.card)} aria-label={p.card.text || "Your photo"}>
          <CardFace card={p.card} />
        </button>,
      );
      return;
    }
    const i = p.item;
    const [c, r] = i.section ? ([3, 4] as const) : VISION_SPANS[n++ % VISION_SPANS.length];
    if (sheetSize(i)) {
      const [pc, pr] = i.pair ? [4, 4] : sheetSize(i) === "big" ? [4, 5] : [2, 2];
      cells.push(
        <button key={p.id} data-pid={p.id} className="vb-cell vb-plan" data-piece={i.id} style={{ gridColumn: `span ${pc}`, gridRow: `span ${pr}` }} onClick={() => onOpen(i)} aria-label={`Open ${i.title}`}>
          <TileMedia i={i} photos={photos} />
        </button>,
      );
      return;
    }
    // Your own ideas with no photo become a word card, so the collage stays photos and words.
    if (!photoOf(i, photos) && i.cover?.kind !== "video") {
      cells.push(
        <button key={p.id} data-pid={p.id} className={`vb-cell vb-text ${n % 2 ? "" : "alt"}`} style={{ gridColumn: `span ${Math.max(2, c)}`, gridRow: "span 2" }} onClick={() => onOpen(i)} aria-label={i.title}>
          {badge(i)}
          <b>{labelOf(i, 48)}</b>
        </button>,
      );
      return;
    }
    cells.push(
      <button key={p.id} data-pid={p.id} className="vb-cell vb-photo" style={{ gridColumn: `span ${c}`, gridRow: `span ${r}` }} onClick={() => onOpen(i)} aria-label={spokenTitle(i)}>
        <TileMedia i={i} photos={photos} large={c * r >= 8} />
        {badge(i)}
        {!i.section && i.title && <span className={`vb-cut ${n % 2 ? "light" : "dark"} ${n % 3 === 0 ? "serif" : ""} ${c >= 3 ? "wide" : ""}`}>{labelOf(i, c >= 3 ? 28 : 20)}</span>}
      </button>,
    );
  });
  if (pieces.length <= mid) {
    cells.push(
      <div key="__title" data-pid="__title" className="vb-cell vb-title" style={{ gridColumn: "span 4", gridRow: "span 2" }}>
        <b>{year}</b>
        <span>{title}</span>
      </div>,
    );
  }
  return <div className="vb-grid">{cells}</div>;
}

/** Taped polaroids with handwritten captions, and your notes pinned between them. */
export function ScrapbookLayout({ pieces, photos, onOpen, onCard, badge }: Common) {
  return (
    <div className="sb-wall">
      {pieces.map((p) => {
        const rot = { "--tilt": `${tilt(p.id) * 1.4}deg` } as CSSProperties;
        if (p.kind === "card") {
          return (
            <button key={p.id} data-pid={p.id} className={`sb-note ${p.card.kind === "photo" ? "sb-own-photo" : ""}`} style={rot} onClick={() => onCard(p.card)} aria-label={p.card.text || "Your photo"}>
              <span className="sb-pin" />
              <CardFace card={p.card} />
            </button>
          );
        }
        const i = p.item;
        if (sheetSize(i)) {
          return (
            <button key={p.id} data-pid={p.id} className={`sb-pol sb-plan ${sheetSize(i) === "big" ? "big" : ""} ${i.pair ? "wide" : ""}`} data-piece={i.id} style={{ "--tilt": `${tilt(p.id) * 0.5}deg` } as CSSProperties} onClick={() => onOpen(i)} aria-label={`Open ${i.title}`}>
              <span className="sb-tape" />
              <span className="sb-photo"><TileMedia i={i} photos={photos} /></span>
            </button>
          );
        }
        return (
          <button key={p.id} data-pid={p.id} className="sb-pol" style={rot} onClick={() => onOpen(i)} aria-label={spokenTitle(i)}>
            <span className="sb-tape" />
            <span className="sb-photo"><TileMedia i={i} photos={photos} />{badge(i)}</span>
            <span className="sb-cap" style={{ fontFamily: HAND }}>{i.section ? "" : labelOf(i)}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface CoverSection { key: string; label: string; count: number; item?: Item }

/** Your board as a magazine: a cover story, then "inside this issue" (your sections), then the spreads. */
export function CoverLayout({ pieces, photos, onOpen, onCard, badge, title, tagline, year, coverUrl, planned, sections, onSection, sectionLabel }: Common & {
  title: string; tagline: string; year: string; coverUrl: string | null; planned: number; sections: CoverSection[]; onSection: (key: string) => void; sectionLabel: (key: string) => string;
}) {
  const items = pieces.filter((p): p is Extract<Piece, { kind: "item" }> => p.kind === "item" && !sheetSize(p.item)).map((p) => p.item);
  const lead = coverUrl ?? (items[0] ? photoOf(items[0], photos, true) : null);
  const lines = items.filter((i) => i.title).slice(0, 2);
  return (
    <div className="mc">
      <div className="mc-cover">
        {lead ? <img src={lead} alt="" referrerPolicy="no-referrer" /> : <span className="mc-blank" />}
        <span className="mc-shade" />
        <div className="mc-top"><span>Issue {year}</span><span>{shortName(tagline)}</span></div>
        <h2 className="mc-title">{title}</h2>
        {lines[0] && (
          <button className="mc-line mc-line-a" onClick={() => onOpen(lines[0])}>
            {!lines[0].own && <small>{sectionLabel(lines[0].theme)}</small>}<b>{labelOf(lines[0])}</b>
          </button>
        )}
        {lines[1] && (
          <button className="mc-line mc-line-b" onClick={() => onOpen(lines[1])}>
            {!lines[1].own && <small>{sectionLabel(lines[1].theme)}</small>}<b>{labelOf(lines[1])}</b>
          </button>
        )}
        <span className="mc-badge"><b>{planned}</b>{planned === 1 ? "first planned" : "firsts planned"}</span>
      </div>
      {sections.length > 0 && (
        <>
          <div className="mc-kicker">Inside this issue</div>
          <div className="mc-inside">
            {sections.slice(0, 4).map((s) => (
              <button key={s.key} onClick={() => onSection(s.key)}>
                <span className="mc-inside-photo">{s.item ? <TileMedia i={s.item} photos={photos} /> : null}</span>
                <b>{s.label}</b><span>{s.count} saved</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="mc-spreads">
        {pieces.map((p) =>
          p.kind === "card" ? (
            <button key={p.id} data-pid={p.id} className="mc-pull" onClick={() => onCard(p.card)} aria-label={p.card.text || "Your photo"}><CardFace card={p.card} /></button>
          ) : sheetSize(p.item) ? (
            <button key={p.id} data-pid={p.id} className={`mc-story mc-plan ${sheetSize(p.item) === "big" ? "big" : ""}`} data-piece={p.id} onClick={() => onOpen(p.item)} aria-label={`Open ${p.item.title}`}>
              <span className="mc-story-photo"><TileMedia i={p.item} photos={photos} /></span>
            </button>
          ) : (
            <button key={p.id} data-pid={p.id} className="mc-story" onClick={() => onOpen(p.item)} aria-label={p.item.title ? undefined : "Your photo"}>
              <span className="mc-story-photo"><TileMedia i={p.item} photos={photos} />{badge(p.item)}</span>
              {!p.item.own && <small>{sectionLabel(p.item.theme)}</small>}
              <b>{labelOf(p.item, 48)}</b>
            </button>
          ),
        )}
      </div>
    </div>
  );
}
