"use client";
// One of your goals, or something to do together: add progress, see how it's going, and change it.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { call } from "@/lib/client";
import { cityToday } from "@/lib/dates";
import { FIRST_LOG, MAX_NOTE, dayWords, firstName, goalLine, paceLine, progress, withUnit, type NewGoal, type YearGoal, type YearLog, type YearPerson } from "@/lib/yearBoardKinds";
import Icon from "../Icon";
import GoalChart from "./GoalChart";
import GoalForm from "./GoalForm";

export default function GoalSheet({ g, me, people, alone, busy, onLog, onUnlog, onChange, onRemove, onPlan, onClose }: {
  g: YearGoal; me: string; people: Map<string, YearPerson>; alone: boolean; busy: boolean;
  onLog: (g: YearGoal, log: { amount: number; day: string; note: string }) => Promise<boolean>; onUnlog: (g: YearGoal, log: string) => Promise<boolean>;
  onChange: (g: YearGoal, patch: Omit<NewGoal, "target"> & { target: number | null } | { done: boolean }) => Promise<boolean>; onRemove: (g: YearGoal) => void; onPlan: (g: YearGoal) => void; onClose: () => void;
}) {
  const today = cityToday(), counted = g.kind !== "once";
  const [logs, setLogs] = useState<YearLog[] | null>(counted ? null : []);
  const [err, setErr] = useState("");
  const [amount, setAmount] = useState(g.kind === "reach" ? "" : "1");
  const [day, setDay] = useState(today);
  const [note, setNote] = useState("");
  const [edit, setEdit] = useState(false);
  const [sure, setSure] = useState(false);
  const [all, setAll] = useState(false);
  const load = useCallback(async () => {
    try { setLogs((await call<{ logs: YearLog[] }>(`/api/year-boards/goals/${g.id}`, undefined, "GET")).logs); setErr(""); } catch (e) { setErr((e as Error).message); }
  }, [g.id]);
  useEffect(() => { if (counted) load(); }, [counted, load]);
  const ask = g.kind === "week" ? "How many times?" : g.kind === "reach" ? `Where are you now?${g.unit ? ` (${g.unit})` : ""}` : g.unit === "$" ? "How much? ($)" : `How many${g.unit ? ` ${g.unit}` : ""}?`;
  const line = goalLine(g), pace = paceLine(g, today);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack yb-goal-sheet" role="dialog" aria-modal="true" aria-label={g.title} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap", alignItems: "start" }}><h2 style={{ margin: 0 }}>{edit ? "Change this goal" : g.title}</h2><button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button></div>
        {edit ? (
          <GoalForm g={g} alone={alone} together={g.together} busy={busy} onCancel={() => setEdit(false)}
            onSave={async (n) => { if (await onChange(g, { title: n.title, kind: n.kind, target: n.target ?? null, unit: n.unit, start: n.start, byDay: n.byDay, onlyMe: n.onlyMe })) { setEdit(false); if (n.kind !== "once") load(); } }} />
        ) : (
          <>
            {counted && (
              <div>
                <p className="yb-now">{line}</p>
                <div className="yb-bar" aria-hidden="true"><i style={{ width: `${progress(g) * 100}%` }} /></div>
              </div>
            )}
            {(pace || g.doneOn || (g.onlyMe && !alone)) && <p className="yb-pace">{[g.doneOn && `Done ${dayWords(g.doneOn)}`, pace, g.onlyMe && !alone && "Only you can see this"].filter(Boolean).join(". ")}</p>}
            {counted && (
              <form className="yb-log" onSubmit={async (e) => { e.preventDefault(); if (await onLog(g, { amount: Number(amount), day, note })) { setNote(""); setDay(today); if (g.kind === "reach") setAmount(""); load(); } }}>
                <div className="yb-nums">
                  <label>{ask}<input value={amount} inputMode={g.kind === "week" ? "numeric" : "decimal"} maxLength={11} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} /></label>
                  <label>When?<input type="date" value={day} min={FIRST_LOG} max={today} onChange={(e) => setDay(e.target.value)} /></label>
                </div>
                <input value={note} maxLength={MAX_NOTE} placeholder="Add a note (optional)" aria-label="Note (optional)" onChange={(e) => setNote(e.target.value)} />
                <button className="btn primary block" disabled={busy || !amount || !day}>{g.kind === "reach" ? "Update" : "Add progress"}</button>
              </form>
            )}
            {err && <p className="error small" role="alert">{err}</p>}
            {logs && logs.length > 0 && (
              <>
                <GoalChart g={g} logs={logs} today={today} />
                <ul className="yb-logs">
                  {(all ? logs : logs.slice(0, 5)).map((l) => (
                    <li key={l.id}>
                      <span><b>{g.kind === "reach" ? withUnit(l.amount, g.unit) : g.kind === "week" ? (l.amount === 1 ? "Once" : `${l.amount} times`) : `+${withUnit(l.amount, g.unit === "$" ? "$" : "")}`}</b> <small>{dayWords(l.day, { weekday: "short", month: "short", day: "numeric" })}{g.together ? `, ${l.userId === me ? "you" : firstName(people.get(l.userId)?.name ?? "someone")}` : ""}</small>{l.note && <em>{l.note}</em>}</span>
                      {l.userId === me && <button type="button" className="icon-btn" aria-label={`Take back ${withUnit(l.amount, g.unit)} on ${dayWords(l.day)}`} disabled={busy} onClick={async () => { if (await onUnlog(g, l.id)) load(); }}><Icon name="trash" size={16} /></button>}
                    </li>
                  ))}
                </ul>
                {!all && logs.length > 5 && <button type="button" className="btn sm" onClick={() => setAll(true)}>See all {logs.length}</button>}
                {!g.together && !alone && !g.onlyMe && <p className="muted small">Friends see where you are now. Only you see this list and your notes.</p>}
              </>
            )}
            <div className="yb-more-acts">
              {g.kind !== "week" && <button type="button" className="btn" disabled={busy} onClick={async () => { if (await onChange(g, { done: !g.doneOn }) && !g.doneOn) onClose(); }}>{g.doneOn ? "Not done after all" : "Mark as done"}</button>}
              {!g.doneOn && <button type="button" className="btn" onClick={() => onPlan(g)}><Icon name="calendar" size={16} /> Make a plan</button>}
              {g.activity && <Link className="btn" href={`/activity/${g.activity.id}`}>See it on Lively</Link>}
              <button type="button" className="btn" onClick={() => setEdit(true)}><Icon name="edit" size={16} /> Change</button>
              <button type="button" className={`btn ${sure ? "danger" : ""}`} disabled={busy} onClick={() => (sure ? onRemove(g) : setSure(true))}>{sure ? "Remove it and its progress" : "Remove"}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
