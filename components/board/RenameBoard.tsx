"use client";
// Renaming a board: the same small sheet from its name at the top, its title on the board, and More.
import { useEffect, useState } from "react";
import Icon from "../Icon";

const ASK = "lively:rename-board";
/** Opens the sheet for the board you're looking at (its name sits outside the board itself). */
export const askRename = () => window.dispatchEvent(new Event(ASK));
export function useAskRename(open: () => void) {
  useEffect(() => {
    window.addEventListener(ASK, open);
    return () => window.removeEventListener(ASK, open);
  });
}

export default function RenameBoard({ name, usual, heading, what, max, onSave, onClose }: {
  name: string;
  /** What it's called when left empty (your Life Board). Without it, a name is needed. */
  usual?: string;
  /** For other words on the board, like a photo's name. */
  heading?: string;
  what: "board" | "album";
  max: number;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const says = heading ?? `Rename this ${what}`;
  async function save() {
    const next = value.replace(/\s+/g, " ").trim();
    if (next === name) return onClose();
    setBusy(true);
    setError("");
    try {
      await onSave(next);
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="modal-back" onClick={() => !busy && onClose()}>
      <form className="modal stack" role="dialog" aria-modal="true" aria-label={says} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape" && !busy) onClose(); }}
        onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{says}</h2>
          <button type="button" className="icon-btn" aria-label="Close" disabled={busy} onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="field">
          <input aria-label="Name" value={value} placeholder={usual} maxLength={max} autoFocus enterKeyHint="done" onFocus={(e) => e.target.select()} onChange={(e) => setValue(e.target.value)} />
          {usual && <p className="muted small" style={{ margin: "6px 0 0" }}>Leave it empty to go back to "{usual}".</p>}
        </div>
        {error && <p className="error small">{error}</p>}
        <button className="btn primary block" disabled={busy || (!usual && !value.trim())}>{busy ? "Saving..." : heading ? "Save" : "Save name"}</button>
      </form>
    </div>
  );
}
