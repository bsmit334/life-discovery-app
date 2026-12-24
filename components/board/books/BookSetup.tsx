"use client";
// Starting a workout plan, a cookbook or a list of your own: pick one to start from and it opens, ready to change.
import { useEffect, useState } from "react";
import Icon from "../../Icon";
import { pageVars } from "../JournalSetup";
import { call } from "@/lib/client";
import type { BookKind, Look } from "@/lib/bookKinds";
import { COOKBOOK_KITS } from "@/lib/cookbookKinds";
import { COLLECTION_KITS } from "@/lib/collectionKinds";
import { cleanWorkoutPlan, readPlan, spread } from "@/lib/workoutKinds";
import { LIVELY_PLANS, PLAN_KITS, knowMove, planFromLively, planFromOwn } from "@/lib/workoutKits";
import { ownFacts, type OwnGuide } from "@/lib/ownKinds";

const TITLES: Record<BookKind, string> = { workout: "Make a workout plan", cookbook: "Start a cookbook", collection: "Make your own list" };
export default function BookSetup({ kind, together, onSave, onClose }: { kind: BookKind; together: boolean; onSave: (data: unknown, shared: boolean) => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [shared, setShared] = useState(false);
  const [way, setWay] = useState<"" | "lively" | "mine" | "paste">(""), [typed, setTyped] = useState(""), [own, setOwn] = useState<OwnGuide<"program">[]>([]);
  useEffect(() => { if (kind === "workout") call<{ guides: OwnGuide<"program">[] }>("/api/own-guides?kind=program", undefined, "GET").then((r) => setOwn(r.guides)).catch(() => {}); }, [kind]);
  async function make(data: unknown) {
    setBusy(true);
    setError("");
    try { await onSave(data, shared); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const tile = (id: string, label: string, hint: string, look: Pick<Look, "color" | "font">, go: () => void) => (
    <button key={id} disabled={busy} onClick={go}><span className="js-mini" style={pageVars(look)}><b>{label}</b></span><small>{hint}</small></button>
  );
  const read = way === "paste" ? readPlan(typed, knowMove) : [];
  return (
    <div className="modal-back" onClick={() => !busy && onClose()}>
      <div className="modal stack ps-sheet" role="dialog" aria-modal="true" aria-label={TITLES[kind]} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{TITLES[kind]}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {kind === "workout" && !way && (
          <>
            <div className="js-kits">{PLAN_KITS.map((k) => tile(k.id, k.label, k.hint, { color: k.color, font: "clean" }, () => make({ ...k.make(), look: { color: k.color === "#fbfaf6" ? null : k.color, font: "clean", cover: null } })))}</div>
            <div className="ps-kinds">
              <button onClick={() => setWay("paste")}><span><Icon name="note" size={18} /></span><b>Paste one you have</b><small>From your notes, a coach or a chat</small></button>
              <button onClick={() => setWay("lively")}><span><Icon name="spark" size={18} /></span><b>From Lively's programs</b><small>Pick one and make it yours</small></button>
              {own.length > 0 && <button onClick={() => setWay("mine")}><span><Icon name="trend" size={18} /></span><b>From a fitness plan I wrote</b><small>Copies it. The first one stays</small></button>}
            </div>
          </>
        )}
        {way === "lively" && <div className="ps-own">{LIVELY_PLANS.map((p) => <button key={p.id} disabled={busy} onClick={() => make(planFromLively(p))}><span><Icon name="weights" size={18} /></span><span><b>{p.title}</b><small>{p.days} days a week · {p.minutes}</small></span></button>)}</div>}
        {way === "mine" && <div className="ps-own">{own.map((g) => <button key={g.id} disabled={busy} onClick={() => make(planFromOwn(g.title, g.data))}><span><Icon name="weights" size={18} /></span><span><b>{g.title}</b><small>{ownFacts(g.data).join(" · ")}</small></span></button>)}</div>}
        {way === "paste" && (
          <>
            <div className="field"><label htmlFor="bs-p">Your workouts</label><textarea id="bs-p" rows={9} autoFocus value={typed} maxLength={12000} onChange={(e) => setTyped(e.target.value)} placeholder={"Push day\nBench press 3x8\nShoulder press 3x10-12\nPlank 3x30s\n\nPull day\nLat pulldown 3x10"} /></div>
            <p className="muted small" style={{ margin: 0 }}>{read.length ? `We found ${read.map((w) => `${w.name} (${w.moves.length} ${w.moves.length === 1 ? "move" : "moves"})`).join(", ")}. You can fix anything after.` : "Put each workout's name on its own line, with its moves under it."}</p>
            <button className="btn primary" disabled={busy || !read.length} onClick={() => make(cleanWorkoutPlan({ title: "My workout plan", workouts: read.map((w, k) => ({ ...w, color: PLAN_COLOURS[k % PLAN_COLOURS.length] })), days: spread(read.map((w) => w.id)) }))}>{busy ? "Making it..." : "Make this plan"}</button>
          </>
        )}
        {way && <button className="btn sm" style={{ alignSelf: "flex-start" }} onClick={() => setWay("")}>Back</button>}
        {kind === "cookbook" && <div className="js-kits">{COOKBOOK_KITS.map((k) => tile(k.id, k.label, k.hint, k.book.look, () => make(k.id === "blank" ? { ...k.book, title: "My cookbook" } : k.book)))}</div>}
        {kind === "collection" && <div className="js-kits">{COLLECTION_KITS.map((k) => tile(k.id, k.label, k.hint, k.collection.look, () => make(k.id === "blank" ? { ...k.collection, title: "My list" } : k.collection)))}</div>}
        {!way && <p className="muted small" style={{ margin: 0 }}><Icon name="lock" size={12} /> Pick one to start from, then change anything. {together ? "Only you see it, unless you tick the box below." : "Only you can open it."}</p>}
        {together && <label className="tick"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} /> <span>Let the friends editing this board see and change it</span></label>}
        {error && <p className="small" role="alert" style={{ color: "var(--bad)" }}>{error}</p>}
      </div>
    </div>
  );
}
const PLAN_COLOURS = ["#c5dc58", "#f0b978", "#8ab6e8", "#c9a4e4", "#e58f7b", "#7cc48f", "#f4d978"];
