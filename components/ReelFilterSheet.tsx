"use client";
import { useState } from "react";
import Icon from "./Icon";
import { filtersToString, forTab, NO_FILTERS, REEL_KINDS, type ReelFilters, type ReelFlag, type ReelKind, type ReelsTab } from "@/lib/reelFilters";
import { POST_TOPICS, type PostTopic } from "@/lib/postTopics";

const toggled = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

/** Choose what the feed shows. Nothing changes until "Show". */
export default function ReelFilterSheet({ value, tab, city, boardCount, busy, onApply, onClose }: {
  value: ReelFilters; tab: ReelsTab; city: string; boardCount: number; busy: boolean; onApply: (f: ReelFilters) => void; onClose: () => void;
}) {
  const [f, setF] = useState(value);
  const flags: { k: ReelFlag; label: string; hint: string; off?: boolean }[] = [
    { k: "board", label: "Like my Life Board", hint: boardCount ? "The same kinds of things you've already saved." : "Save an idea to your Life Board first, then this works.", off: !boardCount && !f.board },
    { k: "doable", label: "Things I can do", hint: "Only posts linked to a place or an idea you can plan." },
    { k: "near", label: `In ${city}`, hint: "Real places in your city." },
    { k: "free", label: "Free", hint: "Costs nothing to try." },
    ...(tab === "reels" ? [{ k: "following" as const, label: "People I follow", hint: "Skip everyone else for now." }] : []),
  ];
  const any = filtersToString(forTab(f, tab)) !== "";
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack rf-sheet" role="dialog" aria-modal="true" aria-label="Filter your feed" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>What do you want to see?</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {tab === "friends" && (
          <div role="group" aria-labelledby="rf-kinds">
            <p className="rf-label" id="rf-kinds">From friends</p>
            <div className="rf-chips">
              {(Object.keys(REEL_KINDS) as ReelKind[]).map((k) => (
                <button key={k} className={`chip ${f.kinds.includes(k) ? "on" : ""}`} aria-pressed={f.kinds.includes(k)} onClick={() => setF({ ...f, kinds: toggled(f.kinds, k) })}>{REEL_KINDS[k]}</button>
              ))}
            </div>
          </div>
        )}
        <div role="group" aria-labelledby="rf-topics">
          <p className="rf-label" id="rf-topics">Topics</p>
          <div className="rf-chips">
            {(Object.keys(POST_TOPICS) as PostTopic[]).map((k) => (
              <button key={k} className={`chip ${f.topics.includes(k) ? "on" : ""}`} aria-pressed={f.topics.includes(k)} onClick={() => setF({ ...f, topics: toggled(f.topics, k) })}>{POST_TOPICS[k]}</button>
            ))}
          </div>
        </div>
        <div role="group" aria-label="More filters" className="rf-rows">
          {flags.map((x) => (
            <label key={x.k} className={`rf-row ${x.off ? "off" : ""}`}>
              <span><b>{x.label}</b><span className="muted small">{x.hint}</span></span>
              <input type="checkbox" role="switch" checked={f[x.k]} disabled={x.off} onChange={(e) => setF({ ...f, [x.k]: e.target.checked })} />
            </label>
          ))}
        </div>
        <div className="rf-foot">
          <button className="btn" disabled={!any || busy} onClick={() => setF(NO_FILTERS)}>Clear</button>
          <button className="btn primary" disabled={busy} onClick={() => onApply(f)}>{busy ? "Loading..." : any ? "Show these" : "Show everything"}</button>
        </div>
      </div>
    </div>
  );
}
