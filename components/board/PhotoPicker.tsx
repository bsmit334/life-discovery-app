"use client";
import { useEffect, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import { CATEGORY_LABELS, type Category } from "@/lib/types";
import Icon from "../Icon";

type Photo = { url: string; large: string; category: string };
let cache: Photo[] | null = null;

/** Pick a photo for a tile or the board cover: from Lively's library, a link, or your own upload. */
export default function PhotoPicker({
  title, suggested = [], category, uploads, onPick, onClear, onClose,
}: {
  title: string;
  suggested?: string[];
  category?: string;
  uploads: boolean;
  onPick: (url: string) => void;
  onClear?: () => void;
  onClose: () => void;
}) {
  const [lib, setLib] = useState<Photo[]>(cache ?? []);
  const [cat, setCat] = useState<string>(category && category in CATEGORY_LABELS ? category : "all");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cache) return;
    call<Photo[]>("/api/board/library", undefined, "GET").then((p) => { cache = p; setLib(p); }).catch(() => setError("Couldn't load photos. Check your connection."));
  }, []);

  const cats = [...new Set(lib.map((p) => p.category))];
  const shown = cat === "all" ? lib : lib.filter((p) => p.category === cat);

  async function upload(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    setError("");
    try {
      const up = await uploadFile(f);
      if (up.kind !== "image") throw new Error("Pick a photo, not a video.");
      const r = await call<{ url: string }>("/api/board/library", { path: up.path });
      onPick(r.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal picker" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="row picker-actions">
          {uploads && (
            <label className="btn primary">
              <Icon name="camera" size={18} /> {busy ? "Uploading…" : "Upload my own"}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
            </label>
          )}
          {onClear && <button className="btn" onClick={onClear}>Use the original</button>}
        </div>
        <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); if (/^https:\/\//.test(link.trim())) onPick(link.trim()); else setError("Paste a photo link that starts with https://"); }}>
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or paste a photo link (https://…)" style={{ flex: 1 }} />
          <button className="btn dark" type="submit">Use</button>
        </form>
        {error && <p className="error">{error}</p>}
        {suggested.length > 0 && (
          <>
            <h3 className="picker-h">From your board</h3>
            <div className="picker-grid">
              {suggested.map((u) => <button key={u} onClick={() => onPick(u)} aria-label="Use this photo"><img src={u} alt="" loading="lazy" referrerPolicy="no-referrer" /></button>)}
            </div>
          </>
        )}
        <h3 className="picker-h">Photo library</h3>
        <div className="pills">
          <button className={`chip ${cat === "all" ? "on" : ""}`} onClick={() => setCat("all")}>All</button>
          {cats.map((c) => <button key={c} className={`chip ${cat === c ? "on" : ""}`} onClick={() => setCat(c)}>{CATEGORY_LABELS[c as Category] ?? c}</button>)}
        </div>
        <div className="picker-grid">
          {shown.map((p) => <button key={p.url} onClick={() => onPick(p.large)} aria-label="Use this photo"><img src={p.url} alt="" loading="lazy" /></button>)}
        </div>
      </div>
    </div>
  );
}
