"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Idea } from "@/lib/occasionIdeas";
import { call } from "@/lib/client";
import { inviteTo } from "@/lib/inviteTo";
import { fromTimeInput } from "@/lib/nightKinds";
import type { Invitees } from "@/lib/textInvite";
import Icon from "../Icon";
import WhoPicker, { NOBODY, whoCount, whoLabel } from "../invite/WhoPicker";

/** Turns the picks into a plan friends can vote on. */
export default function PlanSheet({ occasion, date: start, today, budget, picks, onDrop, onClose }: {
  occasion: { id: string; name: string }; date?: string; today: string; budget?: string; picks: Idea[]; onDrop: (x: Idea) => void; onClose: () => void;
}) {
  const router = useRouter();
  const [date, setDate] = useState(start ?? "");
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [who, setWho] = useState<Invitees>(NOBODY);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function make() {
    setBusy(true);
    setErr("");
    try {
      const p = await call<{ id: string }>("/api/plans/occasion", { occasion: occasion.id, date, title, time: fromTimeInput(time), budget, picks: picks.map((x) => ({ kind: x.kind, id: x.id, stop: x.stop })) });
      router.push(await inviteTo(p.id, who));
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack oc-sheet" role="dialog" aria-modal="true" aria-label="Make the plan" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>Make the plan</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {picks.length > 0 ? (
          <ul className="oc-picked">{picks.map((x) => <li key={`${x.kind}:${x.id}`}><span className="ellipsis">{x.title}</span><button type="button" className="linkish small" onClick={() => onDrop(x)}>Remove</button></li>)}</ul>
        ) : <p className="muted small" style={{ margin: 0 }}>No places yet. You can add them on the plan, or your own address if you&apos;re hosting.</p>}
        <div><label htmlFor="ops-n">Name it</label><input id="ops-n" value={title} maxLength={120} placeholder={occasion.name} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="oc-two">
          <div><label htmlFor="ops-d">Day</label><input id="ops-d" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div><label htmlFor="ops-t">Start time (optional)</label><input id="ops-t" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
        </div>
        <div>
          <b>Who&apos;s coming?</b>
          <p className="muted small" style={{ margin: "2px 0 8px" }}>They can vote on the places. You also get a link to send anyone else.</p>
          <WhoPicker value={who} onChange={setWho} />
        </div>
        {err && <p className="error" role="alert">{err}</p>}
        <button type="button" className="btn primary block" disabled={busy || !date} onClick={make}>{busy ? "Making it..." : !date ? "Pick a day first" : whoCount(who) ? `Make it and invite ${whoLabel(who)}` : "Make the plan"}</button>
      </div>
    </div>
  );
}
