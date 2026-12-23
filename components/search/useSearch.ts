"use client";
import { useEffect, useState } from "react";
import type { SearchGroupId, SearchHit } from "@/lib/searchKinds";

/** Searches the whole app a moment after typing stops. `hits` stays empty until there's an answer for these exact words. */
export function useSearch(q: string, opts: { on?: boolean; skip?: SearchGroupId } = {}) {
  const term = q.trim();
  const { on = true, skip } = opts;
  const [found, setFound] = useState<{ q: string; hits: SearchHit[]; failed?: string }>({ q: "", hits: [] });
  const ask = on && term.length >= 2;
  useEffect(() => {
    if (!ask) return;
    const stop = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?${new URLSearchParams({ q: term, ...(skip && { skip }) })}`, { signal: stop.signal });
        const j = await r.json();
        setFound(r.ok ? { q: term, hits: j } : { q: term, hits: [], failed: j.error });
      } catch {
        if (!stop.signal.aborted) setFound({ q: term, hits: [], failed: "Search isn't answering. Check your connection." });
      }
    }, 220);
    return () => { stop.abort(); clearTimeout(t); };
  }, [term, ask, skip]);
  const ready = ask && found.q === term;
  // While the next letters are on their way, the last answer stays up instead of blinking.
  return { hits: ask ? found.hits : [], ready, failed: ready ? found.failed : undefined };
}
