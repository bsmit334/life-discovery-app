"use client";
import { useState } from "react";
import { fromTimeInput, STOP_LABELS, toTimeInput, type NightStop } from "@/lib/nightKinds";
import Icon from "../Icon";

/** Everything whoever made the plan can change about one stop. A locked-in stop only takes a name and a note. */
export default function StopSheet({ stop, custom, settled, first, last, send, onClose }: {
  stop: NightStop; custom: boolean; settled: boolean; first: boolean; last: boolean; send: (data: Record<string, unknown>) => Promise<void>; onClose: () => void;
}) {
  const [label, setLabel] = useState(stop.label);
  const [note, setNote] = useState(stop.note);
  const [time, setTime] = useState(toTimeInput(stop.timeText));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function run(data: Record<string, unknown>) {
    setBusy(true);
    setErr("");
    try {
      await send({ stopId: stop.id, ...data });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal stack" role="dialog" aria-modal="true" aria-label={`Change ${stop.label}`} onClick={(e) => e.stopPropagation()} onSubmit={(e) => {
        e.preventDefault();
        // A time we can't show in the box ("after the game") stays as it is unless a new one is picked.
        run({ action: "edit_stop", ...(custom ? { label, note } : {}), ...(!settled && time !== toTimeInput(stop.timeText) ? { timeText: fromTimeInput(time) } : {}) });
      }}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>Change this stop</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {custom && <div><label htmlFor="sl">Name</label><input id="sl" value={label} maxLength={40} placeholder={STOP_LABELS[stop.kind]} onChange={(e) => setLabel(e.target.value)} /></div>}
        {!settled && <div><label htmlFor="st">Time</label><input id="st" type="time" value={time} onChange={(e) => setTime(e.target.value)} /><p className="muted small" style={{ margin: "6px 0 0" }}>Leave it empty for any time. Stops sort themselves by time.</p></div>}
        {custom && <div><label htmlFor="sn">Note for the group</label><input id="sn" value={note} maxLength={200} placeholder="Booked for 8 under Sam" onChange={(e) => setNote(e.target.value)} /></div>}
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn primary block" disabled={busy}>Save</button>
        {!settled && (
          <div className="row stop-more">
            {!first && <button type="button" className="btn sm" disabled={busy} onClick={() => run({ action: "move_stop", by: -1 })}>Move earlier</button>}
            {!last && <button type="button" className="btn sm" disabled={busy} onClick={() => run({ action: "move_stop", by: 1 })}>Move later</button>}
            <button type="button" className="btn sm" disabled={busy} onClick={() => window.confirm(`Take ${stop.label} off the plan?`) && run({ action: "remove_stop" })}>Remove stop</button>
          </div>
        )}
      </form>
    </div>
  );
}
