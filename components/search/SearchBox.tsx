"use client";
import { useGo } from "@/components/going";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { forgetSearches, recentSearches, rememberSearch, type RecentSearch } from "@/lib/recentSearches";
import { searchHref, type SearchHit } from "@/lib/searchKinds";
import Icon from "../Icon";
import HitRow from "./HitRow";
import { useSearch } from "./useSearch";

/** Searches everything in Lively and shows the best matches while you type. Enter opens the full results. */
export default function SearchBox({ className = "search", onGo }: { className?: string; /** Called when a result or the full results are opened. */ onGo?: () => void }) {
  const visit = useGo();
  const inUrl = useSearchParams().get("q") ?? "";
  const [q, setQ] = useState(inUrl);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const [recent, setRecent] = useState<RecentSearch[]>([]);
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
  const lately = open && !term && recent.length > 0;
  const go = (href: string) => { leave(); visit(href); };
  const everything = () => { rememberSearch({ label: term, href: searchHref(term), icon: "search" }); go(searchHref(term)); };
  const opened = (h: SearchHit) => { rememberSearch({ label: h.title, href: h.href, icon: h.icon }); leave(); };
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape" && (showing || lately)) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    if (!showing || !hits.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    const next = e.key === "ArrowDown" ? (at + 1) % hits.length : at <= 0 ? hits.length - 1 : at - 1;
    setAt(next);
    document.getElementById(`${list}-${next}`)?.scrollIntoView({ block: "nearest" });
  }
  return (
    <form ref={box} className={className} role="search" onSubmit={(e) => { e.preventDefault(); const h = showing ? hits[at] : undefined; if (h) { opened(h); visit(h.href); } else if (term) everything(); else go("/discover"); }}
      onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <span className="search-field">
        <Icon name="search" size={18} />
        <input type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={100} value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => { setRecent(recentSearches()); setOpen(true); }} onKeyDown={onKeyDown}
          placeholder="Places, people, events, skills" aria-label="Search everything in Lively: people, places, events, skills, boards and settings"
          role="combobox" aria-expanded={showing} aria-controls={list} aria-autocomplete="list" aria-activedescendant={showing && at >= 0 ? `${list}-${at}` : undefined} />
      </span>
      {lately && (
        <div className="search-pop">
          <div className="search-lately"><b>Recent searches</b><button type="button" className="linkish" onClick={() => { forgetSearches(); setRecent([]); box.current?.querySelector("input")?.focus(); }}>Clear</button></div>
          {recent.map((r) => <Link prefetch={false} key={r.href} href={r.href} className="hit slim" onClick={() => { rememberSearch(r); leave(); }}><Icon name={r.icon} size={18} /><span className="ellipsis">{r.label}</span></Link>)}
        </div>
      )}
      {showing && (
        <div className="search-pop">
          <div id={list} role="listbox" aria-label="Best matches">
            {hits.map((h, i) => <HitRow key={h.key} hit={h} onGo={opened} option={{ id: `${list}-${i}`, on: i === at }} />)}
          </div>
          {ready && !hits.length && <p className="muted small search-none" role="status">{failed ?? `Nothing in Lively for “${term}” yet.`}</p>}
          {hits.length > 0 && <button type="button" className="search-all" onClick={everything}>See all results for “{term}”</button>}
        </div>
      )}
    </form>
  );
}
