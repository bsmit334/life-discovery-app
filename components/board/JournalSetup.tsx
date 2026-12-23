"use client";
// Starting a journal, or changing how one looks and what it asks. The page at the top changes as you go.
import { useState, type CSSProperties } from "react";
import Icon from "../Icon";
import Mood from "./Mood";
import { newPieceRow } from "@/lib/boardPieces";
import { JOURNAL_FONTS, JOURNAL_KITS, MAX_QUESTIONS, PAGE_COLOURS, PAPERS, cleanJournal, inkOn, type Every, type Journal, type JournalFont, type Paper } from "@/lib/journalKinds";

/** The page's colours and writing, as CSS variables. follow is the board's own paper. */
export function pageVars(j: Pick<Journal, "color" | "font">, follow = "#fbfaf6"): CSSProperties {
  const paper = j.color ?? follow;
  return { "--jp": paper, "--ji": inkOn(paper), "--jf": JOURNAL_FONTS[j.font].family } as CSSProperties;
}

export default function JournalSetup({ journal, follow, onSave, onRemove, onClose }: {
  /** The journal being changed. Left out for a new one. */
  journal?: Journal; follow?: string;
  onSave: (j: Journal) => Promise<void>; onRemove?: () => Promise<void>; onClose: () => void;
}) {
  const [j, setJ] = useState<Journal | null>(journal ?? null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (p: Partial<Journal>) => setJ((c) => (c ? { ...c, ...p } : c));
  const title = !j ? "Start a journal" : journal ? "Customize your journal" : "Make it yours";
  const withNew = (c: Journal): Journal => (q.trim() && c.questions.length < MAX_QUESTIONS ? { ...c, questions: [...c.questions, { id: newPieceRow(), text: q.trim() }] } : c);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await fn(); } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const pills = <K extends string>(label: string, of: Record<K, string>, on: K, pick: (k: K) => void) => (
    <div className="field"><label>{label}</label><div className="pills ps-wrap" role="group" aria-label={label}>
      {(Object.keys(of) as K[]).map((k) => <button key={k} type="button" className={`pill ${on === k ? "on" : ""}`} aria-pressed={on === k} onClick={() => pick(k)}>{of[k]}</button>)}
    </div></div>
  );
  const own = !!j?.color && !PAGE_COLOURS.includes(j.color);
  return (
    <div className="modal-back" onClick={() => !busy && onClose()}>
      <div className="modal stack ps-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {!j && (
          <>
            <div className="js-kits">
              {JOURNAL_KITS.map((k) => (
                <button key={k.id} onClick={() => setJ(k.journal)}>
                  <span className={`js-mini jpaper-${k.journal.paper}`} style={pageVars(k.journal)}><b>{k.label}</b></span>
                  <small>{k.hint}</small>
                </button>
              ))}
            </div>
            <p className="muted small" style={{ margin: 0 }}><Icon name="lock" size={12} /> Pick one to start from, then change anything. Only you can open it, even on a board you share.</p>
          </>
        )}
        {j && (
          <>
            <div className={`js-preview jpaper-${j.paper}`} style={pageVars(j, follow)} aria-hidden>
              <b>{j.title || "Your journal"}</b>
              {j.mood && <span className="js-faces">{[1, 2, 3, 4, 5].map((n) => <Mood key={n} n={n} size={20} />)}</span>}
              <p>{j.questions[0]?.text ?? (j.every === "week" ? "This week I..." : "Today I...")}</p>
            </div>
            <div className="field"><label htmlFor="js-t">Name</label><input id="js-t" maxLength={60} value={j.title} onChange={(e) => set({ title: e.target.value })} /></div>
            {pills<Every>("A new page every", { day: "Day", week: "Week" }, j.every, (every) => set({ every, ...(j.title === "Daily journal" && every === "week" ? { title: "Weekly journal" } : j.title === "Weekly journal" && every === "day" ? { title: "Daily journal" } : {}) }))}
            {journal && journal.every !== j.every && <p className="muted small" style={{ margin: "8px 0 0" }}>The pages you've written stay as they are. You'll find them under Look back.</p>}
            <div className="field"><label>Page colour</label>
              <div className="js-colours" role="group" aria-label="Page colour">
                <button type="button" className={`js-follow ${j.color === null ? "on" : ""}`} aria-pressed={j.color === null} onClick={() => set({ color: null })}>Match board</button>
                {PAGE_COLOURS.map((c, n) => <button key={c} type="button" className={j.color === c ? "on" : ""} aria-pressed={j.color === c} aria-label={`Colour ${n + 1}`} style={{ background: c }} onClick={() => set({ color: c })} />)}
                <label className={own ? "on" : ""} style={own ? { background: j.color! } : undefined}><input type="color" value={j.color ?? "#fbfaf6"} aria-label="Your own colour" onChange={(e) => set({ color: e.target.value })} /></label>
              </div>
            </div>
            {pills<Paper>("Paper", PAPERS, j.paper, (paper) => set({ paper }))}
            <div className="field"><label>Writing</label><div className="pills ps-wrap" role="group" aria-label="Writing">
              {(Object.keys(JOURNAL_FONTS) as JournalFont[]).map((k) => <button key={k} type="button" className={`pill ${j.font === k ? "on" : ""}`} aria-pressed={j.font === k} style={{ fontFamily: JOURNAL_FONTS[k].family }} onClick={() => set({ font: k })}>{JOURNAL_FONTS[k].label}</button>)}
            </div></div>
            <div className="field"><label>Questions to answer each {j.every} (optional)</label>
              <div className="pc-rows">
                {j.questions.map((x) => (
                  <div key={x.id} className="pc-row">
                    <input value={x.text} maxLength={120} aria-label="Question" onChange={(e) => set({ questions: j.questions.map((y) => (y.id === x.id ? { ...y, text: e.target.value } : y)) })} />
                    <button type="button" className="icon-btn" aria-label={`Remove ${x.text}`} onClick={() => set({ questions: j.questions.filter((y) => y.id !== x.id) })}><Icon name="x" size={14} /></button>
                  </div>
                ))}
                {j.questions.length < MAX_QUESTIONS && (
                  <div className="pc-row">
                    <input value={q} maxLength={120} placeholder="e.g. What made me laugh?" aria-label="New question" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setJ(withNew(j)); setQ(""); } }} />
                    <button type="button" className="btn sm" disabled={!q.trim()} onClick={() => { setJ(withNew(j)); setQ(""); }}>Add</button>
                  </div>
                )}
              </div>
            </div>
            <div className="field"><label>On each page</label>
              {([["mood", `How the ${j.every} felt`], ["photos", "Photos"], ["did", "What you did in Lively, to write about"], ["cover", "Show my newest page photo on the board"]] as const).map(([k, label]) => (
                <label key={k} className="tick"><input type="checkbox" checked={j[k]} onChange={(e) => set({ [k]: e.target.checked })} /> <span>{label}</span></label>
              ))}
            </div>
            {error && <p className="pc-error" role="alert">{error}</p>}
            <div className="row">
              <button className="btn primary" disabled={busy} onClick={() => run(() => onSave(cleanJournal(withNew(j))))}>{journal ? "Save" : "Start journal"}</button>
              {!journal && <button className="btn" disabled={busy} onClick={() => setJ(null)}>Back</button>}
              {onRemove && <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} disabled={busy}
                onClick={() => { if (window.confirm(`Delete "${journal!.title}" and every page in it? This can't be undone.`)) void run(onRemove); }}>Delete</button>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
