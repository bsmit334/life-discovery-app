"use client";
// A note on one photo of the board: written where the photo opens, with a small mark on its tile.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "../Icon";
import { NOTE_MAX, type PhotoNote } from "@/lib/photoNoteKinds";

/** On the tile: this one has a note. */
export function NoteMark() {
  return <span className="note-mark"><Icon name="note" size={13} /><span className="sr-only">Has a note</span></span>;
}

/** Saves by itself when you leave it, however you leave it. Give it the photo's id as its key. */
export function NoteField({ note, who, max = NOTE_MAX, label = "Note", placeholder = "Anything you want to remember about it", focus, onSave }: {
  note: PhotoNote | null; /** Who can read it. */ who: string; max?: number; label?: string; placeholder?: string; focus?: boolean; onSave: (text: string) => Promise<unknown>;
}) {
  const [text, setText] = useState(note?.text ?? "");
  const [said, setSaid] = useState<"" | "Saving..." | "Saved" | "Not saved. Try again.">("");
  const box = useRef<HTMLTextAreaElement>(null);
  const now = useRef({ text, kept: note?.text ?? "", onSave });
  now.current.text = text;
  now.current.onSave = onSave;
  const save = async () => {
    const n = now.current, v = n.text.trim(), was = n.kept;
    if (v === was) return;
    n.kept = v;
    setSaid("Saving...");
    try { await n.onSave(v); setSaid(now.current.text.trim() === v ? "Saved" : ""); }
    catch { if (n.kept === v) n.kept = was; setSaid("Not saved. Try again."); }
  };
  const leave = useRef(save);
  leave.current = save;
  useEffect(() => () => { void leave.current(); }, []);
  // As tall as what's in it.
  useEffect(() => { const el = box.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(320, el.scrollHeight + 2)}px`; } }, [text]);
  return (
    <div className="field note-field">
      <label htmlFor="ph-note"><Icon name="note" size={14} /> {label}{said && <em role="status">{said}</em>}</label>
      <textarea id="ph-note" ref={box} rows={2} value={text} maxLength={max} autoFocus={focus} placeholder={placeholder} onChange={(e) => { setText(e.target.value); setSaid(""); }} onBlur={() => void save()} />
      {said.startsWith("Not") && <button type="button" className="btn sm" onClick={() => void save()}>Try again</button>}
      <p className="muted small">{note?.by && text.trim() === note.text ? `Written by ${note.by}. ` : ""}{who}</p>
    </div>
  );
}

/** Just the photo and its note, from holding a photo on the board. */
export function NoteSheet({ name, picture, children, onClose }: { name: string; picture: ReactNode; children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack note-sheet" role="dialog" aria-modal="true" aria-label={`Note on ${name}`} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <span className="note-pic">{picture}</span>
          <h2 className="ellipsis">{name}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {children}
        <button className="btn primary block" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}
