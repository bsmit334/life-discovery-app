"use client";
import { useState } from "react";
import { NO_SPOT, type OwnSpot } from "@/lib/ownPlace";
import Icon from "../Icon";
import PlaceFields from "../PlaceFields";

/** Type in or change a spot of your own. Who sees the address: lib/planSpots.ts. */
export function OwnSpotForm({ initial = NO_SPOT, addressOn, cta, onSave, onCancel }: { initial?: OwnSpot; addressOn: boolean; cta: string; onSave: (s: OwnSpot) => Promise<void> | void; onCancel: () => void }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <form className="stack" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      setErr("");
      try {
        await onSave({ ...v, title: v.title.trim(), address: v.address.trim() });
      } catch (x) {
        setErr((x as Error).message);
      }
      setBusy(false);
    }}>
      <PlaceFields value={v} onChange={setV} addressOn={addressOn} publicHint="Everyone in the plan sees the address. People with only the invite link don't." homeHint="Only you, whoever made the plan, friends you invited and people you say yes to see the address. It's deleted a week after." />
      {err && <p className="error" role="alert">{err}</p>}
      <div className="row">
        <button className="btn primary" disabled={busy || !(v.title.trim() || v.address.trim())}>{busy ? "Saving..." : cta}</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function OwnSpotSheet(p: { title: string; initial?: OwnSpot; addressOn: boolean; cta: string; onSave: (s: OwnSpot) => Promise<void> | void; onClose: () => void }) {
  return (
    <div className="modal-back" onClick={p.onClose}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label={p.title} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{p.title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={p.onClose}><Icon name="x" size={18} /></button>
        </div>
        <OwnSpotForm initial={p.initial} addressOn={p.addressOn} cta={p.cta} onSave={p.onSave} onCancel={p.onClose} />
      </div>
    </div>
  );
}
