"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { MAX_PINS } from "@/lib/profileStyle";
import type { PostView } from "@/lib/types";
import Icon from "./Icon";
import { PostThumb } from "./ProfileView";

/** Arrange your grid: tap a post, then tap where it goes (or drag it on a computer). Pinned posts stay in front. */
export default function ArrangeGrid({ posts, onClose, onSaved }: { posts: PostView[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const [items, setItems] = useState(posts);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pins = items.filter((p) => p.pinned).length;
  const sel = items.find((p) => p.id === picked);

  function moveTo(id: string, target: string) {
    setErr("");
    setPicked(null);
    if (id === target) return;
    setItems((xs) => {
      const from = xs.findIndex((x) => x.id === id), to = xs.findIndex((x) => x.id === target);
      if (from < 0 || to < 0) return xs;
      const rest = xs.filter((x) => x.id !== id);
      rest.splice(to, 0, xs[from]);
      // Pinned posts stay in front, in the order you gave them.
      return [...rest.filter((x) => x.pinned), ...rest.filter((x) => !x.pinned)];
    });
  }
  function togglePin() {
    if (!sel) return;
    if (!sel.pinned && pins >= MAX_PINS) return setErr(`You can pin up to ${MAX_PINS} posts. Unpin one first.`);
    setErr("");
    setItems((xs) => {
      const next = { ...sel, pinned: !sel.pinned };
      const rest = xs.filter((x) => x.id !== sel.id);
      const front = rest.filter((x) => x.pinned);
      return [...front, next, ...rest.filter((x) => !x.pinned)];
    });
    setPicked(null);
  }
  async function save(order: string[], msg: string) {
    setBusy(true);
    setErr("");
    try {
      await call("/api/me/grid", { order, pins: items.filter((p) => p.pinned).map((p) => p.id) }, "PUT");
      onSaved(msg);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <>
      <div className="arrange-bar">
        <span className="small" role="status">{err ? <span className="error small">{err}</span> : sel ? "Now tap where it goes." : "Tap a post to move or pin it."}</span>
        <span className="row" style={{ gap: 6 }}>
          {sel && <button className="btn sm" onClick={togglePin}>{sel.pinned ? "Unpin" : "Pin"}</button>}
          {!sel && <button className="btn sm" disabled={busy} onClick={() => save([], "Back to newest first")}>Newest first</button>}
          <button className="btn sm" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="btn sm primary" disabled={busy} onClick={() => save(items.map((p) => p.id), "Profile arranged")}>{busy ? "Saving…" : "Done"}</button>
        </span>
      </div>
      <div className="grid3 arranging">
        {items.map((p, i) => (
          <button key={p.id} className={`tile ${picked === p.id ? "picked" : ""}`} aria-pressed={picked === p.id}
            aria-label={`${picked && picked !== p.id ? "Move here, place" : "Post"} ${i + 1}${p.pinned ? ", pinned" : ""}: ${p.caption.slice(0, 60)}`}
            onClick={() => (picked ? moveTo(picked, p.id) : setPicked(p.id))}
            draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", p.id); e.dataTransfer.effectAllowed = "move"; }}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); moveTo(e.dataTransfer.getData("text/plain"), p.id); }}>
            <PostThumb p={p} />
            {p.pinned && <span className="tile-pin"><Icon name="tack" size={18} /></span>}
          </button>
        ))}
      </div>
    </>
  );
}
