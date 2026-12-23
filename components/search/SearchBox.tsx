"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { searchHref } from "@/lib/searchKinds";
import Icon from "../Icon";
import HitRow from "./HitRow";
import { useSearch } from "./useSearch";

/** Searches everything in Lively and shows the best matches while you type. Enter opens the full results. */
export default function SearchBox({ className = "search", onGo }: { className?: string; /** Called when a result or the full results are opened. */ onGo?: () => void }) {
  const router = useRouter();
  const inUrl = useSearchParams().get("q") ?? "";
  const [q, setQ] = useState(inUrl);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const box = useRef<HTMLFormElement>(null);
  const list = useId();
  const term = q.trim();
  const { hits, ready, failed } = useSearch(q, { on: open });
  // "Clear" and the back button change the address: keep the box in step with it.
  useEffect(() => setQ(inUrl), [inUrl]);
  useEffect(() => setAt(-1), [hits]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const leave = () => { setOpen(false); (document.activeElement as HTMLElement | null)?.blur(); onGo?.(); };
  const showing = open && term.length >= 2 && (hits.length > 0 || ready);
  const go = (href: string) => { leave(); router.push(href); };
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape" && showing) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    if (!showing || !hits.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    const next = e.key === "ArrowDown" ? (at + 1) % hits.length : at <= 0 ? hits.length - 1 : at - 1;
    setAt(next);
    document.getElementById(`${list}-${next}`)?.scrollIntoView({ block: "nearest" });
  }
  return (
    <form ref={box} className={className} role="search" onSubmit={(e) => { e.preventDefault(); go(showing && hits[at] ? hits[at].href : term ? searchHref(term) : "/discover"); }}
      onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <span className="search-field">
        <Icon name="search" size={18} />
        <input type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={100} value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          placeholder="Search Lively" aria-label="Search everything in Lively: people, places, events, skills, boards and settings"
          role="combobox" aria-expanded={showing} aria-controls={list} aria-autocomplete="list" aria-activedescendant={showing && at >= 0 ? `${list}-${at}` : undefined} />
      </span>
      {showing && (
        <div className="search-pop">
          <div id={list} role="listbox" aria-label="Best matches">
            {hits.map((h, i) => <HitRow key={h.key} hit={h} onGo={leave} option={{ id: `${list}-${i}`, on: i === at }} />)}
          </div>
          {ready && !hits.length && <p className="muted small search-none" role="status">{failed ?? `Nothing in Lively for “${term}” yet.`}</p>}
          {hits.length > 0 && <button type="button" className="search-all" onClick={() => go(searchHref(term))}>See all results for “{term}”</button>}
        </div>
      )}
    </form>
  );
}
