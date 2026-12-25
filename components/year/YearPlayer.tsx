"use client";
// Plays the pages full screen, like a story: tap for the next one, tap the left side to go back, hold to pause.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../Icon";
import type { Drawn } from "./YearRecap";

const PAGE_MS = 5000;

export default function YearPlayer({ pages, start, canShare, posting, note, onShare, onStory, onClose }: {
  pages: Drawn[]; start: number; canShare: boolean; posting: boolean; note: string;
  onShare: (d: Drawn) => void; onStory?: (d: Drawn) => Promise<boolean>; onClose: () => void;
}) {
  const [at, setAt] = useState(start);
  const [held, setHeld] = useState(false);
  const [stopped, setStopped] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const played = useRef(0);
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const last = at >= pages.length - 1, page = pages[Math.min(at, pages.length - 1)];

  const go = useCallback((n: number) => { played.current = 0; if (bar.current) bar.current.style.width = "0%"; setAt(Math.max(0, Math.min(pages.length - 1, n))); }, [pages.length]);
  useEffect(() => {
    if (held || stopped || posting) return;
    let was = performance.now();
    const t = setInterval(() => {
      const is = performance.now();
      if (!document.hidden) played.current += Math.min(200, is - was);
      was = is;
      if (bar.current) bar.current.style.width = `${Math.min(100, (played.current / PAGE_MS) * 100)}%`;
      if (played.current < PAGE_MS) return;
      clearInterval(t);
      // It rests on the last page, where people decide whether to post it.
      if (last) setStopped(true); else go(at + 1);
    }, 50);
    return () => clearInterval(t);
  }, [at, held, stopped, posting, last, go]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(at + 1);
      else if (e.key === "ArrowLeft") go(at - 1);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [at, go, onClose]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, was = document.documentElement.style.overflow;
    root.current?.focus({ preventScroll: true });
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = was; before?.focus?.({ preventScroll: true }); };
  }, []);

  function up(e: React.PointerEvent) {
    const d = down.current;
    down.current = null;
    setHeld(false);
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (dy > 80 && dy > Math.abs(dx)) return onClose();
    if (Math.abs(dx) > 50) return go(at + (dx < 0 ? 1 : -1));
    if (performance.now() - d.t > 350) return; // that was a hold
    const box = e.currentTarget.getBoundingClientRect();
    go(at + (e.clientX - box.left < box.width * 0.3 ? -1 : 1));
  }
  return createPortal(
    <div className="yr-play" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Your year">
      <div className="yr-frame">
        <img key={page.id} src={page.url} alt={page.name} draggable={false} />
        <div className="yr-tap" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down.current = { x: e.clientX, y: e.clientY, t: performance.now() }; setHeld(true); }} onPointerUp={up} onPointerCancel={() => { down.current = null; setHeld(false); }} onContextMenu={(e) => e.preventDefault()} />
        <div className="yr-bars" aria-hidden>{pages.map((p, i) => <span key={p.id}><i key={`${p.id}${i === at}`} ref={i === at ? bar : undefined} style={{ width: i < at ? "100%" : undefined }} /></span>)}</div>
        <div className="yr-top">
          <button onClick={() => { if (stopped && last) played.current = 0; setStopped(!stopped); }} aria-label={stopped ? "Play" : "Pause"}><Icon name={stopped ? "play" : "pause"} size={22} /></button>
          <button onClick={onClose} aria-label="Close"><Icon name="x" size={24} /></button>
        </div>
        {note && <p className="yr-said" role="status">{note}</p>}
      </div>
      <div className="yr-foot">
        <button className="btn yr-lime" onClick={() => { setStopped(true); onShare(page); }}><Icon name="share" size={16} /> {canShare ? "Share this page" : "Save this page"}</button>
        {onStory && <button className="btn" disabled={posting} onClick={() => { setStopped(true); void onStory(page); }}>{posting ? "Adding..." : "Add to my Lively story"}</button>}
      </div>
      <div className="sr-only" aria-live="polite">{page.name}, page {at + 1} of {pages.length}</div>
    </div>,
    document.body,
  );
}
