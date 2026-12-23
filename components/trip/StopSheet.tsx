"use client";
import Link from "next/link";
import { useState } from "react";
import { placeMap } from "@/lib/place";
import { smallPhoto } from "@/lib/photoSize";
import { cleanLink, MAYBE, mapSearch, newTripId, stopFromIdea, STOP_ICONS, STOP_KINDS, STOP_WORDS, type TripData, type TripIdea, type TripOp, type TripStop } from "@/lib/tripPlan";
import Icon from "../Icon";
import PlaceField from "../PlaceField";

export type Where = { id: string; label: string };
const FIND = { do: "things to do", eat: "restaurants", stay: "hotels", travel: "transit" } as const;

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function IdeaRow({ title, about, link, photo, activityId, children }: { title: string; about: string; link?: string; photo?: string; activityId?: string; children: React.ReactNode }) {
  return (
    <li className="tp-idea">
      {photo && <img src={smallPhoto(photo, 160)} alt="" loading="lazy" />}
      <div>
        <b>{title}</b>
        {about && <span className="muted small">{about}</span>}
        {activityId ? <Link prefetch={false} className="linkish small" href={`/activity/${activityId}`}>Details</Link> : link ? <a className="linkish small" href={link} target="_blank" rel="noopener noreferrer">Website ↗︎</a> : null}
      </div>
      {children}
    </li>
  );
}

/** Add a stop, or change one. `stop` is null for a new one. */
export default function StopSheet({ stop, where, days, data, ideas, place, change, onClose, onRemove }: {
  stop: TripStop | null; where: string; days: Where[]; data: TripData; ideas: TripIdea[]; place: string;
  change: (o: TripOp) => boolean; onClose: () => void; onRemove: (s: TripStop) => void;
}) {
  const [v, setV] = useState({
    kind: stop?.kind ?? "do" as TripStop["kind"], time: stop?.time ?? "", cost: stop?.cost != null ? String(stop.cost) : "", link: stop?.link ?? "", note: stop?.note ?? "",
    spot: { name: stop?.title ?? "", address: stop?.address ?? "", unit: stop?.unit ?? "", ...(stop?.activityId ? { activityId: stop.activityId } : {}) },
  });
  const [to, setTo] = useState(where);
  const [swapping, setSwapping] = useState(false);
  const [err, setErr] = useState("");
  const set = (p: Partial<typeof v>) => setV({ ...v, ...p });
  const list = to === MAYBE ? data.maybe : data.days.find((d) => d.id === to)?.stops ?? [];
  const at = stop ? list.findIndex((s) => s.id === stop.id) : -1;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (v.link.trim() && !cleanLink(v.link)) return setErr("That link doesn't look right. Copy it from the page's address bar.");
    const next = { kind: v.kind, title: v.spot.name || v.spot.address, address: v.spot.address, unit: v.spot.unit, activityId: v.spot.activityId, time: v.time, cost: v.cost.trim() === "" ? null : Number(v.cost), link: v.link, note: v.note };
    if (stop) {
      if (!change({ op: "editStop", stopId: stop.id, stop: next })) return;
      if (to !== where && !change({ op: "moveStop", stopId: stop.id, to })) return;
    } else if (!change({ op: "addStop", to, stop: { id: newTripId(), ...next } })) return;
    onClose();
  }
  const pick = (i: TripIdea) => {
    const s = stopFromIdea(i);
    if (change(stop ? { op: "swapStop", stopId: stop.id, stop: s } : { op: "addStop", to, stop: s })) onClose();
  };
  const pickOwn = (s: TripStop) => { if (change(stop ? { op: "swapStop", stopId: stop.id, stop: s } : { op: "moveStop", stopId: s.id, to })) onClose(); };
  const own = where === MAYBE ? [] : data.maybe;
  const options = (own.length > 0 || ideas.length > 0) && (
    <ul className="tp-ideas">
      {own.slice(0, 12).map((s) => <IdeaRow key={s.id} title={s.title} about="From your ideas" link={s.link} activityId={s.activityId}><button type="button" className="btn sm" onClick={() => pickOwn(s)}>{stop ? "Swap" : "Add"}</button></IdeaRow>)}
      {ideas.map((i) => <IdeaRow key={i.key} title={i.title} about={i.about} link={i.link} photo={i.photo} activityId={i.activityId}><button type="button" className="btn sm" onClick={() => pick(i)}>{stop ? "Swap" : "Add"}</button></IdeaRow>)}
    </ul>
  );
  const open = v.spot.activityId ? null : cleanLink(v.link);

  if (swapping) {
    return (
      <Sheet title={`Swap ${stop!.title}`} onClose={onClose}>
        <p className="muted small">It keeps the same spot in your day. What you take off goes to your ideas.</p>
        {options || <p className="muted">No ideas here yet. Add your own under Ideas, or look on the map.</p>}
        <div className="row">
          <a className="btn sm" href={mapSearch(FIND[v.kind], place)} target="_blank" rel="noopener noreferrer">Look on the map ↗︎</a>
          <button type="button" className="btn sm" onClick={() => setSwapping(false)}>Back</button>
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title={stop ? "Change this" : to === MAYBE ? "Add an idea" : "Add to your trip"} onClose={onClose}>
      <form className="tp-form" onSubmit={save}>
        <div className="row" role="group" aria-label="What kind">
          {STOP_KINDS.map((k) => <button type="button" key={k} className={`pill ${v.kind === k ? "on" : ""}`} aria-pressed={v.kind === k} onClick={() => set({ kind: k })}><Icon name={STOP_ICONS[k]} size={16} /> {STOP_WORDS[k]}</button>)}
        </div>
        <PlaceField value={v.spot} onChange={(spot) => set({ spot })} label="What or where" placeholder="A place, an address, anything" required={!v.spot.address} note="Everyone on this trip can see it." />
        <div className="tp-two">
          <div className="field"><label htmlFor="tp-time">Time (optional)</label><input id="tp-time" type="time" value={v.time} onChange={(e) => set({ time: e.target.value })} /></div>
          <div className="field"><label htmlFor="tp-cost">Cost each, $ (optional)</label><input id="tp-cost" value={v.cost} inputMode="decimal" maxLength={9} placeholder="0" onChange={(e) => set({ cost: e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1") })} /></div>
        </div>
        <div className="field"><label htmlFor="tp-day">When</label>
          <select id="tp-day" value={to} onChange={(e) => setTo(e.target.value)}>
            {days.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            <option value={MAYBE}>Ideas, not on a day yet</option>
          </select>
        </div>
        <details open={!!(stop?.link || stop?.note)}>
          <summary>Link and notes</summary>
          <div className="field"><label htmlFor="tp-link">Link</label><input id="tp-link" value={v.link} maxLength={500} inputMode="url" autoCapitalize="none" placeholder="Booking page, menu, tickets" onChange={(e) => { set({ link: e.target.value }); setErr(""); }} /></div>
          <div className="field"><label htmlFor="tp-note">Notes</label><textarea id="tp-note" rows={3} value={v.note} maxLength={500} placeholder="Booked for 8, ask for the patio" onChange={(e) => set({ note: e.target.value })} /></div>
        </details>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn primary block">{stop ? "Save" : "Add it"}</button>
      </form>
      {stop ? (
        <div className="row tp-acts">
          {v.spot.activityId && <Link className="btn sm" href={`/activity/${v.spot.activityId}`}>Details</Link>}
          {open && <a className="btn sm" href={open} target="_blank" rel="noopener noreferrer">Open link ↗︎</a>}
          {(v.spot.address || stop.kind !== "travel") && <a className="btn sm" href={placeMap(v.spot, place)} target="_blank" rel="noopener noreferrer">Map ↗︎</a>}
          {to === where && at > 0 && <button type="button" className="btn sm" onClick={() => change({ op: "nudgeStop", stopId: stop.id, by: -1 })}>Move up</button>}
          {to === where && at >= 0 && at < list.length - 1 && <button type="button" className="btn sm" onClick={() => change({ op: "nudgeStop", stopId: stop.id, by: 1 })}>Move down</button>}
          {where !== MAYBE && <button type="button" className="btn sm" onClick={() => setSwapping(true)}>Swap it</button>}
          <button type="button" className="btn sm" onClick={() => { onRemove(stop); onClose(); }}>Remove</button>
        </div>
      ) : options && <div><h3 className="tp-h3">Or pick one of these</h3>{options}</div>}
    </Sheet>
  );
}
