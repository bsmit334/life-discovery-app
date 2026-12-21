"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { CATEGORY_PHOTOS } from "@/lib/photos";
import { CATEGORIES, CATEGORY_LABELS, type Category, type Preferences } from "@/lib/types";

type Opt<T extends string> = { v: T; l: string }[];
const BUDGET: Opt<Preferences["budget"]> = [{ v: "free", l: "Free only" }, { v: "low", l: "Under $25" }, { v: "medium", l: "Up to ~$75" }, { v: "any", l: "Doesn't matter" }];
const ENERGY: Opt<Preferences["energy"]> = [{ v: "low", l: "Chill" }, { v: "medium", l: "In between" }, { v: "high", l: "Get me moving" }, { v: "any", l: "Depends on the day" }];
const SOCIAL: Opt<Preferences["social"]> = [{ v: "solo", l: "Mostly solo" }, { v: "social", l: "With people" }, { v: "either", l: "Either" }];
const TIME: Opt<Preferences["time"]> = [{ v: "evening", l: "Weeknight evenings" }, { v: "weekend", l: "Weekends" }, { v: "flexible", l: "Flexible" }];

function Choice<T extends string>({ label, opts, value, onChange }: { label: string; opts: Opt<T>; value: T; onChange: (v: T) => void }) {
  return (
    <div className="field">
      <label>{label}</label>
      <div className="row">
        {opts.map((o) => <button type="button" key={o.v} className={`pill ${value === o.v ? "on" : ""}`} onClick={() => onChange(o.v)}>{o.l}</button>)}
      </div>
    </div>
  );
}

export default function PreferencesForm({ initial, mode }: { initial: Preferences; mode: "onboarding" | "edit" }) {
  const [p, setP] = useState(initial);
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Preferences>(k: K, v: Preferences[K]) => { setSaved(false); setP({ ...p, [k]: v }); };
  const toggle = (c: Category) => set("interests", p.interests.includes(c) ? p.interests.filter((x) => x !== c) : [...p.interests, c]);

  async function finish() {
    setBusy(true);
    await call("/api/preferences", { ...p, onboarded: true });
    if (mode === "onboarding") {
      const next = new URLSearchParams(window.location.search).get("next") ?? "";
      window.location.href = next.startsWith("/") && !next.startsWith("//") ? next : "/board?welcome=1";
    }
    else { setSaved(true); setBusy(false); }
  }

  const steps = [
    <div key="i">
      <h2 className="center">What sounds fun right now?</h2>
      <p className="muted center">Pick any that catch your eye. We'll still slip in some surprises.</p>
      <div className="tiles">
        {CATEGORIES.map((c) => (
          <button type="button" key={c} className={`tile-pick ${p.interests.includes(c) ? "on" : ""}`} onClick={() => toggle(c)} aria-pressed={p.interests.includes(c)}>
            <img src={CATEGORY_PHOTOS[c]} alt="" />
            <span>{CATEGORY_LABELS[c]}</span>
            <i className="check">✓</i>
          </button>
        ))}
      </div>
    </div>,
    <div key="d">
      <h2 className="center">Tell us a little about you</h2>
      <p className="muted center">Optional. A sentence or two is plenty.</p>
      <div className="field">
        <label htmlFor="day">What does a typical week look like?</label>
        <textarea id="day" placeholder="e.g. Classes or work 9–5, gym twice a week, Netflix most nights…" value={p.typicalDay} onChange={(e) => set("typicalDay", e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="more">What do you want more of?</label>
        <textarea id="more" placeholder="e.g. Meeting people outside work, being outdoors, making things with my hands, cars…" value={p.curiousAbout} onChange={(e) => set("curiousAbout", e.target.value)} />
      </div>
    </div>,
    <div key="p">
      <h2 className="center">The practical stuff</h2>
      <p className="muted center">So ideas actually fit your life.</p>
      <Choice label="Budget for trying something new" opts={BUDGET} value={p.budget} onChange={(v) => set("budget", v)} />
      <Choice label="Energy level" opts={ENERGY} value={p.energy} onChange={(v) => set("energy", v)} />
      <Choice label="Solo or social?" opts={SOCIAL} value={p.social} onChange={(v) => set("social", v)} />
      <Choice label="When are you usually free?" opts={TIME} value={p.time} onChange={(v) => set("time", v)} />
    </div>,
  ];

  if (mode === "edit") {
    return (
      <div className="stack">
        {steps.map((s, i) => <div key={i} className="panel">{s}</div>)}
        <button className="btn primary block" disabled={busy} onClick={finish}>{saved ? "Saved ✓" : "Save preferences"}</button>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="progress"><div style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
      <div>{steps[step]}</div>
      <div className="row between" style={{ marginTop: 20 }}>
        {step === 0 ? <button className="btn" onClick={finish} disabled={busy}>Skip for now</button> : <button className="btn" onClick={() => setStep(step - 1)}>Back</button>}
        {step < steps.length - 1
          ? <button className="btn dark" onClick={() => setStep(step + 1)}>Next</button>
          : <button className="btn primary" disabled={busy} onClick={finish}>Start my Life Board</button>}
      </div>
    </div>
  );
}
