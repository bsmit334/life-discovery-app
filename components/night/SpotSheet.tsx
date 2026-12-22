"use client";
import { useEffect, useState } from "react";
import type { NightStop, SpotIdea } from "@/lib/nightKinds";
import Icon from "../Icon";
import Img from "../Img";

type Picks = { saved: SpotIdea[]; ideas: SpotIdea[]; results: SpotIdea[] };
export type Added = { activityId: string } | { eventId: string } | { title: string };

/** Add a spot to one stop: your saves, more ideas nearby, a search, or somewhere of your own. */
export default function SpotSheet({ planId, stop, onAdd, onClose }: { planId: string; stop: NightStop; onAdd: (a: Added) => Promise<void>; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [data, setData] = useState<Picks | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const text = q.trim();
  useEffect(() => {
    let old = false;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/plans/${planId}/night?stop=${stop.id}&q=${encodeURIComponent(text)}`);
        const j = await r.json();
        if (old) return;
        if (r.ok) { setData(j); setErr(""); } else setErr(j.error || "Couldn't load spots.");
      } catch {
        if (!old) setErr("Couldn't load spots. Check your connection.");
      }
    }, text ? 300 : 0);
    return () => { old = true; clearTimeout(t); };
  }, [text, planId, stop.id]);

  async function add(a: Added) {
    setBusy(true);
    setErr("");
    try {
      await onAdd(a);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  const list = (title: string, items: SpotIdea[]) => items.length > 0 && (
    <div>
      <h3 className="muted small" style={{ margin: "4px 0" }}>{title}</h3>
      {items.map((i) => (
        <button type="button" key={i.id} className="night-find" disabled={busy} onClick={() => add(i.kind === "event" ? { eventId: i.id } : { activityId: i.id })}>
          <span className="night-photo">{i.media && <Img media={i.media} />}</span>
          <span><b className="ellipsis">{i.title}</b><span className="muted small ellipsis">{[i.sub, i.near].filter(Boolean).join(" · ")}</span></span>
          <Icon name="plus" size={18} />
        </button>
      ))}
    </div>
  );
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack night-sheet" role="dialog" aria-modal="true" aria-label={`Add a spot: ${stop.label}`} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>Add a spot</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <input type="search" value={q} maxLength={60} placeholder="Search, or type your own (Sam's place)" aria-label="Search for a spot" onChange={(e) => setQ(e.target.value)} />
        {err && <p className="error" role="alert">{err}</p>}
        {!data && !err && <p className="muted small">Finding spots...</p>}
        {text && <button type="button" className="btn block" disabled={busy} onClick={() => add({ title: text })}>Add "{text}" as our own spot</button>}
        {data && (text ? list("Places and events", data.results) : <>{list("On your Life Board", data.saved)}{list("More ideas nearby", data.ideas)}</>)}
      </div>
    </div>
  );
}
