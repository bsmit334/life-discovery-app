"use client";
// A flow chart: the goal at the top with what inspires you, then every step to get there. Steps run
// one after another or branch side by side. Tap a step to edit it, tick its circle when it's done.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "../Icon";
import { TileMedia, countdown, daysUntil, type Item } from "./media";
import { addNode, afterNode, childrenOf, flowId, flowProgress, removeNode, shiftNode, MAX_FLOW_NODES, type Flow, type FlowNode } from "@/lib/flow";

type Draft = { node: FlowNode; isNew: boolean; between: boolean };

export default function FlowChart({ flow, items, photos, onChange, onEditGoal, onOpenItem, menu }: {
  flow: Flow; items: Item[]; photos: Record<string, string>;
  onChange: (f: Flow) => void; onEditGoal: () => void; onOpenItem: (i: Item) => void;
  menu?: React.ReactNode;
}) {
  const [view, setView] = useState<"chart" | "list">("chart");
  const [draft, setDraft] = useState<Draft | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const pr = flowProgress(flow);
  // A wide chart starts with the goal in the middle of the screen.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [view]);

  const inspo = flow.saves.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i);
  const full = flow.nodes.length >= MAX_FLOW_NODES;
  const setNode = (n: FlowNode) => onChange({ ...flow, nodes: flow.nodes.map((x) => (x.id === n.id ? n : x)) });
  const openNew = (parent: string | null) => setDraft({ isNew: true, between: false, node: { id: "", parent, title: "", note: "", done: false, due: null, link: null, tasks: [] } });

  function card(n: FlowNode) {
    const next = pr.next?.id === n.id && !n.done;
    const ticked = n.tasks.filter((t) => t.done).length;
    const late = n.due && !n.done && daysUntil(n.due) < 0;
    return (
      <div className={`fc-card ${n.done ? "done" : ""} ${next ? "next" : ""}`}>
        <button className="fc-tick" aria-pressed={n.done} aria-label={n.done ? `Mark "${n.title}" not done` : `Mark "${n.title}" done`} onClick={() => setNode({ ...n, done: !n.done })}><Icon name="check" size={13} /></button>
        <button className="fc-open" onClick={() => setDraft({ node: n, isNew: false, between: false })} aria-label={`Open step: ${n.title}`}>
          {next && <small className="fc-next">Next step</small>}
          <b>{n.title}</b>
          {(n.tasks.length > 0 || n.due || n.link) && (
            <span className="fc-meta">
              {n.tasks.length > 0 && <span>{ticked} of {n.tasks.length}</span>}
              {n.due && <span className={late ? "late" : ""}>{late ? "Overdue" : countdown(n.due)}</span>}
              {n.link && <span><Icon name="link" size={11} /> Link</span>}
            </span>
          )}
        </button>
      </div>
    );
  }
  function branch(parent: string | null) {
    const kids = childrenOf(flow, parent);
    if (!kids.length) return null;
    return (
      <ul className="fc-row">
        {kids.map((n) => (
          <li key={n.id} className="fc-kid">
            {card(n)}
            {!full && <button className="fc-add" onClick={() => openNew(n.id)} aria-label={`Add a step after ${n.title}`}><Icon name="plus" size={12} /></button>}
            {branch(n.id)}
          </li>
        ))}
      </ul>
    );
  }
  function rows(parent: string | null, depth: number): React.ReactNode[] {
    return childrenOf(flow, parent).flatMap((n) => [
      <div key={n.id} className="fc-line" style={{ marginLeft: Math.min(depth, 4) * 18 }}>
        {card(n)}
        {n.tasks.length > 0 && !n.done && (
          <div className="fc-tasks">
            {n.tasks.map((t) => (
              <label key={t.id} className={t.done ? "done" : ""}><input type="checkbox" checked={t.done} onChange={() => setNode(tickTask(n, t.id))} /> {t.text}</label>
            ))}
          </div>
        )}
      </div>,
      ...rows(n.id, depth + 1),
    ]);
  }

  return (
    <div className="fc">
      <div className="fc-bar">
        <div className="fc-seg" role="group" aria-label="How to show the plan">
          <button className={view === "chart" ? "on" : ""} aria-pressed={view === "chart"} onClick={() => setView("chart")}>Chart</button>
          <button className={view === "list" ? "on" : ""} aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
        </div>
        {menu}
      </div>
      <div className="fc-scroll" ref={scroller}>
        <div className={`fc-tree ${view}`}>
          <div className="fc-goal">
            <button className="fc-goal-main" onClick={onEditGoal} aria-label={`Edit goal: ${flow.goal}`}>
              <small>Goal{flow.targetDate ? ` · ${daysUntil(flow.targetDate) < 0 ? "date passed" : countdown(flow.targetDate)}` : ""}</small>
              <b>{flow.goal}</b>
              {flow.why && <span>{flow.why}</span>}
            </button>
            {inspo.length > 0 && (
              <div className="fc-inspo">
                {inspo.slice(0, 6).map((i) => <button key={i.id} onClick={() => onOpenItem(i)} aria-label={i.title}><TileMedia i={i} photos={photos} /></button>)}
              </div>
            )}
            <div className="fc-prog" aria-label={`${pr.done} of ${pr.total} steps done`}>
              <i><i style={{ width: `${pr.pct}%` }} /></i><span>{pr.total === 0 ? "No steps yet" : pr.done === pr.total ? "All done" : `${pr.done} of ${pr.total}`}</span>
            </div>
          </div>
          {!full && <button className="fc-add" onClick={() => openNew(null)} aria-label="Add a step after the goal"><Icon name="plus" size={12} /></button>}
          {view === "chart" ? branch(null) : <div className="fc-list">{rows(null, 0)}</div>}
          {flow.nodes.length === 0 && <button className="btn lime" style={{ marginTop: 14 }} onClick={() => openNew(null)}><Icon name="plus" size={16} /> Add the first step</button>}
        </div>
      </div>
      {flow.href && <Link className="fc-from" href={flow.href}>Open the full guide this came from</Link>}

      {draft && (
        <StepSheet
          draft={draft} flow={flow}
          onClose={() => setDraft(null)}
          onSave={(n, between) => {
            if (draft.isNew) {
              const { flow: f, id } = addNode(flow, n.parent, n.title, between);
              onChange({ ...f, nodes: f.nodes.map((x) => (x.id === id ? { ...n, id } : x)) });
            } else setNode(n);
            setDraft(null);
          }}
          onRemove={() => { onChange(removeNode(flow, draft.node.id)); setDraft(null); }}
          onShift={(by) => onChange(shiftNode(flow, draft.node.id, by))}
        />
      )}
    </div>
  );
}

/** Tick a small to-do. The step is done once all of them are. */
export function tickTask(n: FlowNode, id: string): FlowNode {
  const tasks = n.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  return { ...n, tasks, done: tasks.every((t) => t.done) };
}

function StepSheet({ draft, flow, onSave, onRemove, onShift, onClose }: {
  draft: Draft; flow: Flow;
  onSave: (n: FlowNode, between: boolean) => void; onRemove: () => void; onShift: (by: -1 | 1) => void; onClose: () => void;
}) {
  const [n, setN] = useState(draft.node);
  const [between, setBetween] = useState(false);
  const [task, setTask] = useState("");
  const set = (p: Partial<FlowNode>) => setN((c) => ({ ...c, ...p }));
  const blocked = draft.isNew ? new Set<string>() : afterNode(flow, n.id);
  const row = childrenOf(flow, draft.node.parent);
  const at = row.findIndex((x) => x.id === n.id);
  const follows = draft.isNew && childrenOf(flow, n.parent).length > 0;
  const withTask = () => (task.trim() ? { ...n, tasks: [...n.tasks, { id: flowId(), text: task.trim(), done: false }], done: false } : n);
  const addTask = () => { setN(withTask()); setTask(""); };
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label={draft.isNew ? "New step" : "Step"} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{draft.isNew ? "New step" : "Step"}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="field"><label htmlFor="fs-t">What needs to happen</label><input id="fs-t" autoFocus={draft.isNew} value={n.title} maxLength={120} placeholder="e.g. Book the first class" onChange={(e) => set({ title: e.target.value })} /></div>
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
        <div className="pc-two">
          <div className="field"><label htmlFor="fs-d">Do it by (optional)</label><input id="fs-d" type="date" value={n.due ?? ""} onChange={(e) => set({ due: e.target.value || null })} /></div>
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
        <div className="field"><label htmlFor="fs-l">Link (optional)</label><input id="fs-l" inputMode="url" value={n.link ?? ""} placeholder="https://…" onChange={(e) => set({ link: e.target.value || null })} /></div>
        {n.link && !draft.isNew && draft.node.link === n.link && <a className="btn" href={n.link} target={n.link.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer nofollow"><Icon name="link" size={16} /> Open link</a>}
        <div className="field"><label htmlFor="fs-o">Notes</label><textarea id="fs-o" rows={2} value={n.note} maxLength={1000} onChange={(e) => set({ note: e.target.value })} /></div>
        {!draft.isNew && row.length > 1 && (
          <div className="row">
            <button className="btn sm" disabled={at <= 0} onClick={() => onShift(-1)}><Icon name="left" size={14} /> Move left</button>
            <button className="btn sm" disabled={at < 0 || at >= row.length - 1} onClick={() => onShift(1)}>Move right <Icon name="right" size={14} /></button>
          </div>
        )}
        <div className="row">
          <button className="btn primary" disabled={!n.title.trim()} onClick={() => onSave({ ...withTask(), title: n.title.trim() }, follows && between)}>{draft.isNew ? "Add step" : "Save"}</button>
          {!draft.isNew && <button className="btn" onClick={() => onSave({ ...withTask(), title: n.title.trim() || draft.node.title, done: !n.done }, false)}>{n.done ? "Not done yet" : "Mark done"}</button>}
          {!draft.isNew && <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={onRemove}>Remove</button>}
        </div>
      </div>
    </div>
  );
}
