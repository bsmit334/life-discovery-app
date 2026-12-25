"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import SupportCard from "@/components/SupportCard";
import { call } from "@/lib/client";
import { AREAS, MAX_SAID, MAX_TURNS, type Answer, type Change, type HelperState, type Said } from "@/lib/helper/kinds";

type Row = Said & { changes?: Change[]; support?: boolean };
const IDEAS = {
  any: ["Make a three-day workout plan with dumbbells", "Give my board a calmer look", "Turn my recipe into one that serves 8", "Start a list of books I want to read"],
  board: ["Give this board a calmer look", "Add a section for travel", "Put my saves in sections that make sense"],
  food: ["Log two eggs and toast for breakfast", "What did I eat yesterday?", "Work out the calories in my recipe"],
  thing: ["Make this a bit shorter", "Swap something out for me", "Tidy up the names"],
};
const SHOWN = 8;

function Card({ c, onChange }: { c: Change; onChange: (c: Change) => void }) {
  const [busy, setBusy] = useState(""), [err, setErr] = useState(""), [all, setAll] = useState(false);
  async function go(what: "save" | "undo" | "no") {
    setBusy(what); setErr("");
    try { onChange(await call<Change>(`/api/helper/changes/${c.id}`, { do: what })); } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }
  const lines = all ? c.lines : c.lines.slice(0, SHOWN);
  return (
    <article className="hlp-card" aria-label={c.title}>
      <small>{AREAS[c.area]}</small>
      <h3>{c.title}</h3>
      <dl>{lines.map((l, i) => <div key={i}><dt>{l.label}</dt><dd>{l.before && <del>{l.before}</del>}{l.after ? <ins>{l.after}</ins> : <span>Removed</span>}</dd></div>)}</dl>
      {c.lines.length > SHOWN && <button type="button" className="linkish" onClick={() => setAll(!all)}>{all ? "Show less" : `Show all ${c.lines.length} changes`}</button>}
      {c.note && <p className="hlp-note">{c.note}</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="hlp-do" aria-live="polite">
        {c.status === "waiting" && <><button type="button" className="btn primary" disabled={!!busy} onClick={() => go("save")}>{busy === "save" ? "Saving…" : "Save"}</button><button type="button" className="btn" disabled={!!busy} onClick={() => go("no")}>Not now</button></>}
        {c.status === "saving" && <span>Saving…</span>}
        {c.status === "saved" && <><span className="hlp-ok"><Icon name="check" size={18} /> Saved</span><Link className="btn" href={c.href}>See it</Link><button type="button" className="btn" disabled={!!busy} onClick={() => go("undo")}>{busy === "undo" ? "Undoing…" : "Undo"}</button></>}
        {c.status === "undone" && <span>Undone. It&apos;s back to how it was.</span>}
        {c.status === "dropped" && <span>Left as it was.</span>}
      </div>
    </article>
  );
}

function Start({ practice, onStart }: { practice: boolean; onStart: (food: boolean) => Promise<void> }) {
  const [food, setFood] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  return (
    <form className="hlp-start" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await onStart(food); } catch (x) { setErr((x as Error).message); setBusy(false); } }}>
      <h1>Change things by asking</h1>
      <p>Say what you want, like &quot;make Friday&apos;s workout shorter&quot; or &quot;add a travel section to my board&quot;. You see each change before it saves, and you can undo it.</p>
      <h2>What it can see</h2>
      <p>Your boards, plans, recipes and lists, when a request needs them. {practice ? "This is a practice version that runs inside Lively, so nothing goes to another company." : <>To answer you, Lively sends your message and the parts it needs to Anthropic, the company that makes the AI, in the United States.</>}</p>
      <p>It can&apos;t open your journals, messages, bookings, photos or workouts you&apos;ve logged, or anything your friends made.</p>
      <label className="hlp-food"><input type="checkbox" checked={food} onChange={(e) => setFood(e.target.checked)} /><span><b>Let it use my food diary too</b><small>Off unless you tick this. You can change it any time.</small></span></label>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn primary" disabled={busy}>Turn it on</button>
      <p className="muted small">{practice ? "Practice mode: it knows a few phrases." : "It's an AI, so it gets things wrong sometimes. Check a change before you save it."}</p>
    </form>
  );
}

export default function HelperChat({ initial, about, phrases }: { initial: HelperState; about: string | null; phrases?: string[] }) {
  const [on, setOn] = useState(initial.started), [food, setFood] = useState(initial.food), [past, setPast] = useState(initial.changes);
  const [rows, setRows] = useState<Row[]>([]), [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [sure, setSure] = useState(false);
  const newest = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  // Goes to the start of what was just said, and stays put while a card saves.
  useEffect(() => { if (rows.length) newest.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [rows.length]);

  const set = async (i: { on?: boolean; food?: boolean }) => { const s = await call<{ started: boolean; food: boolean }>("/api/helper", i, "PUT"); setOn(s.started); setFood(s.food); };
  const tryTo = async (fn: () => Promise<void>) => { setErr(""); try { await fn(); } catch (e) { setErr((e as Error).message); } };
  async function ask(said: string) {
    const q = said.trim();
    if (!q || busy) return;
    const next: Row[] = [...rows, { from: "me", text: q }];
    setRows(next); setText(""); setBusy(true); setErr("");
    try {
      const a = await call<Answer>("/api/helper", { about, messages: next.filter((r) => r.text).slice(-MAX_TURNS).map(({ from, text }) => ({ from, text })) });
      // A newer idea for the same thing replaces the one still waiting, so the old card stops offering to save.
      const open = a.changes.length && next.some((r) => r.changes?.some((c) => c.status === "waiting")) ? new Set((await call<HelperState>("/api/helper", undefined, "GET")).changes.map((c) => c.id)) : null;
      const before = open ? next.map((r) => ({ ...r, changes: r.changes?.map((c) => (c.status === "waiting" && !open.has(c.id) ? { ...c, status: "dropped" as const } : c)) })) : next;
      setRows([...before, { from: "helper", text: a.text, changes: a.changes, support: a.support }]);
    } catch (e) { setRows(rows); setText(q); setErr((e as Error).message); }
    setBusy(false);
    box.current?.focus();
  }
  const update = (c: Change) => { setRows((rs) => rs.map((r) => ({ ...r, changes: r.changes?.map((x) => (x.id === c.id ? c : x)) }))); setPast((ps) => ps.map((x) => (x.id === c.id ? c : x))); };

  if (!on) return <Start practice={initial.mode === "practice"} onStart={(f) => set({ on: true, food: f })} />;
  const ideas = phrases ?? (about === "food" ? IDEAS.food : about?.startsWith("board") ? IDEAS.board : about ? IDEAS.thing : IDEAS.any);
  return (
    <div className="hlp">
      <header><h1>Helper</h1>{initial.mode === "practice" && <span className="hlp-tag">Practice mode</span>}</header>
      {!rows.length && <>
        <p>What would you like to change? You see it before it saves.</p>
        <div className="hlp-ideas">{ideas.map((x) => <button key={x} type="button" onClick={() => { if (phrases) void ask(x); else { setText(x); box.current?.focus(); } }}>{x}</button>)}</div>
      </>}
      <div className="hlp-talk" role="log" aria-live="polite">
        {rows.map((r, i) => <div key={i} ref={i === rows.length - 1 ? newest : undefined} className={r.from === "me" ? "me" : "it"}>{r.support ? <SupportCard /> : <p>{r.text}</p>}{r.changes?.map((c) => <Card key={c.id} c={c} onChange={update} />)}</div>)}
        {busy && <div className="it"><p className="hlp-wait">Looking at your things…</p></div>}
      </div>
      {err && <p className="error" role="alert">{err}</p>}
      <form className="hlp-ask" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
        <textarea ref={box} rows={1} maxLength={MAX_SAID} value={text} onChange={(e) => setText(e.target.value)} aria-label="What would you like to change?" placeholder="Ask for a change"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(text); } }} />
        <button className="btn primary" disabled={busy || !text.trim()} >Ask</button>
      </form>
      {!rows.length && past.length > 0 && <section className="hlp-past"><h2>Recent changes</h2>{past.slice(0, 10).map((c) => <Card key={c.id} c={c} onChange={update} />)}</section>}
      <details className="hlp-set">
        <summary>What it can see</summary>
        <p>Your boards, plans, recipes and lists. Never your journals, messages, bookings, photos or logged workouts.</p>
        <label className="hlp-food"><input type="checkbox" checked={food} onChange={(e) => void tryTo(() => set({ food: e.target.checked }))} /><span><b>Let it use my food diary</b><small>{food ? "It can read and suggest changes to your diary." : "It can't see your diary."}</small></span></label>
        {sure ? <div className="row"><span>This also clears the list of recent changes. The changes themselves stay.</span><button type="button" className="btn" onClick={() => void tryTo(async () => { await set({ on: false }); setRows([]); setPast([]); setSure(false); })}>Turn it off</button><button type="button" className="btn" onClick={() => setSure(false)}>Keep it</button></div>
          : <button type="button" className="btn" onClick={() => setSure(true)}>Turn the helper off</button>}
      </details>
    </div>
  );
}
