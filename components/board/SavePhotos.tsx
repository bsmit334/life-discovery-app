"use client";
// Pick photos off a board, one or as many as you like, and save them to your phone or computer.
import { useState } from "react";
import Icon from "../Icon";
import type { SavePhoto } from "@/lib/savePhotos";
import { AT_ONCE, useSavePhotos } from "./useSavePhotos";
import "./save-photos.css";

export default function SavePhotos({ name, photos, left, first, onClose }: {
  name: string; photos: SavePhoto[];
  /** How many on the board can't be saved. */
  left: number;
  /** Already picked when it opens. */
  first?: string | null;
  onClose: () => void;
}) {
  const [on, setOn] = useState<string[]>(first ? [first] : photos.length === 1 ? [photos[0].id] : []);
  const [who, setWho] = useState<string | null>(null);
  const { at, ready, note, error, save, reset } = useSavePhotos();
  const added = photos.filter((p) => !p.stock), people = [...new Set(added.map((p) => p.by))].sort((a, b) => (a ? 1 : 0) - (b ? 1 : 0) || a.localeCompare(b));
  const shown = photos.filter((p) => who === null || (!p.stock && p.by === who)), groups = [shown.filter((p) => !p.stock), shown.filter((p) => p.stock)];
  const picked = photos.filter((p) => on.includes(p.id)), all = shown.length > 0 && shown.every((p) => on.includes(p.id));
  const pick = (next: string[]) => { reset(); setOn(next); };
  const close = () => { if (!at) onClose(); };
  async function go() {
    const more = await save(picked, name);
    if (more) setOn(more.map((p) => p.id));
  }
  const label = at ? `Getting ${at.n} of ${at.of}...` : ready ? "Tap to save them" : !picked.length ? "Choose photos to save" : `Save ${picked.length === 1 ? "photo" : `${picked.length} photos`}`;
  let nth = 0;
  return (
    <div className="modal-back" onClick={close}>
      <div className="modal sp-sheet" role="dialog" aria-modal="true" aria-label={`Save photos from ${name}`} onClick={(e) => e.stopPropagation()}>
        <header>
          <div className="row between" style={{ flexWrap: "nowrap" }}>
            <h2 style={{ margin: 0 }}>Save photos</h2>
            <button className="icon-btn" aria-label="Close" disabled={!!at} onClick={close}><Icon name="x" size={18} /></button>
          </div>
          <div className="sp-pick">
            {people.length > 1 && <div role="group" aria-label="Whose photos">{[null, ...people].map((p) => <button key={p ?? "-"} className={`chip ${who === p ? "on" : ""}`} aria-pressed={who === p} onClick={() => setWho(p)}>{p === null ? "Everyone" : p || "Yours"}</button>)}</div>}
            <button className="linkish sp-all" disabled={!!at || !shown.length} onClick={() => pick(all ? on.filter((id) => !shown.some((p) => p.id === id)) : [...new Set([...on, ...shown.map((p) => p.id)])])}>{all ? "Clear" : `Choose all ${shown.length}`}</button>
          </div>
        </header>
        <div className="sp-body">
          {groups.map((xs, g) => xs.length > 0 && (
            <section key={g}>
              {g === 1 && <h3>Stock photos on this board</h3>}
              <div className="sp-grid">
                {xs.map((p) => {
                  const sel = on.includes(p.id), said = [p.name || `Photo ${++nth}`, p.by && `from ${p.by}`].filter(Boolean).join(", ");
                  return (
                    <button key={p.id} className={sel ? "on" : ""} aria-pressed={sel} aria-label={said} disabled={!!at} onClick={() => pick(sel ? on.filter((x) => x !== p.id) : [...on, p.id])}>
                      <img src={p.small} alt="" loading="lazy" referrerPolicy="no-referrer" />
                      <i aria-hidden>{sel && <Icon name="check" size={14} />}</i>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
          {left > 0 && <p className="muted small">{left === 1 ? "1 photo here belongs" : `${left} photos here belong`} to a business or to someone who isn&apos;t on this board, so {left === 1 ? "it" : "they"} can&apos;t be saved.</p>}
        </div>
        <footer>
          {error && <p className="error small" role="alert">{error}</p>}
          {note && <p className="small sp-note" role="status">{note}</p>}
          <button className="btn primary block" disabled={!!at || !picked.length} aria-live="polite" onClick={() => void go()}><Icon name="download" size={16} /> {label}</button>
          <IphoneHint n={picked.length} />
        </footer>
      </div>
    </div>
  );
}

/** Only on an iPhone or iPad, where the last step is in Apple's own menu. */
function IphoneHint({ n }: { n: number }) {
  const [ios] = useState(() => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
  if (!ios || !n) return null;
  return <p className="muted small sp-how">In the menu that opens, tap {n === 1 ? "Save Image" : `Save ${Math.min(n, AT_ONCE)} Images`}.{n > AT_ONCE ? ` They save ${AT_ONCE} at a time.` : ""}</p>;
}
