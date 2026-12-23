"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { findHref, ME, type Spot } from "@/lib/spotKinds";
import type { Picks } from "@/lib/mapFilters";
import Icon from "../Icon";

type Hit = Pick<Spot, "id" | "title" | "sub">;

/** Pick somewhere to measure from: a neighbourhood, a landmark, any place on Lively, or where you are. */
export default function NearBox({ picks = {}, from = "", placeholder = "Neighbourhood or place" }: { /** Kept when the spot changes. */ picks?: Partial<Picks>; /** The spot in use now. */ from?: string; placeholder?: string }) {
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLFormElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const [found, setFound] = useState<{ q: string; hits: Hit[]; failed?: string }>({ q: "", hits: [] });
  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    const stop = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search/where?${new URLSearchParams({ q: term })}`, { signal: stop.signal });
        const j = await r.json();
        setAt(-1);
        setFound(r.ok ? { q: term, hits: j } : { q: term, hits: [], failed: j.error });
      } catch { if (!stop.signal.aborted) setFound({ q: term, hits: [], failed: "Search isn't answering. Check your connection." }); }
    }, 220);
    return () => { stop.abort(); clearTimeout(t); };
  }, [term]);
  const ready = term.length >= 2 && found.q === term;
  const hits = term.length >= 2 ? found.hits : [];
  const showing = open && (hits.length > 0 || ready);
  const go = (spot: string) => { setOpen(false); setQ(""); (document.activeElement as HTMLElement | null)?.blur(); router.push(findHref({ ...picks, within: 0 }, spot)); };
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape" && showing) { e.stopPropagation(); setOpen(false); }
    if (!showing || !hits.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    setAt(e.key === "ArrowDown" ? (at + 1) % hits.length : at <= 0 ? hits.length - 1 : at - 1);
  }
  return (
    <form ref={box} className="search near-box" onSubmit={(e) => { e.preventDefault(); const h = hits[Math.max(0, at)]; if (ready && h) go(h.id); }}
      onBlur={(e) => { if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <span className="search-field">
        <Icon name="pin" size={18} />
        <input enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={80} value={q} placeholder={placeholder} aria-label="Find things near"
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          role="combobox" aria-expanded={showing} aria-controls={id} aria-autocomplete="list" aria-activedescendant={showing && at >= 0 ? `${id}-${at}` : undefined} />
      </span>
      {from !== ME && <button type="button" className="btn near-me" onClick={() => go(ME)}>Near me</button>}
      {showing && (
        <div className="search-pop">
          <div id={id} role="listbox" aria-label="Places to search near">
            {hits.map((h, i) => (
              <button key={h.id} type="button" id={`${id}-${i}`} role="option" aria-selected={i === at} tabIndex={-1} className={`hit ${i === at ? "on" : ""}`} onClick={() => go(h.id)}>
                <span className="hit-pic"><Icon name="pin" size={20} /></span>
                <span className="hit-text"><b className="ellipsis">{h.title}</b><span className="muted small ellipsis">{h.sub}</span></span>
              </button>
            ))}
          </div>
          {ready && !hits.length && <p className="muted small search-none" role="status">{found.failed ?? `We don't know “${term}” yet. Try a neighbourhood or a well-known place.`}</p>}
        </div>
      )}
    </form>
  );
}
