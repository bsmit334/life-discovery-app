"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";

const MISS = [
  { id: "very", label: "Very disappointed" },
  { id: "somewhat", label: "Somewhat disappointed" },
  { id: "not", label: "Not disappointed, I'd find other ways" },
];
const TRIED = [
  { id: "yes", label: "Yes, I've tried something new" },
  { id: "planning", label: "Not yet, but I've planned something" },
  { id: "no", label: "No, not yet" },
];
const USEFUL = ["Not useful", "A little", "Somewhat", "Very", "Extremely"];
const SNOOZE_KEY = "lively.survey.snoozedUntil";

function Choice({ name, options, value, onChange }: { name: string; options: { id: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="stack" style={{ gap: 6 }} role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <button type="button" key={o.id} role="radio" aria-checked={value === o.id} className={`chip ${value === o.id ? "on" : ""}`} style={{ textAlign: "left", padding: "10px 14px", fontSize: 14 }} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SurveyForm({ onDone }: { onDone?: () => void }) {
  const [a, setA] = useState({ miss: "", usefulness: 0, triedNew: "", mainBenefit: "", improve: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await call("/api/survey", a);
      setDone(true);
      onDone?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (done) return <p style={{ margin: 0 }}><b>Thank you.</b> Your answers go straight to the small team building Lively and shape what we work on next.</p>;
  return (
    <form onSubmit={submit} className="stack">
      <div>
        <h3 style={{ margin: "0 0 8px" }}>1. How would you feel if you could no longer use Lively?</h3>
        <Choice name="How would you feel" options={MISS} value={a.miss} onChange={(miss) => setA({ ...a, miss })} />
      </div>
      <div>
        <h3 style={{ margin: "0 0 8px" }}>2. How useful has Lively been for finding things to try?</h3>
        <div className="row" style={{ gap: 6 }} role="radiogroup" aria-label="Usefulness">
          {USEFUL.map((l, i) => (
            <button type="button" key={l} role="radio" aria-checked={a.usefulness === i + 1} className={`chip ${a.usefulness === i + 1 ? "on" : ""}`} onClick={() => setA({ ...a, usefulness: i + 1 })}>
              {i + 1} · {l}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 style={{ margin: "0 0 8px" }}>3. Has Lively helped you try something for the first time?</h3>
        <Choice name="Tried something new" options={TRIED} value={a.triedNew} onChange={(triedNew) => setA({ ...a, triedNew })} />
      </div>
      <div className="field">
        <label htmlFor="sv-benefit">What's the main thing you get from Lively? (optional)</label>
        <textarea id="sv-benefit" rows={2} maxLength={1000} value={a.mainBenefit} onChange={(e) => setA({ ...a, mainBenefit: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="sv-improve">What would make it better for you? (optional)</label>
        <textarea id="sv-improve" rows={2} maxLength={1000} value={a.improve} onChange={(e) => setA({ ...a, improve: e.target.value })} />
      </div>
      {error && <p className="error">{error}</p>}
      <button className="btn primary" disabled={busy || !a.miss || !a.usefulness || !a.triedNew}>Send answers</button>
      <p className="muted small" style={{ margin: 0 }}>Only the Lively team sees your answers. Comments are shown to admins without your name.</p>
    </form>
  );
}

/** Home page prompt. Shows only when the server says the survey is due and it isn't snoozed. */
export default function PilotSurveyPrompt() {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const until = Number(localStorage.getItem(SNOOZE_KEY) || 0);
    if (until < Date.now()) setVisible(true);
  }, []);
  if (!visible) return null;
  const snooze = () => {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + 7 * 864e5));
    setVisible(false);
  };
  return (
    <div className="panel stack" style={{ margin: "0 4px 20px" }}>
      <div className="row between" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <div>
          <h2 style={{ margin: 0 }}>Would you miss Lively?</h2>
          <p className="muted" style={{ margin: "4px 0 0" }}>Three quick questions about the pilot. Takes under a minute.</p>
        </div>
        {!open && <button className="btn sm" onClick={snooze} aria-label="Ask me later">Later</button>}
      </div>
      {open ? <SurveyForm /> : (
        <div className="row">
          <button className="btn primary" onClick={() => setOpen(true)}>Answer now</button>
          <Link href="/feedback" className="btn">Open full page</Link>
        </div>
      )}
    </div>
  );
}
