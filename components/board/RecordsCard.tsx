"use client";
// Personal records on the Life Board: each one's best, its history, and a box to add today's.
import { useState } from "react";
import Icon from "../Icon";
import { fmtDate } from "./media";
import { cityToday } from "@/lib/dates";
import { newPieceRow } from "@/lib/boardPieces";
import { RECORD_IDEAS, RECORD_TYPES, addResult, bestOf, readRecord, sayRecord, type RecordItem, type RecordType, type Records } from "@/lib/records";

const HINT: Record<RecordType, string> = { weight: "Weight", reps: "Reps", fast: "Time, like 24:30", long: "Time, like 1:30", far: "Distance" };
const when = (d: string) => fmtDate(d, { month: "short", day: "numeric", year: "numeric" });

export default function RecordsCard({ r, onChange, onEdit }: { r: Records; onChange: (r: Records) => void; onEdit: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const swap = (x: RecordItem) => onChange({ ...r, items: r.items.map((y) => (y.id === x.id ? x : y)) });
  if (!r.items.length) return <><p className="pc-sub">Add a lift, a run or anything you want to get better at.</p><button className="chip" onClick={onEdit}><Icon name="plus" size={12} /> Add records</button></>;
  return (
    <>
      <ul className="pr-list">
        {r.items.map((i) => {
          const best = bestOf(i), on = open === i.id;
          return (
            <li key={i.id}>
              <button type="button" className="pr-row" aria-expanded={on} onClick={() => { setOpen(on ? null : i.id); setSaid(""); }}>
                <span><b>{i.name}</b><small>{best ? when(best.at) : "Nothing yet, tap to add"}</small></span>
                {best && <strong>{sayRecord(i, best)}</strong>}
              </button>
              {on && <History i={i} said={said} onAdd={(value, reps, at) => { const x = addResult(i, { at, value, reps }); swap(x.item); setSaid(x.record && i.log.length ? "New personal record" : "Added"); }} onRemove={(k) => { swap({ ...i, log: i.log.filter((_, j) => j !== k) }); setSaid("Removed"); }} />}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function History({ i, said, onAdd, onRemove }: { i: RecordItem; said: string; onAdd: (value: number, reps: number | null, at: string) => void; onRemove: (index: number) => void }) {
  const today = cityToday();
  const [v, setV] = useState("");
  const [reps, setReps] = useState("");
  const [at, setAt] = useState(today);
  const [err, setErr] = useState("");
  const pts = i.log.slice(-30).map((e) => e.value);
  const lo = Math.min(...pts), hi = Math.max(...pts);
  // Up is always better, so a faster time climbs too.
  const y = (x: number) => { const p = (x - lo) / (hi - lo || 1); return 38 - (RECORD_TYPES[i.type].lower ? 1 - p : p) * 36; };
  const best = bestOf(i);
  return (
    <div className="pr-open">
      {pts.length > 1 && hi > lo && <svg className="pc-spark" viewBox="0 0 200 40" preserveAspectRatio="none" role="img" aria-label={`${i.name}, ${i.log.length} results, best ${sayRecord(i, best!)}`}><polyline points={pts.map((p, k) => `${(k / (pts.length - 1)) * 200},${y(p)}`).join(" ")} /></svg>}
      <form className="pr-add" onSubmit={(e) => {
        e.preventDefault();
        const value = readRecord(i.type, v);
        if (value === null) return setErr(RECORD_TYPES[i.type].time ? "Write the time like 24:30." : "Write it as a number.");
        const n = Number(reps);
        if (reps.trim() && !(Number.isInteger(n) && n > 0 && n <= 1000)) return setErr("Write the reps as a whole number.");
        if (!at || at > today) return setErr("Pick today or an earlier day.");
        onAdd(value, reps.trim() ? n : null, at);
        setV(""); setReps(""); setErr("");
      }}>
        <input value={v} inputMode={RECORD_TYPES[i.type].time ? "text" : "decimal"} onChange={(e) => setV(e.target.value)} placeholder={i.type === "weight" || i.type === "far" ? `${HINT[i.type]} (${i.unit})` : HINT[i.type]} aria-label={`${HINT[i.type]} for ${i.name}`} />
        {i.type === "weight" && <input value={reps} inputMode="numeric" onChange={(e) => setReps(e.target.value)} placeholder="Reps" aria-label="Reps (optional)" />}
        <input type="date" value={at} max={today} onChange={(e) => setAt(e.target.value)} aria-label="Date" />
        <button className="chip" disabled={!v.trim()}>Add</button>
      </form>
      {(err || said) && <p className="pc-sub" role={err ? "alert" : "status"}>{err || said}</p>}
      {i.log.length > 0 && (
        <ul className="pr-log">
          {i.log.map((e, k) => ({ e, k })).reverse().slice(0, 12).map(({ e, k }) => (
            <li key={k}><span>{when(e.at)}</span><b>{sayRecord(i, e)}{e === best && <em>Best</em>}</b><button type="button" className="icon-btn" aria-label={`Remove ${sayRecord(i, e)} on ${when(e.at)}`} onClick={() => onRemove(k)}><Icon name="x" size={12} /></button></li>
          ))}
        </ul>
      )}
    </div>
  );
}


export type RecordsDraft = Records & { /** Typed but not added yet. */ next?: { name: string; type: RecordType } };
export function withNext({ next, ...r }: RecordsDraft): Records {
  const name = next?.name.trim();
  return name ? withRecord(r, name, next!.type) : r;
}
const withRecord = (r: Records, name: string, type: RecordType): Records => ({ ...r, items: [...r.items, { id: newPieceRow(), name, type, unit: type === "weight" ? r.items.find((i) => i.type === "weight")?.unit ?? "lb" : RECORD_TYPES[type].units[0], log: [] }] });

/** Choosing what to keep records of, in the add and edit sheet. */
export function RecordsForm({ r, set }: { r: RecordsDraft; set: (p: Partial<RecordsDraft>) => void }) {
  const { name, type } = r.next ?? { name: "", type: "weight" as RecordType };
  const addNext = () => set({ items: withNext(r).items, next: { name: "", type } });
  const setItem = (id: string, p: Partial<RecordItem>) => set({ items: r.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const ideas = RECORD_IDEAS.filter((x) => !r.items.some((i) => i.name.toLowerCase() === x.name.toLowerCase()));
  return (
    <>
      <div className="field"><label htmlFor="ps-prt">Name</label><input id="ps-prt" maxLength={80} value={r.title} onChange={(e) => set({ title: e.target.value })} /></div>
      {r.items.length > 0 && (
        <div className="field"><label>Keeping track of</label>
          <div className="pc-rows">
            {r.items.map((i) => (
              <div key={i.id} className="pc-row">
                <input value={i.name} maxLength={80} aria-label="Name" onChange={(e) => setItem(i.id, { name: e.target.value })} />
                {/* The unit is a label, not a conversion, so it's fixed once there are results in it. */}
                {RECORD_TYPES[i.type].units.length > 1 && !i.log.length ? <select className="pr-unit" aria-label={`Unit for ${i.name}`} value={i.unit} onChange={(e) => setItem(i.id, { unit: e.target.value })}>{RECORD_TYPES[i.type].units.map((u) => <option key={u}>{u}</option>)}</select> : <small className="muted">{RECORD_TYPES[i.type].time ? RECORD_TYPES[i.type].label.toLowerCase() : i.unit}</small>}
                <button type="button" className="icon-btn" aria-label={`Remove ${i.name}`} onClick={() => { if (!i.log.length || confirm(`Remove ${i.name} and its ${i.log.length} ${i.log.length === 1 ? "result" : "results"}?`)) set({ items: r.items.filter((x) => x.id !== i.id) }); }}><Icon name="x" size={14} /></button>
              </div>
            ))}
          </div>
        </div>
      )}
      {ideas.length > 0 && <div className="field"><label>Quick add</label><div className="pills ps-wrap">{ideas.map((x) => <button key={x.name} type="button" className="pill" onClick={() => set({ items: withRecord(r, x.name, x.type).items })}>{x.name}</button>)}</div></div>}
      <div className="field"><label htmlFor="ps-prn">Something else</label>
        <div className="pc-row pr-other">
          <input id="ps-prn" value={name} maxLength={80} placeholder="e.g. Hack squat" onChange={(e) => set({ next: { name: e.target.value, type } })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addNext(); } }} />
          <select className="pr-unit" aria-label="What counts as a record" value={type} onChange={(e) => set({ next: { name, type: e.target.value as RecordType } })}>{(Object.keys(RECORD_TYPES) as RecordType[]).map((t) => <option key={t} value={t}>{RECORD_TYPES[t].label}</option>)}</select>
          <button type="button" className="btn sm" disabled={!name.trim()} onClick={addNext}>Add</button>
        </div>
      </div>
      <p className="muted small">Add your numbers from the card once it&apos;s on your board. Only you see them, unless you share the piece on a board you edit with friends.</p>
    </>
  );
}
