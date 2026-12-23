"use client";
// One step of a flow chart, opened: what it is, its to-dos, and any detail you want to add to it.
import { useState } from "react";
import Icon from "../Icon";
import { TileMedia, photoOf, type Item } from "./media";
import { afterNode, childrenOf, couldNeed, flowId, tickTask, webLink, FLOW_COLORS, FLOW_STATES, MAX_STEP_LINKS, MAX_STEP_SAVES, type Flow, type FlowColor, type FlowKind, type FlowNode, type FlowState } from "@/lib/flow";
import { twoBoxes } from "@/lib/ranges";

export type Draft = { node: FlowNode; isNew: boolean; between: boolean };
export const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", ...(d.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: "numeric" }) });

const KINDS: { id: FlowKind; label: string; hint: string }[] = [
  { id: "step", label: "Step", hint: "Something to do." },
  { id: "decision", label: "Decision", hint: "A question. Add a step after it for each answer, then pick the way you're going." },
  { id: "milestone", label: "Milestone", hint: "A big moment on the way, worth celebrating." },
];
type Extra = "note" | "cost" | "time" | "start" | "who" | "where" | "links" | "saves" | "needs" | "color" | "state";
const EXTRAS: { id: Extra; label: string }[] = [
  { id: "note", label: "Notes" }, { id: "links", label: "Links" }, { id: "saves", label: "My saves" }, { id: "cost", label: "Cost" }, { id: "time", label: "How long" }, { id: "start", label: "Start date" },
  { id: "who", label: "Who" }, { id: "where", label: "Where" }, { id: "state", label: "Status" }, { id: "needs", label: "Waits for" }, { id: "color", label: "Colour" },
];
const filled = (n: FlowNode, k: Extra) => (k === "links" ? !!n.link || !!n.links?.length : k === "cost" ? n.cost !== undefined : Array.isArray(n[k]) ? (n[k] as string[]).length > 0 : !!n[k]);

export default function StepSheet({ draft, flow, items, photos, onSave, onRemove, onShift, onChoose, onOpenItem, onClose }: {
  draft: Draft; flow: Flow; items: Item[]; photos: Record<string, string>;
  onSave: (n: FlowNode, between: boolean) => void; onRemove: () => void; onShift: (by: -1 | 1) => void;
  /** On a decision: the path you're taking (null opens them all again). */
  onChoose: (id: string | null) => void;
  onOpenItem: (i: Item) => void; onClose: () => void;
}) {
  const [n, setN] = useState(draft.node);
  const [between, setBetween] = useState(false);
  const [task, setTask] = useState("");
  const [cost, setCost] = useState(draft.node.cost === undefined ? "" : String(draft.node.cost));
  const [costMax, setCostMax] = useState(draft.node.costMax === undefined ? "" : String(draft.node.costMax));
  const [url, setUrl] = useState("");
  const [urlName, setUrlName] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Extra[]>(EXTRAS.filter((x) => filled(draft.node, x.id)).map((x) => x.id));
  const set = (p: Partial<FlowNode>) => setN((c) => ({ ...c, ...p }));
  const kind: FlowKind = n.kind ?? "step";
  const blocked = draft.isNew ? new Set<string>() : afterNode(flow, n.id);
  const row = childrenOf(flow, draft.node.parent);
  const at = row.findIndex((x) => x.id === n.id);
  const follows = draft.isNew && childrenOf(flow, n.parent).length > 0;
  const parent = flow.nodes.find((x) => x.id === n.parent);
  const answers = draft.isNew || draft.node.kind !== "decision" ? [] : childrenOf(flow, n.id);
  const picked = draft.node.done ? answers.filter((x) => x.state !== "skipped") : [];
  const has = (k: Extra) => open.includes(k);
  const addTask = () => { if (task.trim()) set({ tasks: [...n.tasks, { id: flowId(), text: task.trim(), done: false }], done: false }); setTask(""); };
  const links = [...(n.link ? [{ id: "main", url: n.link, title: "" }] : []), ...(n.links ?? [])];

  function addLink(): FlowNode | null {
    if (!url.trim()) return n;
    const ok = webLink(url);
    if (!ok) { setError("That link doesn't look right. Copy it from your browser's address bar."); return null; }
    const next = { ...n, links: [...(n.links ?? []), { id: flowId(), url: ok, title: urlName.trim() }] };
    setN(next); setUrl(""); setUrlName(""); setError("");
    return next;
  }
  /** Everything typed so far, also what's still sitting in an "add" box. */
  function finish(done?: boolean) {
    const withLink = addLink();
    if (!withLink) return;
    const money = has("cost") ? twoBoxes(cost, costMax) : null;
    if (money === "bad" || (money && money.from < 0)) return setError("Type the cost as a number, like 250, or a range, like 50 to 100.");
    const m: FlowNode = { ...withLink, title: n.title.trim() || draft.node.title };
    delete m.cost;
    delete m.costMax;
    if (money) m.cost = money.from;
    if (money && money.to > money.from) m.costMax = money.to;
    if (task.trim()) { m.tasks = [...m.tasks, { id: flowId(), text: task.trim(), done: false }]; m.done = false; }
    if (done !== undefined) m.done = done;
    if (m.done && m.state !== "skipped") delete m.state;
    onSave(m, follows && between);
  }
  const txt = (k: "time" | "who" | "where", label: string, placeholder: string, max: number) => has(k) && (
    <div className="field"><label htmlFor={`fs-${k}`}>{label}</label><input id={`fs-${k}`} value={n[k] ?? ""} maxLength={max} placeholder={placeholder} onChange={(e) => set({ [k]: e.target.value || undefined })} /></div>
  );

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label={draft.isNew ? "New step" : "Step"} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{draft.isNew ? "New step" : KINDS.find((k) => k.id === kind)!.label}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="field">
          <div className="seg" role="group" aria-label="Kind of step">
            {KINDS.map((k) => <button key={k.id} className={kind === k.id ? "on" : ""} aria-pressed={kind === k.id} onClick={() => set({ kind: k.id === "step" ? undefined : k.id })}>{k.label}</button>)}
          </div>
          {kind !== "step" && <p className="muted small" style={{ margin: "6px 0 0" }}>{KINDS.find((k) => k.id === kind)!.hint}</p>}
        </div>
        <div className="field"><label htmlFor="fs-t">{kind === "decision" ? "The question" : kind === "milestone" ? "The moment" : "What needs to happen"}</label><input id="fs-t" autoFocus={draft.isNew} value={n.title} maxLength={120} placeholder={kind === "decision" ? "e.g. School or straight to work?" : kind === "milestone" ? "e.g. First paycheque" : "e.g. Book the first class"} onChange={(e) => set({ title: e.target.value })} /></div>
        {answers.length > 0 && (
          <div className="field">
            <label>Which way are you going?</label>
            <div className="pills fs-wrap">
              {answers.map((x) => <button key={x.id} className={`pill ${picked.some((y) => y.id === x.id) && picked.length < answers.length ? "on" : ""}`} onClick={() => onChoose(x.id)}>{x.branch || x.title}</button>)}
              {answers.some((x) => x.state === "skipped") && <button className="pill" onClick={() => onChoose(null)}>Still deciding</button>}
            </div>
            <p className="muted small" style={{ margin: "6px 0 0" }}>The other paths stay on the chart, faded, and stop counting. You can change your mind.</p>
          </div>
        )}
        {(parent?.kind === "decision" || n.branch !== undefined) && (
          <div className="field"><label htmlFor="fs-b">The answer that leads here</label><input id="fs-b" value={n.branch ?? ""} maxLength={40} placeholder="e.g. Yes" onChange={(e) => set({ branch: e.target.value })} /></div>
        )}
        {kind !== "decision" && (
          <div className="field">
            <label htmlFor="fs-n">To-dos inside it</label>
            <div className="pc-rows">
              {n.tasks.map((t) => (
                <div key={t.id} className="pc-row">
                  <input type="checkbox" checked={t.done} onChange={() => setN(tickTask(n, t.id))} aria-label={`Done: ${t.text}`} />
                  <input value={t.text} maxLength={160} aria-label="To-do" onChange={(e) => set({ tasks: n.tasks.map((x) => (x.id === t.id ? { ...x, text: e.target.value } : x)) })} />
                  <button className="icon-btn" aria-label={`Remove ${t.text}`} onClick={() => set({ tasks: n.tasks.filter((x) => x.id !== t.id) })}><Icon name="x" size={14} /></button>
                </div>
              ))}
              <div className="pc-row">
                <input id="fs-n" value={task} maxLength={160} placeholder="Add a to-do" onChange={(e) => setTask(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTask(); } }} />
                <button className="btn sm" disabled={!task.trim()} onClick={addTask}>Add</button>
              </div>
            </div>
          </div>
        )}
        <div className="pc-two">
          <div className="field"><label htmlFor="fs-d">{kind === "decision" ? "Decide by" : "Do it by"} (optional)</label><input id="fs-d" type="date" value={n.due ?? ""} onChange={(e) => set({ due: e.target.value || null })} /></div>
          <div className="field"><label htmlFor="fs-p">Comes after</label>
            <select id="fs-p" value={n.parent ?? ""} onChange={(e) => set({ parent: e.target.value || null })}>
              <option value="">The goal (starts here)</option>
              {flow.nodes.filter((x) => !blocked.has(x.id)).map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
            </select>
          </div>
        </div>
        {follows && (
          <div className="field"><label>Where it goes</label>
            <div className="seg" role="group">
              <button className={!between ? "on" : ""} aria-pressed={!between} onClick={() => setBetween(false)}>Its own branch</button>
              <button className={between ? "on" : ""} aria-pressed={between} onClick={() => setBetween(true)}>Before what's next</button>
            </div>
          </div>
        )}

        {has("note") && <div className="field"><label htmlFor="fs-o">Notes</label><textarea id="fs-o" rows={3} value={n.note} maxLength={1000} onChange={(e) => set({ note: e.target.value })} /></div>}
        {has("links") && (
          <div className="field"><label htmlFor="fs-l">Links</label>
            <div className="pc-rows">
              {links.map((l) => (
                <div key={l.id} className="pc-row">
                  <a className="fs-link" href={webLink(l.url) ?? (l.url.startsWith("/") ? l.url : undefined)} target={l.url.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer nofollow"><Icon name="link" size={14} /> <span>{l.title || (l.url.startsWith("/") ? "Open on Lively" : l.url.replace(/^https?:\/\/(www\.)?/, ""))}</span></a>
                  <button className="icon-btn" aria-label={`Remove ${l.title || l.url}`} onClick={() => set(l.id === "main" ? { link: null } : { links: n.links!.filter((x) => x.id !== l.id) })}><Icon name="x" size={14} /></button>
                </div>
              ))}
              {(n.links?.length ?? 0) < MAX_STEP_LINKS && (
                <>
                  <div className="pc-row"><input id="fs-l" inputMode="url" value={url} placeholder="Paste a link" onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } }} /><button className="btn sm" disabled={!url.trim()} onClick={addLink}>Add</button></div>
                  {url.trim() && <div className="pc-row"><input value={urlName} maxLength={80} aria-label="Name for this link" placeholder="Name it, e.g. Application form (optional)" onChange={(e) => setUrlName(e.target.value)} /></div>}
                </>
              )}
            </div>
          </div>
        )}
        {has("saves") && (
          <div className="field"><label>From your board (up to {MAX_STEP_SAVES})</label>
            {items.length === 0 ? <p className="muted small" style={{ margin: 0 }}>Nothing saved yet. Save places and ideas, then add them here.</p> : (
              <div className="fs-saves">
                {[...items.filter((i) => n.saves?.includes(i.id)), ...items.filter((i) => !n.saves?.includes(i.id) && photoOf(i, photos))].slice(0, 40).map((i) => {
                  const on = !!n.saves?.includes(i.id);
                  return (
                    <div key={i.id} className={on ? "on" : ""}>
                      <button aria-pressed={on} aria-label={i.title} disabled={!on && (n.saves?.length ?? 0) >= MAX_STEP_SAVES} onClick={() => set({ saves: on ? n.saves!.filter((x) => x !== i.id) : [...(n.saves ?? []), i.id] })}><TileMedia i={i} photos={photos} />{on && <span><Icon name="check" size={12} /></span>}</button>
                      {on && !draft.isNew && draft.node.saves?.includes(i.id) ? <button className="linkish" onClick={() => onOpenItem(i)}>Open</button> : <small>{i.title}</small>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        {has("cost") && (
          <div className="pc-two">
            <div className="field"><label htmlFor="fs-c">Cost ($)</label><input id="fs-c" inputMode="decimal" value={cost} maxLength={24} placeholder="e.g. 50" onChange={(e) => { setCost(e.target.value); setError(""); }} /></div>
            <div className="field"><label htmlFor="fs-cm">Up to (optional)</label><input id="fs-cm" inputMode="decimal" value={costMax} maxLength={24} placeholder="e.g. 100" onChange={(e) => { setCostMax(e.target.value); setError(""); }} /></div>
          </div>
        )}
        {txt("time", "How long it takes", "e.g. 3 weeks, or 1 to 2 hours", 40)}
        {(has("start") || has("who")) && (
          <div className="pc-two">
            {has("start") && <div className="field"><label htmlFor="fs-s">Start date</label><input id="fs-s" type="date" value={n.start ?? ""} max={n.due ?? undefined} onChange={(e) => set({ start: e.target.value || undefined })} /></div>}
            {txt("who", "Who with", "e.g. Aunt Lisa", 80)}
          </div>
        )}
        {txt("where", "Where", "e.g. Fanshawe College", 120)}
        {has("state") && (
          <div className="field"><label>Status</label>
            <div className="pills fs-wrap">
              <button className={`pill ${!n.state ? "on" : ""}`} aria-pressed={!n.state} onClick={() => set({ state: undefined })}>Not started</button>
              {(Object.keys(FLOW_STATES) as FlowState[]).map((k) => <button key={k} className={`pill ${n.state === k ? "on" : ""}`} aria-pressed={n.state === k} onClick={() => set({ state: k })}>{FLOW_STATES[k]}</button>)}
            </div>
          </div>
        )}
        {has("needs") && (() => {
          const could = couldNeed(flow, n.id, n.parent);
          return (
            <div className="field"><label>Can't start until these are done too</label>
              {could.length === 0 ? <p className="muted small" style={{ margin: 0 }}>There's no other step it could wait for yet.</p> : (
                <div className="pills fs-wrap">{could.map((x) => { const on = !!n.needs?.includes(x.id); return <button key={x.id} className={`pill ${on ? "on" : ""}`} aria-pressed={on} onClick={() => set({ needs: on ? n.needs!.filter((y) => y !== x.id) : [...(n.needs ?? []), x.id].slice(-6) })}>{x.title}</button>; })}</div>
              )}
            </div>
          );
        })()}
        {has("color") && (
          <div className="field"><label>Colour</label>
            <div className="fs-colors">
              <button className={!n.color ? "on" : ""} aria-pressed={!n.color} aria-label="No colour" onClick={() => set({ color: undefined })} />
              {(Object.keys(FLOW_COLORS) as FlowColor[]).map((k) => <button key={k} className={n.color === k ? "on" : ""} aria-pressed={n.color === k} aria-label={k} style={{ background: FLOW_COLORS[k] }} onClick={() => set({ color: k })} />)}
            </div>
          </div>
        )}
        {open.length < EXTRAS.length && (
          <div className="field"><label>Add detail</label>
            <div className="pills fs-wrap fs-extras">{EXTRAS.filter((x) => !has(x.id)).map((x) => <button key={x.id} className="pill" onClick={() => setOpen([...open, x.id])}><Icon name="plus" size={12} /> {x.label}</button>)}</div>
          </div>
        )}

        {!draft.isNew && row.length > 1 && (
          <div className="row">
            <button className="btn sm" disabled={at <= 0} onClick={() => onShift(-1)}><Icon name="left" size={14} /> Move left</button>
            <button className="btn sm" disabled={at < 0 || at >= row.length - 1} onClick={() => onShift(1)}>Move right <Icon name="right" size={14} /></button>
          </div>
        )}
        {error && <p className="error small" style={{ margin: 0 }}>{error}</p>}
        <div className="row">
          <button className="btn primary" disabled={!n.title.trim()} onClick={() => finish()}>{draft.isNew ? "Add step" : "Save"}</button>
          {!draft.isNew && answers.length === 0 && <button className="btn" onClick={() => finish(!n.done)}>{n.done ? "Not done yet" : "Mark done"}</button>}
          {!draft.isNew && <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={onRemove}>Remove</button>}
        </div>
      </div>
    </div>
  );
}
