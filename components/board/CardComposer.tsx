"use client";
// Add your own words or photo to the board: a quote, a label, an "I am" statement, a sticky note...
import { useState } from "react";
import Icon from "../Icon";
import PhotoPicker from "./PhotoPicker";
import { CardFace } from "./Looks";
import { NOTE_MAX, type PhotoNote } from "@/lib/photoNoteKinds";
import { BOARD_SHAPES, CARD_COLORS, CARD_KINDS, DIVIDER_LINES, isRowCard, newCardId, type BoardCard, type CardKind, type DividerLine, type ShapeId } from "@/lib/boardTheme";

const WORD_KINDS = (Object.keys(CARD_KINDS) as CardKind[]).filter((k) => k !== "photo" && k !== "shape");
const SHAPE_WORDS = ["2027", "Yes", "Go", "Soon", "Dream", "Now", "Love", "Grow"];
const IDEAS = ["Say yes to more firsts", "Less scrolling. More doing.", "Do one thing every week that scares you a little", "I am building a life I love", "Strong", "Travel more", "Live in the moment"];

export default function CardComposer({
  initial, sections, section, uploads, note, noteWho, onSave, onDelete, onClose,
}: {
  initial?: BoardCard | null;
  sections: { key: string; label: string }[];
  /** The section you're looking at, so the card lands there. */
  section: string | null;
  uploads: boolean;
  /** The note on a photo of your own, and who can read it. */
  note: PhotoNote | null;
  noteWho: string;
  onSave: (c: BoardCard, note: string) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}) {
  const [card, setCard] = useState<BoardCard>(initial ?? { id: newCardId(), kind: "quote", text: "", color: CARD_COLORS[0], photo: null, section });
  const [mode, setMode] = useState<"words" | "photo" | "shape">(initial?.kind === "photo" ? "photo" : initial?.kind === "shape" ? "shape" : "words");
  const [picking, setPicking] = useState(false);
  const [noted, setNoted] = useState(note?.text ?? "");
  const set = (p: Partial<BoardCard>) => setCard((c) => ({ ...c, ...p }));
  const ready = card.kind === "photo" ? !!card.photo : card.kind === "shape" || card.kind === "divider" ? true : card.text.trim().length > 0;
  const preview: BoardCard = card.kind === "photo" || card.kind === "shape" || card.kind === "divider" || card.text.trim() ? card : { ...card, text: "Your words here" };

  return (
    <>
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack customize ccomp" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{initial ? "Edit" : "Add your own"}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="seg" role="tablist">
          <button role="tab" aria-selected={mode === "words"} className={mode === "words" ? "on" : ""} onClick={() => { setMode("words"); if (card.kind === "photo") set({ kind: "quote" }); }}>Words</button>
          <button role="tab" aria-selected={mode === "photo"} className={mode === "photo" ? "on" : ""} onClick={() => { setMode("photo"); set({ kind: "photo" }); }}>Your photo</button>
          <button role="tab" aria-selected={mode === "shape"} className={mode === "shape" ? "on" : ""} onClick={() => { setMode("shape"); set({ kind: "shape", shape: card.shape ?? "circle", color: card.color === CARD_COLORS[0] ? "#c5dc58" : card.color, text: card.text.slice(0, 24) }); }}>Shape</button>
        </div>
        <div className={`ccomp-preview ${card.kind === "photo" ? "is-photo" : ""} ${isRowCard(card.kind) ? "is-row" : ""}`}>
          {card.kind === "photo" && !card.photo ? (
            <button className="add-photo" onClick={() => setPicking(true)}><Icon name="image" size={22} /><span>{uploads ? "Upload or pick a photo" : "Pick a photo"}</span></button>
          ) : (
            <div className="ccomp-card"><CardFace card={preview} /></div>
          )}
        </div>
        {mode === "photo" && card.photo && <button className="btn" onClick={() => setPicking(true)}><Icon name="image" size={16} /> Change photo</button>}
        {mode === "shape" && (
          <div className="field">
            <label>Shape</label>
            <div className="shape-pick" role="group" aria-label="Shape">
              {(Object.keys(BOARD_SHAPES) as ShapeId[]).filter((k) => k !== "polaroid").map((k) => (
                <button key={k} className={card.shape === k ? "on" : ""} aria-pressed={card.shape === k} onClick={() => set({ shape: k })}>
                  <span className={`sp-ico sh-${k}`} style={{ background: card.color }} />{BOARD_SHAPES[k]}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="field">
          <label htmlFor="cc-text">{mode === "photo" ? "Caption (optional)" : mode === "shape" ? "A word inside (optional)" : card.kind === "divider" ? "Words in the middle (optional)" : "Your words"}</label>
          <textarea id="cc-text" value={card.text} maxLength={mode === "shape" ? 24 : 160} rows={2} placeholder={mode === "photo" ? "e.g. Me at the top, finally" : mode === "shape" ? "e.g. 2027" : isRowCard(card.kind) ? "e.g. Before summer" : "e.g. The best views come after the hardest climbs"} onChange={(e) => set({ text: e.target.value })} />
          {mode !== "photo" && !card.text && (
            <div className="pills" style={{ marginTop: 6 }}>
              {(mode === "shape" ? SHAPE_WORDS : IDEAS).map((t) => <button key={t} className="pill" onClick={() => set({ text: t })}>{t}</button>)}
            </div>
          )}
        </div>
        {mode === "photo" && (
          <div className="field note-field">
            <label htmlFor="cc-note"><Icon name="note" size={14} /> Note (optional)</label>
            <textarea id="cc-note" rows={3} value={noted} maxLength={NOTE_MAX} placeholder="Anything you want to remember about it" onChange={(e) => setNoted(e.target.value)} />
            <p className="muted small">{note?.by && noted === note.text ? `Written by ${note.by}. ` : ""}{noteWho}</p>
          </div>
        )}
        {mode === "shape" && (
          <div className="field">
            <label>Colour</label>
            <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
              {CARD_COLORS.map((c) => (
                <button key={c} className={`ccomp-color ${card.color === c ? "on" : ""}`} style={{ background: c }} onClick={() => set({ color: c })} aria-label={`Colour ${c}`} aria-pressed={card.color === c} />
              ))}
              <AnyColour value={card.color} onPick={(c) => set({ color: c })} />
            </div>
          </div>
        )}
        {mode === "words" && (
          <>
            <div className="field">
              <label>Style</label>
              <div className="ccomp-kinds">
                {WORD_KINDS.map((k) => (
                  <button key={k} className={card.kind === k ? "on" : ""} onClick={() => set({ kind: k })} aria-pressed={card.kind === k}>
                    <CardFace card={{ ...card, kind: k, text: CARD_KINDS[k].label, ...(isRowCard(k) ? { color: CARD_COLORS[0] } : {}) }} compact />
                  </button>
                ))}
              </div>
            </div>
            {card.kind === "divider" && (
              <div className="field">
                <label>Line</label>
                <div className="ccomp-lines" role="group" aria-label="Line">
                  {(Object.keys(DIVIDER_LINES) as DividerLine[]).map((k) => { const sel = (card.line ?? "line") === k; return <button key={k} className={sel ? "on" : ""} aria-pressed={sel} onClick={() => set({ line: k })}><span className={`cf-line ln-${k}`} aria-hidden />{DIVIDER_LINES[k]}</button>; })}
                </div>
              </div>
            )}
            <div className="field">
              <label>Colour</label>
              <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                {isRowCard(card.kind) && <button className={`chip ${card.color === CARD_COLORS[0] ? "on" : ""}`} aria-pressed={card.color === CARD_COLORS[0]} onClick={() => set({ color: CARD_COLORS[0] })}>Same as the board</button>}
                {CARD_COLORS.slice(isRowCard(card.kind) ? 1 : 0).map((c) => (
                  <button key={c} className={`ccomp-color ${card.color === c ? "on" : ""}`} style={{ background: c }} onClick={() => set({ color: c })} aria-label={`Colour ${c}`} aria-pressed={card.color === c} />
                ))}
                <AnyColour value={card.color} onPick={(c) => set({ color: c })} />
              </div>
            </div>
          </>
        )}
        {sections.length > 0 && (
          <div className="field">
            <label htmlFor="cc-sec">Where it goes</label>
            <select id="cc-sec" value={card.section ?? ""} onChange={(e) => set({ section: e.target.value || null })}>
              <option value="">The whole board</option>
              {sections.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
        )}
        <div className="row">
          <button className="btn primary" disabled={!ready} onClick={() => onSave({ ...card, text: card.text.trim() }, card.kind === "photo" ? noted.trim() : note?.text ?? "")}>{initial ? "Save" : "Place on board"}</button>
          {initial && onDelete && <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={() => onDelete(card.id)}>Remove</button>}
        </div>
      </div>
    </div>
      {picking && (
        <PhotoPicker
          title="Your photo"
          uploads={uploads}
          onClose={() => setPicking(false)}
          onPick={(url) => { set({ photo: url, kind: "photo" }); setPicking(false); }}
        />
      )}
    </>
  );
}

/** Any colour at all, from the device's own colour picker. */
export function AnyColour({ value, onPick }: { value: string; onPick: (hex: string) => void }) {
  return <label className="ccomp-color pick-any" title="Any colour"><input type="color" value={value} aria-label="Pick any colour" onChange={(e) => onPick(e.target.value)} /></label>;
}
