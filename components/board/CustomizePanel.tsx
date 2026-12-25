"use client";
// Customizing a board without leaving it: a low panel, with the board still in view above it.
// "Look" and its neighbours change the whole board; tapping (or holding) a piece changes just that one.
import { useEffect, type ReactNode } from "react";
import Icon from "../Icon";
import Colours, { type ColourPatch } from "./Colours";
import {
  BOARD_FONTS, BOARD_LAYOUTS, BOARD_LOOKS, BOARD_SHAPES, FINE, OVERLAP_LEVELS, TILE_SIZES, TILE_SIZE_LABELS, finePartsFor, isCollageLayout,
  type BoardFontId, type BoardLayoutId, type BoardLookId, type BoardSection, type BoardStyle, type Fine, type FinePart, type OverlapLevel, type ShapeId, type TileSize,
} from "@/lib/boardTheme";

export type PanelTab = "look" | "colours" | "layout" | "words" | "photos";
const TABS: Record<PanelTab, { label: string; icon: string }> = {
  look: { label: "Look", icon: "spark" }, colours: { label: "Colours", icon: "brush" }, layout: { label: "Layout", icon: "grid" }, words: { label: "Words", icon: "edit" }, photos: { label: "Photos", icon: "image" },
};
const LOOKS = Object.keys(BOARD_LOOKS) as BoardLookId[];
export type LookPatch = Partial<Pick<BoardStyle, "theme" | "layout" | "font" | "bgColor" | "inkColor" | "accentColor" | "paperColor" | "fine">>;
/** What a ready-made look sets. Your own colours give way to it. */
export const lookPatch = (k: BoardLookId): LookPatch => ({ theme: BOARD_LOOKS[k].theme, layout: BOARD_LOOKS[k].layout, font: BOARD_LOOKS[k].font, fine: null, bgColor: null, inkColor: null, accentColor: null, paperColor: null });
export const lookOf = (s: Pick<BoardStyle, "theme" | "layout" | "bgColor" | "inkColor" | "accentColor" | "paperColor">): BoardLookId | null =>
  s.bgColor || s.inkColor || s.accentColor || s.paperColor ? null : LOOKS.find((k) => BOARD_LOOKS[k].theme === s.theme && BOARD_LOOKS[k].layout === s.layout) ?? null;

function Shell({ label, title, canUndo, onUndo, onBack, onDone, children, foot }: { label: string; title: ReactNode; canUndo: boolean; onUndo: () => void; onBack?: () => void; onDone: () => void; children: ReactNode; foot?: ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector(".modal-back")) onDone(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <section className="cz" role="dialog" aria-label={label}>
      <header className="cz-head">
        {onBack && <button className="cz-ico" onClick={onBack} aria-label="Back to the whole board"><Icon name="back" size={18} /></button>}
        <b className="ellipsis">{title}</b>
        <button className="cz-undo" disabled={!canUndo} onClick={onUndo}><Icon name="undo" size={16} /> Undo</button>
        <button className="cz-done" onClick={onDone}>Done</button>
      </header>
      <div className="cz-body">{children}</div>
      {foot}
    </section>
  );
}

export default function CustomizePanel({ tab, onTab, name, look, section, canUndo, onUndo, onDone, onLook, onColours, sameColours, onLayout, onOverlap, onFont, onFine, onFollow, onShuffle, onMove, onBlank, onRename, onTagline, photos }: {
  tab: PanelTab;
  onTab: (t: PanelTab) => void;
  name: string;
  /** What you're looking at now, with everything a section borrows from its board filled in. */
  look: BoardStyle;
  /** On a board inside a board: its own settings, so "Same as board" can show. Null when it has none yet. */
  section?: BoardSection | null;
  canUndo: boolean;
  onUndo: () => void; onDone: () => void;
  onLook: (k: BoardLookId) => void;
  onColours: (p: ColourPatch) => void;
  sameColours?: Parameters<typeof Colours>[0]["same"];
  onLayout: (l: BoardLayoutId | null) => void; onOverlap: (v: OverlapLevel | null) => void; onFont: (f: BoardFontId | null) => void;
  /** Space, corners, frame, names. undefined: back to how the layout comes. */
  onFine: (p: { [K in FinePart]?: Fine[K] | undefined }) => void;
  /** Drop a section's own look. */
  onFollow: () => void;
  onShuffle: () => void;
  onMove?: () => void; onBlank: () => void;
  onRename?: () => void; onTagline?: () => void;
  photos: { label: string; hint: string; set: boolean; pick: () => void; clear: () => void; clearLabel: string }[];
}) {
  const inside = section !== undefined, on = lookOf(look), pile = isCollageLayout(look.layout);
  const follows = inside && !section?.theme && !section?.layout && !section?.font && !section?.bgColor && !section?.inkColor && !section?.accentColor && !section?.paperColor && !section?.fine;
  return (
    <Shell label={`Customize ${name}`} title={name} canUndo={canUndo} onUndo={onUndo} onDone={onDone} foot={(
      <nav className="cz-tabs" aria-label="What to change">
        {(Object.keys(TABS) as PanelTab[]).map((t) => <button key={t} className={t === tab ? "on" : ""} aria-pressed={t === tab} onClick={() => onTab(t)}><Icon name={TABS[t].icon} size={19} /><span>{TABS[t].label}</span></button>)}
      </nav>
    )}>
      {tab === "look" && (
        <>
          <div className="cz-row">
            <button className="cz-card" onClick={onShuffle}><span className="cz-art cz-dice"><Icon name="spark" size={24} /></span><b>Surprise me</b></button>
            {inside && <button className={`cz-card ${follows ? "on" : ""}`} aria-pressed={follows} onClick={onFollow}><span className="cz-art cz-dice"><Icon name="board" size={24} /></span><b>Same as board</b></button>}
            {LOOKS.map((k) => (
              <button key={k} className={`cz-card look-opt look-${k} ${on === k && !follows ? "on" : ""}`} aria-pressed={on === k && !follows} onClick={() => onLook(k)}>
                <span className="look-art"><i /><i /><i /><i /><i /></span><b>{BOARD_LOOKS[k].label}</b>
              </button>
            ))}
          </div>
          <p className="cz-hint">Tap anything on the board to change just that. Or hold it, any time.</p>
        </>
      )}
      {tab === "colours" && <Colours look={look} onChange={onColours} same={sameColours} />}
      {tab === "layout" && (
        <>
          <div className="cz-row">
            {inside && <button className={`cz-card ${!section?.layout ? "on" : ""}`} aria-pressed={!section?.layout} onClick={() => onLayout(null)}><span className="cz-art cz-dice"><Icon name="board" size={24} /></span><b>Same as board</b></button>}
            {(Object.keys(BOARD_LAYOUTS) as BoardLayoutId[]).filter((l) => l !== "free").map((l) => {
              const sel = look.layout === l && !(inside && !section?.layout);
              return <button key={l} className={`cz-card ${sel ? "on" : ""}`} aria-pressed={sel} title={BOARD_LAYOUTS[l].hint} onClick={() => onLayout(l)}><span className={`layout-icon li-${l}`}><i /><i /><i /><i /></span><b>{BOARD_LAYOUTS[l].label}</b></button>;
            })}
          </div>
          <div className="cz-line">
            {onMove && <button className={`chip ${look.layout === "free" ? "on" : ""}`} onClick={onMove}><Icon name="move" size={14} /> Move things yourself</button>}
            <button className="chip" onClick={onBlank}><Icon name="plus" size={14} /> Start from scratch</button>
          </div>
          {finePartsFor(look.layout).map((part) => (
            <div key={part} className="cz-fine" role="group" aria-label={FINE[part].label}>
              <b>{FINE[part].label}</b>
              <div>{Object.entries(FINE[part].options).map(([k, label]) => { const sel = look.fine?.[part] === k; return <button key={k} className={`chip ${sel ? "on" : ""}`} aria-pressed={sel} onClick={() => onFine({ [part]: sel ? undefined : k })}>{label}</button>; })}</div>
            </div>
          ))}
          {pile && (
            <div className="cz-line" role="group" aria-label="How much it piles up">
              {([0, 1, 2] as OverlapLevel[]).map((v) => { const sel = (look.overlap ?? 1) === v; return <button key={v} className={`chip ${sel ? "on" : ""}`} aria-pressed={sel} onClick={() => onOverlap(v)}>{OVERLAP_LEVELS[v]}</button>; })}
            </div>
          )}
        </>
      )}
      {tab === "words" && (
        <>
          <div className="cz-row">
            {inside && <button className={`cz-card ${!section?.font ? "on" : ""}`} aria-pressed={!section?.font} onClick={() => onFont(null)}><span className="cz-art cz-dice"><Icon name="board" size={24} /></span><b>Same as board</b></button>}
            {(Object.keys(BOARD_FONTS) as BoardFontId[]).map((f) => {
              const sel = look.font === f && !(inside && !section?.font);
              return <button key={f} className={`cz-card ${sel ? "on" : ""}`} aria-pressed={sel} onClick={() => onFont(f)}><span className="cz-art cz-font" style={{ fontFamily: BOARD_FONTS[f].family }}>Aa</span><b>{BOARD_FONTS[f].label}</b></button>;
            })}
          </div>
          <div className="cz-line">
            {onRename && <button className="chip" onClick={onRename}><Icon name="edit" size={14} /> Change the name</button>}
            {onTagline && <button className="chip" onClick={onTagline}><Icon name="note" size={14} /> Change the line under it</button>}
          </div>
        </>
      )}
      {tab === "photos" && (
        <div className="cz-list">
          {photos.map((p) => (
            <div key={p.label}>
              <button className="cz-item" onClick={p.pick}><Icon name="image" size={20} /><span><b>{p.label}</b><small>{p.hint}</small></span></button>
              {p.set && <button className="chip" onClick={p.clear}>{p.clearLabel}</button>}
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

/** One piece on the board: its photo, name, size, shape and place. */
export function PiecePanel({ name, canUndo, onUndo, onDone, onBack, actions, size, onSize, shape, onShape }: {
  name: string;
  canUndo: boolean;
  onUndo: () => void; onDone: () => void; onBack?: () => void;
  actions: { icon: string; label: string; go: () => void; off?: boolean }[];
  /** Left out where the layout decides. */
  size?: TileSize; onSize: (s: TileSize) => void;
  /** null: the collage picks one. */
  shape?: ShapeId | null; onShape: (s: ShapeId | null) => void;
}) {
  return (
    <Shell label={`Change ${name}`} title={name} canUndo={canUndo} onUndo={onUndo} onDone={onDone} onBack={onBack}>
      <div className="cz-acts">
        {actions.map((a) => <button key={a.label} disabled={a.off} onClick={a.go}><Icon name={a.icon} size={20} /><span>{a.label}</span></button>)}
      </div>
      {size && (
        <div className="cz-line" role="group" aria-label="Size">
          {TILE_SIZES.map((s) => <button key={s} className={`chip ${size === s ? "on" : ""}`} aria-pressed={size === s} onClick={() => onSize(s)}>{TILE_SIZE_LABELS[s]}</button>)}
        </div>
      )}
      {shape !== undefined && (
        <div className="fb-shapes" role="group" aria-label="Shape">
          <button className={shape === null ? "on" : ""} aria-pressed={shape === null} onClick={() => onShape(null)}><span className="sp-ico cz-mix" />Mix</button>
          {(Object.keys(BOARD_SHAPES) as ShapeId[]).map((k) => <button key={k} className={shape === k ? "on" : ""} aria-pressed={shape === k} onClick={() => onShape(k)}><span className={`sp-ico sh-${k}`} />{BOARD_SHAPES[k]}</button>)}
        </div>
      )}
    </Shell>
  );
}
