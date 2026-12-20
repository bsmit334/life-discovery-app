"use client";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import Img from "./Img";
import Icon from "./Icon";
import ReflectionForm from "./ReflectionForm";
import { BOARD_STATES, BOARD_STATE_LABELS, CATEGORY_LABELS, type Activity, type BoardItem, type BoardState, type Category } from "@/lib/types";

type Item = BoardItem & { activity: Activity | null; cover?: { kind: "image" | "video"; url: string; href: string } | null };
const themeLabel = (t: string) => CATEGORY_LABELS[t as Category] ?? t.replace(/^./, (c) => c.toUpperCase());
const IDEA_BG = "linear-gradient(160deg,#f6efe8,#e9dfd5)";

function Thumb({ i, className }: { i: Item; className?: string }) {
  if (i.cover) {
    return i.cover.kind === "video"
      ? <video src={`${i.cover.url}#t=0.1`} muted playsInline preload="metadata" className={className} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      : <img src={i.cover.url} alt={i.title} className={className} loading="lazy" />;
  }
  return i.activity
    ? <Img media={i.activity.media} alt={i.title} className={className} />
    : <div className={`fallback ${className ?? ""}`} style={{ background: IDEA_BG, fontSize: 40 }}>💡</div>;
}

export default function Board({ initial }: { initial: Item[] }) {
  const [items, setItems] = useState(initial);
  const [state, setState] = useState<BoardState | "all">("all");
  const [theme, setTheme] = useState<string | null>(null);
  const [editing, setEditing] = useState<Item | null>(null);
  const [reflecting, setReflecting] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ title: "", theme: "", notes: "" });

  const filtered = items.filter((i) => state === "all" || i.state === state);
  const themes = [...new Set(filtered.map((i) => i.theme))];
  const inTheme = theme ? filtered.filter((i) => i.theme === theme) : filtered;

  async function patch(id: string, p: Partial<BoardItem>) {
    const updated = await call<BoardItem>(`/api/board/${id}`, p, "PATCH");
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...updated } : x)));
    setEditing((e) => (e && e.id === id ? { ...e, ...updated } : e));
  }
  async function remove(id: string) {
    await call(`/api/board/${id}`, undefined, "DELETE");
    setItems((xs) => xs.filter((x) => x.id !== id));
    setEditing(null);
  }
  async function addCustom() {
    if (!draft.title.trim()) return;
    const item = await call<BoardItem>("/api/board", { ...draft, theme: draft.theme.trim() || "my ideas" });
    setItems([{ ...item, activity: null }, ...items]);
    setDraft({ title: "", theme: "", notes: "" });
    setAdding(false);
  }

  return (
    <>
      <div className="center" style={{ margin: "8px 0 18px" }}>
        <h1 style={{ fontSize: 32 }}>{theme ? themeLabel(theme) : "My Life Board"}</h1>
        <p className="muted small" style={{ margin: 0 }}>🔒 Private to you · {items.length} saved</p>
      </div>
      <div className="row between" style={{ flexWrap: "nowrap", gap: 8 }}>
        <div className="pills" style={{ flex: 1 }}>
          {theme && <button className="pill" onClick={() => setTheme(null)}><Icon name="back" size={16} /> All boards</button>}
          <button className={`pill ${state === "all" ? "on" : ""}`} onClick={() => setState("all")}>All</button>
          {BOARD_STATES.map((s) => (
            <button key={s} className={`pill ${state === s ? "on" : ""}`} onClick={() => setState(s)}>
              {BOARD_STATE_LABELS[s]} <span style={{ opacity: 0.6 }}>{items.filter((i) => i.state === s).length}</span>
            </button>
          ))}
        </div>
        <button className="icon-btn" style={{ background: "var(--soft)", flexShrink: 0, marginBottom: 10 }} aria-label="Add your own idea" onClick={() => setAdding(true)}><Icon name="plus" /></button>
      </div>

      {filtered.length === 0 && (
        <div className="center" style={{ padding: "48px 16px" }}>
          <h2>Nothing here yet</h2>
          <p className="muted">Tap <b>Want to try</b> on anything that sparks something, or add your own idea, trip or goal.</p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link href="/discover" className="btn primary">Explore ideas</Link>
            <button className="btn" onClick={() => setAdding(true)}>Add my own</button>
          </div>
        </div>
      )}

      {!theme && themes.length > 1 && (
        <div className="boards" style={{ marginBottom: 28 }}>
          {themes.map((t) => {
            const its = filtered.filter((i) => i.theme === t);
            return (
              <div key={t}>
                <button className="board-cover" onClick={() => setTheme(t)} aria-label={`Open ${themeLabel(t)}`}>
                  {[0, 1, 2].map((n) => <div key={n}>{its[n] ? <Thumb i={its[n]} /> : null}</div>)}
                </button>
                <div className="pin-title" style={{ marginTop: 8, fontSize: 16 }}>{themeLabel(t)}</div>
                <div className="pin-why">{its.length} idea{its.length === 1 ? "" : "s"}</div>
              </div>
            );
          })}
        </div>
      )}

      {inTheme.length > 0 && (
        <>
          {!theme && themes.length > 1 && <h2 className="section-title">Everything saved</h2>}
          <div className="masonry">
            {inTheme.map((i) => (
              <div key={i.id} className="pin">
                <button className="pin-media" style={{ border: 0, padding: 0, width: "100%" }} onClick={() => setEditing(i)}>
                  <Thumb i={i} />
                  <span className="badge">{BOARD_STATE_LABELS[i.state]}</span>
                </button>
                <div className="pin-meta">
                  <div className="pin-title">{i.title}</div>
                  {i.planDate && <div className="pin-why">Planned {i.planDate}</div>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {editing && (
        <div className="modal-back" onClick={() => setEditing(null)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>{editing.title}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setEditing(null)}><Icon name="x" size={18} /></button>
            </div>
            <div className="pills">
              {BOARD_STATES.map((s) => <button key={s} className={`pill ${editing.state === s ? "on" : ""}`} onClick={() => patch(editing.id, { state: s })}>{BOARD_STATE_LABELS[s]}</button>)}
            </div>
            {editing.activity?.howToBegin && <div className="why-box"><b>Next steps:</b> {editing.activity.howToBegin.join(" → ")}</div>}
            <div className="field"><label>Plan date</label><input type="date" defaultValue={editing.planDate} onBlur={(e) => patch(editing.id, { planDate: e.target.value })} /></div>
            <div className="field"><label>Notes</label><textarea defaultValue={editing.notes} onBlur={(e) => patch(editing.id, { notes: e.target.value })} placeholder="Who to go with, what to bring, questions to ask…" /></div>
            <div className="field"><label>Links (one per line)</label><textarea style={{ minHeight: 60 }} defaultValue={editing.links.join("\n")} onBlur={(e) => patch(editing.id, { links: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })} placeholder="https://…" /></div>
            <div className="row">
              <button className="btn primary" onClick={() => { setReflecting(editing); setEditing(null); }}>I tried it ✓</button>
              {editing.activityId && <Link className="btn" href={`/activity/${editing.activityId}`}>Details</Link>}
              {!editing.activityId && editing.cover && <Link className="btn" href={editing.cover.href}>View post</Link>}
              <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={() => remove(editing.id)}>Remove</button>
            </div>
          </div>
        </div>
      )}

      {adding && (
        <div className="modal-back" onClick={() => setAdding(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Add your own</h2>
            <p className="muted small">An idea, a trip you're dreaming about, or a goal.</p>
            <input placeholder="e.g. Bali in 2027" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            <input placeholder="Board (e.g. Travel, Get fit, Creative)" value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value })} />
            <textarea placeholder="Notes (optional)" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            <div className="row"><button className="btn primary" onClick={addCustom}>Add to board</button><button className="btn" onClick={() => setAdding(false)}>Cancel</button></div>
          </div>
        </div>
      )}

      {reflecting && (
        <div className="modal-back" onClick={() => setReflecting(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>How did “{reflecting.title}” go?</h2>
            <p className="muted small">Only you can see this. It helps us suggest better things next time.</p>
            <ReflectionForm
              boardItemId={reflecting.id}
              onDone={() => {
                setItems((xs) => xs.map((x) => (x.id === reflecting.id ? { ...x, state: x.state === "ongoing" ? "ongoing" : "tried" } : x)));
                setReflecting(null);
              }}
            />
          </div>
        </div>
      )}
    </>
  );
}
