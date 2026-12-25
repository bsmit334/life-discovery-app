"use client";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { MAX_TITLE, goalIn, nice, withUnit, type NewGoal, type YearPick } from "@/lib/yearBoardKinds";
import Icon from "../Icon";
import GoalForm from "./GoalForm";

/** One line to type in, with ideas under it while the list is short. */
export default function AddGoal({ placeholder, ideas, have, busy, alone, together = false, onAdd, children }: {
  placeholder: string; ideas: NewGoal[]; /** Titles already there. */ have: string[]; busy: boolean; alone: boolean; together?: boolean; onAdd: (goals: NewGoal[]) => Promise<boolean>; children?: React.ReactNode;
}) {
  const [text, setText] = useState("");
  const [plain, setPlain] = useState(false); // "Read 12 books", but not counted
  const [picking, setPicking] = useState(false);
  const [setup, setSetup] = useState(false);
  const found = goalIn(text);
  const taken = new Set(have.map((t) => t.toLowerCase()));
  const left = have.length < 3 ? ideas.filter((i) => !taken.has(i.title.toLowerCase())).slice(0, 5) : [];
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    if (await onAdd([{ title: text, ...(plain ? {} : found) }])) { setText(""); setPlain(false); }
  }
  return (
    <div className="yb-add">
      <form onSubmit={add}>
        <input value={text} maxLength={MAX_TITLE} placeholder={placeholder} aria-label={placeholder} enterKeyHint="done" onChange={(e) => setText(e.target.value)} />
        <button className="yb-plus" aria-label="Add" disabled={busy || !text.trim()}><Icon name="plus" size={20} /></button>
      </form>
      {text.trim() && (
        <div className="yb-how">
          {found && <label className="yb-count-it"><input type="checkbox" checked={!plain} onChange={(e) => setPlain(!e.target.checked)} /> {found.kind === "week" ? `Track ${nice(found.target!)} a week` : `Count up to ${withUnit(found.target!, found.unit ?? "")}`}</label>}
          <button type="button" className="yb-chip" onClick={() => setSetup(true)}>Choose how to track it</button>
        </div>
      )}
      <div className="yb-ideas">
        {left.map((i) => <button key={i.title} type="button" disabled={busy} onClick={() => onAdd([i])}><Icon name="plus" size={12} /> {i.title}</button>)}
        <button type="button" onClick={() => setPicking(true)}><Icon name="compass" size={14} /> Pick from Lively</button>
        {children}
      </div>
      {setup && (
        <div className="modal-back" onClick={() => setSetup(false)}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-label="New goal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: 0 }}>New goal</h2>
            <GoalForm isNew g={{ title: text, ...(plain ? {} : found) }} alone={alone} together={together} busy={busy} onCancel={() => setSetup(false)} onSave={async (g) => { if (await onAdd([g])) { setText(""); setPlain(false); setSetup(false); } }} />
          </div>
        </div>
      )}
      {picking && <Picks have={taken} busy={busy} onAdd={onAdd} onClose={() => setPicking(false)} />}
    </div>
  );
}

function Picks({ have, busy, onAdd, onClose }: { have: Set<string>; busy: boolean; onAdd: (goals: NewGoal[]) => Promise<boolean>; onClose: () => void }) {
  const [picks, setPicks] = useState<YearPick[] | null>(null);
  const [on, setOn] = useState<string[]>([]);
  const [err, setErr] = useState("");
  useEffect(() => { call<{ picks: YearPick[] }>("/api/year-boards/picks", undefined, "GET").then((r) => setPicks(r.picks), (e) => setErr((e as Error).message)); }, []);
  const open = picks?.filter((p) => !have.has(p.title.toLowerCase())) ?? [];
  const part = (title: string, list: YearPick[]) => list.length > 0 && (
    <>
      <h3>{title}</h3>
      <div className="yb-picks">
        {list.map((p) => (
          <button key={p.activityId} type="button" aria-pressed={on.includes(p.activityId)} onClick={() => setOn((o) => (o.includes(p.activityId) ? o.filter((x) => x !== p.activityId) : [...o, p.activityId]))}>
            {p.image ? <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i />}
            <span>{p.title}</span>
            {on.includes(p.activityId) && <em><Icon name="check" size={14} /></em>}
          </button>
        ))}
      </div>
    </>
  );
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal yb-pick-sheet" role="dialog" aria-modal="true" aria-label="Pick from Lively" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>Pick from Lively</h2><button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button></div>
        <div className="yb-pick-list">
          {err ? <p className="error" role="alert">{err}</p> : !picks ? <p className="muted">Loading...</p> : <>{part("You saved these", open.filter((p) => p.saved))}{part("Ideas for you", open.filter((p) => !p.saved))}</>}
        </div>
        <button className="btn primary block" disabled={busy || !on.length} onClick={async () => { if (await onAdd(open.filter((p) => on.includes(p.activityId)).map((p) => ({ title: p.title, activityId: p.activityId })))) onClose(); }}>{on.length ? `Add ${on.length}` : "Tap the ones you want"}</button>
      </div>
    </div>
  );
}
