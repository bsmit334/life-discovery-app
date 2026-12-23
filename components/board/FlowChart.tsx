"use client";
// A flow chart: the goal at the top with what inspires you, then every step to get there. Steps run
// one after another or branch side by side. Tap a step to edit it, tick its circle when it's done.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "../Icon";
import { TileMedia, countdown, daysUntil, type Item } from "./media";
import StepSheet, { shortDay, type Draft } from "./StepSheet";
import { addNode, childrenOf, choosePath, flowCost, flowProgress, flowTime, removeNode, shiftNode, skippedIn, tickTask, FLOW_COLORS, FLOW_STATES, MAX_FLOW_NODES, type Flow, type FlowNode } from "@/lib/flow";
import { dollarRange, sayTime, shortRange } from "@/lib/ranges";

/** "In 12 days" when it's close, otherwise the date, with its year when that isn't this one. */
const away = (d: string) => (daysUntil(d) < 60 ? countdown(d) : shortDay(d));

export default function FlowChart({ flow, items, photos, onChange, onEditGoal, onOpenItem, menu }: {
  flow: Flow; items: Item[]; photos: Record<string, string>;
  onChange: (f: Flow) => void; onEditGoal: () => void; onOpenItem: (i: Item) => void;
  menu?: React.ReactNode;
}) {
  const [view, setView] = useState<"chart" | "list" | "dates">("chart");
  // Notes, to-dos and links written out on the chart itself.
  const [full, setFull] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const pr = flowProgress(flow), off = skippedIn(flow), cost = flowCost(flow), takes = flowTime(flow);
  const byId = new Map(flow.nodes.map((n) => [n.id, n]));
  // A wide chart starts with the goal in the middle of the screen.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [view, full]);

  const inspo = flow.saves.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i);
  const noRoom = flow.nodes.length >= MAX_FLOW_NODES;
  const setNode = (n: FlowNode) => onChange({ ...flow, nodes: flow.nodes.map((x) => (x.id === n.id ? n : x)) });
  const openNew = (parent: string | null) => setDraft({ isNew: true, between: false, node: { id: "", parent, title: "", note: "", done: false, due: null, link: null, tasks: [] } });

  const todos = (n: FlowNode) => (
    <div className="fc-tasks">
      {n.tasks.map((t) => (
        <label key={t.id} className={t.done ? "done" : ""}><input type="checkbox" checked={t.done} onChange={() => setNode(tickTask(n, t.id))} /> {t.text}</label>
      ))}
    </div>
  );
  function card(n: FlowNode) {
    const skipped = off.has(n.id);
    const next = pr.next?.id === n.id && !n.done;
    const ticked = n.tasks.filter((t) => t.done).length;
    const late = n.due && !n.done && !skipped && daysUntil(n.due) < 0;
    const waits = n.done ? [] : (n.needs ?? []).map((x) => byId.get(x)).filter((x): x is FlowNode => !!x && !x.done && !off.has(x.id));
    const pics = (n.saves ?? []).map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i);
    const links = (n.link ? 1 : 0) + (n.links?.length ?? 0);
    const kicker = skipped ? "Not doing this" : n.done ? "" : next ? (n.kind === "decision" ? "Decide next" : "Next step") : n.state === "waiting" || n.state === "doing" ? FLOW_STATES[n.state] : n.kind === "decision" ? "Decision" : n.kind === "milestone" ? "Milestone" : "";
    return (
      <div className={`fc-card ${n.done ? "done" : ""} ${next ? "next" : ""} ${n.kind ?? ""} ${skipped ? "off" : ""} ${n.color ? "tint" : ""}`} style={n.color ? ({ "--fc-tint": FLOW_COLORS[n.color] } as React.CSSProperties) : undefined}>
        {pics.length > 0 && <button className="fc-pics" tabIndex={-1} aria-hidden onClick={() => setDraft({ node: n, isNew: false, between: false })}>{pics.slice(0, full ? 3 : 1).map((i) => <TileMedia key={i.id} i={i} photos={photos} />)}</button>}
        <button className="fc-tick" aria-pressed={n.done} aria-label={n.done ? `Mark "${n.title}" not done` : `Mark "${n.title}" done`} onClick={() => setNode({ ...n, done: !n.done })}><Icon name={n.kind === "milestone" ? "star" : "check"} size={13} /></button>
        <button className="fc-open" onClick={() => setDraft({ node: n, isNew: false, between: false })} aria-label={`Open step: ${n.title}`}>
          {kicker && <small className="fc-next">{kicker}</small>}
          <b>{n.title}</b>
          {(n.tasks.length > 0 || n.due || n.start || links > 0 || n.cost !== undefined || n.time) && (
            <span className="fc-meta">
              {n.tasks.length > 0 && <span>{ticked} of {n.tasks.length}</span>}
              {n.due ? <span className={late ? "late" : ""}>{late ? "Overdue" : n.start && full ? `${shortDay(n.start)} to ${shortDay(n.due)}` : away(n.due)}</span> : n.start && <span>Starts {shortDay(n.start)}</span>}
              {n.cost !== undefined && <span>{n.cost === 0 && !n.costMax ? "Free" : shortRange(n.cost, n.costMax)}</span>}
              {n.time && <span>{n.time}</span>}
              {links > 0 && !full && <span><Icon name="link" size={11} /> {links === 1 ? "Link" : `${links} links`}</span>}
            </span>
          )}
          {(n.who || n.where) && <span className="fc-meta">{n.who && <span><Icon name="user" size={11} /> {n.who}</span>}{n.where && <span><Icon name="pin" size={11} /> {n.where}</span>}</span>}
          {waits.length > 0 && !skipped && <span className="fc-meta"><span>After {waits.map((x) => x.title).join(" and ")}</span></span>}
          {full && n.note && <span className="fc-note">{n.note}</span>}
        </button>
        {full && (n.tasks.length > 0 || links > 0) && (
          <div className="fc-more">
            {n.tasks.length > 0 && todos(n)}
            {[...(n.link ? [{ id: "main", url: n.link, title: "" }] : []), ...(n.links ?? [])].map((l) => (
              <a key={l.id} className="fc-link" href={l.url} target={l.url.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer nofollow"><Icon name="link" size={12} /> <span>{l.title || (l.url.startsWith("/") ? "Open on Lively" : new URL(l.url).hostname.replace(/^www\./, ""))}</span></a>
            ))}
          </div>
        )}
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
            {n.branch && <span className={`fc-branch ${off.has(n.id) ? "off" : ""}`}>{n.branch}</span>}
            {card(n)}
            {!noRoom && <button className="fc-add" onClick={() => openNew(n.id)} aria-label={`Add a step after ${n.title}`}><Icon name="plus" size={12} /></button>}
            {branch(n.id)}
          </li>
        ))}
      </ul>
    );
  }
  function rows(parent: string | null, depth: number): React.ReactNode[] {
    return childrenOf(flow, parent).flatMap((n) => [
      <div key={n.id} className="fc-line" style={{ marginLeft: Math.min(depth, 4) * 18 }}>
        {n.branch && <span className={`fc-branch ${off.has(n.id) ? "off" : ""}`}>{n.branch}</span>}
        {card(n)}
        {!full && n.tasks.length > 0 && !n.done && !off.has(n.id) && todos(n)}
      </div>,
      ...rows(n.id, depth + 1),
    ]);
  }

  // By date: what's next in time, then everything without a date.
  const when = (n: FlowNode) => n.start ?? n.due;
  const dated = flow.nodes.filter((n) => when(n) && !off.has(n.id)).sort((a, b) => when(a)!.localeCompare(when(b)!));
  const months = [...new Set(dated.map((n) => when(n)!.slice(0, 7)))];
  const undated = flow.nodes.filter((n) => !when(n) && !n.done && !off.has(n.id));

  return (
    <div className="fc">
      <div className="fc-bar">
        <div className="fc-seg" role="group" aria-label="How to show the plan">
          <button className={view === "chart" ? "on" : ""} aria-pressed={view === "chart"} onClick={() => setView("chart")}>Chart</button>
          <button className={view === "list" ? "on" : ""} aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
          <button className={view === "dates" ? "on" : ""} aria-pressed={view === "dates"} onClick={() => setView("dates")}>Dates</button>
        </div>
        {menu}
      </div>
      {flow.nodes.length > 0 && (
        <div className="fc-sum">
          <button className={`chip ${full ? "on" : ""}`} aria-pressed={full} onClick={() => setFull(!full)}>{full ? "Hide details" : "Show details"}</button>
          {cost && <span><b>{dollarRange(cost.total, cost.totalMax)}</b> in all{cost.doneMax > 0 ? `, ${dollarRange(cost.done, cost.doneMax)} on steps done` : ""}</span>}
          {takes && <span>Takes <b>{sayTime(takes)}</b>{takes.some ? ", not counting steps without a time" : ""}</span>}
        </div>
      )}
      <div className="fc-scroll" ref={scroller}>
        <div className={`fc-tree ${view === "chart" ? "chart" : "list"} ${full ? "full" : ""}`}>
          <div className="fc-goal">
            <button className="fc-goal-main" onClick={onEditGoal} aria-label={`Edit goal: ${flow.goal}`}>
              <small>Goal{flow.targetDate ? ` · ${daysUntil(flow.targetDate) < 0 ? "date passed" : away(flow.targetDate)}` : ""}</small>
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
          {!noRoom && view !== "dates" && <button className="fc-add" onClick={() => openNew(null)} aria-label="Add a step after the goal"><Icon name="plus" size={12} /></button>}
          {view === "chart" ? branch(null) : view === "list" ? <div className="fc-list">{rows(null, 0)}</div> : (
            <div className="fc-list">
              {months.map((m) => (
                <div key={m} className="fc-month">
                  <h4>{new Date(`${m}-15T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h4>
                  {dated.filter((n) => when(n)!.startsWith(m)).map((n) => <div key={n.id} className="fc-dated"><span>{new Date(`${when(n)!}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>{card(n)}</div>)}
                </div>
              ))}
              {undated.length > 0 && <div className="fc-month"><h4>No date yet</h4>{undated.map((n) => <div key={n.id}>{card(n)}</div>)}</div>}
            </div>
          )}
          {flow.nodes.length === 0 && <button className="btn lime" style={{ marginTop: 14 }} onClick={() => openNew(null)}><Icon name="plus" size={16} /> Add the first step</button>}
        </div>
      </div>
      {flow.href && <Link className="fc-from" href={flow.href}>Open the full guide this came from</Link>}

      {draft && (
        <StepSheet
          draft={draft} flow={flow} items={items} photos={photos} onOpenItem={(i) => { setDraft(null); onOpenItem(i); }}
          onChoose={(id) => { onChange(choosePath(flow, draft.node.id, id)); setDraft(null); }}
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
