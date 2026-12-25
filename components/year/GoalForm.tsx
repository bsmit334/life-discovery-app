"use client";
import { useState } from "react";
import { FIRST_LOG, MAX_TITLE, MAX_UNIT, YEAR, goalIn, type GoalKind, type NewGoal } from "@/lib/yearBoardKinds";

const KINDS: { id: GoalKind; name: string; eg: string }[] = [
  { id: "once", name: "Just tick it off", eg: "Run a 5K" },
  { id: "total", name: "Count up", eg: "Read 12 books, save $2,000" },
  { id: "week", name: "Every week", eg: "Work out 3 times a week" },
  { id: "reach", name: "Reach a number", eg: "Bench 100 lb to 185 lb" },
];
const digits = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");

/** A goal and how it's tracked, new or being changed. `alone` hides the choice to keep it private, since nobody else is there. */
export default function GoalForm({ g, isNew, alone, together, busy, onSave, onCancel }: {
  g: NewGoal; isNew?: boolean; alone: boolean; together: boolean; busy: boolean; onSave: (g: NewGoal) => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(g.title);
  const [kind, setKind] = useState<GoalKind>(g.kind ?? "once");
  const [target, setTarget] = useState(g.target === undefined ? "" : String(g.target));
  const [unit, setUnit] = useState(g.unit ?? "");
  const [start, setStart] = useState(g.start === undefined ? "" : String(g.start));
  const [byDay, setByDay] = useState(g.byDay ?? "");
  const [onlyMe, setOnlyMe] = useState(!!g.onlyMe);
  const counted = kind !== "once";
  const ready = title.trim() && (!counted || target) && (kind !== "reach" || start);
  function pick(k: GoalKind) {
    setKind(k);
    const found = goalIn(title);
    if (!target && found?.kind === k) { setTarget(String(found.target)); setUnit(found.unit ?? ""); }
  }
  return (
    <form className="yb-form" onSubmit={(e) => {
      e.preventDefault();
      onSave({ ...g, title, kind, byDay, onlyMe, ...(counted ? { target: Number(target), unit: kind === "week" ? "" : unit } : { target: undefined, unit: "" }), start: kind === "reach" ? Number(start) : undefined });
    }}>
      <label>Goal<input value={title} maxLength={MAX_TITLE} onChange={(e) => setTitle(e.target.value)} /></label>
      <fieldset>
        <legend>How do you want to track it?</legend>
        <div className="yb-kinds">{KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => pick(k.id)}><b>{k.name}</b><span>{k.eg}</span></button>)}</div>
      </fieldset>
      {kind === "week" && <label>Times a week<input value={target} inputMode="numeric" maxLength={2} placeholder="3" onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} /></label>}
      {(kind === "total" || kind === "reach") && (
        <div className="yb-nums">
          {kind === "reach" && <label>Now<input value={start} inputMode="decimal" maxLength={11} placeholder="100" onChange={(e) => setStart(digits(e.target.value))} /></label>}
          <label>{kind === "reach" ? "Going for" : "Count up to"}<input value={target} inputMode="decimal" maxLength={11} placeholder={kind === "reach" ? "185" : "12"} onChange={(e) => setTarget(digits(e.target.value))} /></label>
          <label>Of what?<input value={unit} maxLength={MAX_UNIT} autoCapitalize="none" placeholder={kind === "reach" ? "lb" : "books, km, $"} onChange={(e) => setUnit(e.target.value)} /></label>
        </div>
      )}
      <label>Finish by (optional)<input type="date" value={byDay} min={FIRST_LOG} max={`${YEAR}-12-31`} onChange={(e) => setByDay(e.target.value)} /></label>
      {!alone && !together && <label className="tick"><input type="checkbox" checked={onlyMe} onChange={(e) => setOnlyMe(e.target.checked)} /> <span>Only I can see this one</span></label>}
      <div className="row"><button className="btn primary" disabled={busy || !ready}>{isNew ? "Add goal" : "Save"}</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
