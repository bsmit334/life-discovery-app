"use client";
// The tools at the bottom while you arrange a board: for the whole board, or for the piece you picked.
import { useState } from "react";
import Icon from "../Icon";
import { BOARD_SHAPES, CARD_COLORS, type BoardCard, type FreePos, type ShapeId } from "@/lib/boardTheme";
import { AnyColour } from "./CardComposer";

export interface Picked { id: string; name: string; kind: "title" | "card" | "section" | "item"; card?: BoardCard; pos: FreePos; shape?: ShapeId }

export default function ArrangeBar({ picked, palette, canUndo, onAdd, onColours, onUndo, onDone, onEdit, onShape, onColour, onTape, onFront, onBack, onCopy, onRemove, onUnpick }: {
  picked: Picked | null;
  /** The board's own colours, offered first. */
  palette: string[];
  canUndo: boolean;
  onAdd: () => void; onColours: () => void; onUndo: () => void; onDone: () => void;
  onEdit: () => void; onShape: (s: ShapeId) => void; onColour: (hex: string | null) => void; onTape: () => void;
  onFront: () => void; onBack: () => void; onCopy: () => void; onRemove: () => void; onUnpick: () => void;
}) {
  const [pop, setPop] = useState<{ id: string; what: "shape" | "colour" } | null>(null);
  const open = picked && pop?.id === picked.id ? pop.what : null;
  const flip = (what: "shape" | "colour") => setPop(open === what ? null : { id: picked!.id, what });
  const btn = (icon: string, label: string, go: () => void, o: { on?: boolean; off?: boolean; main?: boolean } = {}) => (
    <button key={label} className={`${o.main ? "main" : ""} ${o.on ? "on" : ""}`} aria-pressed={o.on} disabled={o.off} onClick={go}><Icon name={icon} size={20} /><span>{label}</span></button>
  );
  if (!picked) {
    return (
      <nav className="bc-bar" aria-label="Arrange your board">
        {btn("plus", "Add", onAdd)}{btn("brush", "Colours", onColours)}{btn("back", "Undo", onUndo, { off: !canUndo })}{btn("check", "Done", onDone, { main: true })}
      </nav>
    );
  }
  const c = picked.card, words = !!c && c.kind !== "photo", shaped = c ? c.kind === "shape" || c.kind === "photo" : picked.kind !== "title";
  const shape = c?.kind === "shape" ? c.shape ?? "circle" : picked.shape, colour = words ? c!.color : picked.pos.b ?? null;
  const dots = [...new Set([...palette, ...CARD_COLORS])];
  return (
    <>
      {open === "shape" && (
        <div className="fb-pop"><div><b>Shape</b><div className="fb-shapes">
          {(Object.keys(BOARD_SHAPES) as ShapeId[]).filter((k) => k !== "polaroid" || c?.kind !== "shape").map((k) => (
            <button key={k} className={shape === k ? "on" : ""} aria-pressed={shape === k} onClick={() => onShape(k)}><span className={`sp-ico sh-${k}`} />{BOARD_SHAPES[k]}</button>
          ))}
        </div></div>
        {!words && <label className="tick"><input type="checkbox" checked={picked.pos.t === 1} onChange={onTape} /> A strip of tape on top</label>}</div>
      )}
      {open === "colour" && (
        <div className="fb-pop"><div><b>{words ? "Colour" : "Colour behind it"}</b><div className="fb-dots">
          {!words && <button className={`ccomp-color none ${colour ? "" : "on"}`} aria-label="No colour" onClick={() => onColour(null)}><Icon name="x" size={12} /></button>}
          {dots.map((d) => <button key={d} className={`ccomp-color ${colour === d ? "on" : ""}`} style={{ background: d }} aria-label={`Colour ${d}`} aria-pressed={colour === d} onClick={() => onColour(d)} />)}
          <AnyColour value={colour ?? "#c5dc58"} onPick={onColour} />
        </div></div></div>
      )}
      <nav className="bc-bar picked" aria-label={`Change ${picked.name}`}>
        {shaped && btn("star", "Shape", () => flip("shape"), { on: open === "shape" })}
        {btn("brush", picked.kind === "title" ? "Colours" : "Colour", picked.kind === "title" ? onColours : () => flip("colour"), { on: open === "colour" })}
        {btn("note", picked.kind === "section" ? "Open" : c ? "Edit" : picked.kind === "title" ? "Rename" : "Open", onEdit)}
        {btn("up", "Front", onFront)}{btn("down", "Behind", onBack)}
        {c && btn("copy", "Copy", onCopy)}
        {btn("trash", "Remove", onRemove)}
        <button className="shut" onClick={onUnpick} aria-label="Done with this piece"><Icon name="check" size={18} /></button>
      </nav>
    </>
  );
}
