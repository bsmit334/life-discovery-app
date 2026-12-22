"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { MAX_HIGHLIGHT_TITLE } from "@/lib/profileStyle";
import type { Highlight } from "@/lib/highlights";

/** Keep a story on your profile after its 24 hours: pick a highlight or start one. */
export default function AddToHighlight({ itemKey, friendsOnly, close, onClose, onDone }: { itemKey: string; friendsOnly: boolean; /** It was for close friends. */ close?: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const [mine, setMine] = useState<Highlight[] | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { call<{ highlights: Highlight[] }>("/api/highlights", undefined, "GET").then((r) => setMine(r.highlights), (e) => { setMine([]); setErr(e.message); }); }, []);
  async function run(fn: () => Promise<unknown>, name: string) {
    setBusy(true);
    setErr("");
    try {
      await fn();
      onDone(`Added to ${name}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="story-viewers stack">
      <div className="row between"><b>Keep on your profile</b><button className="linkish" onClick={onClose}>Close</button></div>
      <p className="muted small" style={{ margin: 0 }}>{friendsOnly ? close ? "This story was for close friends, so only they will see it in the highlight." : "This story was for friends, so only friends will see it in the highlight." : "Anyone who can see your profile can see your highlights."}</p>
      {!mine && <p className="muted small">Loading…</p>}
      {!!mine?.length && <div className="row">{mine.map((h) => <button key={h.id} className="chip" disabled={busy} onClick={() => run(() => call(`/api/highlights/${h.id}`, { add: itemKey }, "PATCH"), h.title)}>{h.title}</button>)}</div>}
      <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); run(() => call("/api/highlights", { title, items: [itemKey] }), title.trim()); }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_HIGHLIGHT_TITLE} placeholder="New highlight" aria-label="Name of the new highlight" />
        <button className="btn sm primary" disabled={busy || !title.trim()}>Add</button>
      </form>
      {err && <p className="error">{err}</p>}
    </div>
  );
}
