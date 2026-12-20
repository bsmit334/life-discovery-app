"use client";
import { useState } from "react";
import ReflectionForm from "./ReflectionForm";
import Img from "./Img";
import FirstCardMaker from "./FirstCardMaker";
import { defaultLabel } from "@/lib/firstLabel";
import type { Media, Reflection } from "@/lib/types";

type Row = Reflection & { title: string; media?: Media };

export default function Journey({ reflections }: { reflections: Row[] }) {
  const [logging, setLogging] = useState(false);
  const [title, setTitle] = useState("");
  const [card, setCard] = useState<Row | null>(null);
  return (
    <div className="stack">
      <div className="center"><button className="btn primary" onClick={() => setLogging(true)}>+ Log something you did</button></div>
      {reflections.length === 0 && (
        <p className="muted center" style={{ padding: "24px 0" }}>Your journey starts with one first. When you try something from your Life Board, tap <b>I tried it</b> and it lands here. No streaks, no pressure.</p>
      )}
      {reflections.map((r) => (
        <div key={r.id} className="list-row" style={{ borderBottom: "1px solid var(--line)", alignItems: "flex-start" }}>
          {r.media ? <div style={{ width: 72, flexShrink: 0, borderRadius: 14, overflow: "hidden" }}><Img media={r.media} /></div> : <div className="thumb" style={{ width: 72, height: 72, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28 }}></div>}
          <div style={{ flex: 1 }}>
            <div className="row between"><b>{r.title}</b><span className="muted small">{new Date(r.createdAt).toLocaleDateString()}</span></div>
            <div style={{ color: "var(--accent)", letterSpacing: 2 }}>{"★".repeat(r.enjoyment)}<span style={{ color: "var(--soft-2)" }}>{"★".repeat(5 - r.enjoyment)}</span>{r.wouldDoAgain && <span className="muted small" style={{ letterSpacing: 0 }}> · would do again</span>}</div>
            {r.text && <p style={{ margin: "6px 0 0" }}>{r.text}</p>}
            <button className="linkish small" style={{ marginTop: 6 }} onClick={() => setCard(r)}>Make a "My first" card</button>
          </div>
        </div>
      ))}
      {card && (
        <div className="modal-back" onClick={() => setCard(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <FirstCardMaker label={defaultLabel(card.title)} activityId={card.activityId} onClose={() => setCard(null)} />
          </div>
        </div>
      )}
      {logging && (
        <div className="modal-back" onClick={() => setLogging(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Log a first</h2>
            <div className="field"><label htmlFor="what">What did you do?</label><input id="what" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Went to my first open mic" /></div>
            <ReflectionForm title={title} onDone={() => window.location.reload()} />
          </div>
        </div>
      )}
    </div>
  );
}
