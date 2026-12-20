"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import SupportCard from "./SupportCard";

export default function ReflectionForm({ boardItemId, title, onDone }: { boardItemId?: string; title?: string; onDone: () => void }) {
  const [enjoyment, setEnjoyment] = useState(0);
  const [again, setAgain] = useState<boolean | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [support, setSupport] = useState(false);

  async function submit() {
    if (!enjoyment) return setError("Tap a rating first.");
    const r = await call<{ showSupport: boolean }>("/api/reflections", { boardItemId, enjoyment, wouldDoAgain: !!again, text: title && !boardItemId ? `${title}: ${text}` : text });
    if (r.showSupport) setSupport(true);
    else onDone();
  }

  if (support) {
    return (
      <div className="stack">
        <p>Saved. Thanks for writing that down.</p>
        <SupportCard />
        <button className="btn dark block" onClick={onDone}>Close</button>
      </div>
    );
  }

  return (
    <div className="stack">
      <label>How was it?</label>
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} of 5`} onClick={() => setEnjoyment(n)}>{n <= enjoyment ? "★" : "☆"}</button>
        ))}
      </div>
      <label>Would you do it again?</label>
      <div className="row">
        <button type="button" className={`pill ${again === true ? "on" : ""}`} onClick={() => setAgain(true)}>Yes</button>
        <button type="button" className={`pill ${again === false ? "on" : ""}`} onClick={() => setAgain(false)}>Probably not</button>
      </div>
      <label htmlFor="refl">Anything you want to remember? (optional)</label>
      <textarea id="refl" value={text} onChange={(e) => setText(e.target.value)} placeholder="What surprised you? Who were you with? What would you try next?" />
      {error && <p className="error">{error}</p>}
      <button className="btn primary block" onClick={submit}>Save to my Journey</button>
    </div>
  );
}
