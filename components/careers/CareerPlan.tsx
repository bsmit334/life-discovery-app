"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Career, Step } from "@/lib/careers/types";
import { usePlans } from "./usePlans";

function StepRow({ s, k, on, tracking, toggle, n }: { s: Step; k: string; on: boolean; tracking: boolean; toggle: (k: string) => void; n?: number }) {
  return (
    <li className={`cstep ${on ? "done" : ""}`}>
      {tracking ? (
        <button type="button" className="cstep-check" aria-pressed={on} aria-label={on ? `Mark "${s.title}" not done` : `Mark "${s.title}" done`} onClick={() => toggle(k)}>{on ? "✓" : ""}</button>
      ) : (
        <span className="cstep-num" aria-hidden>{n ?? "•"}</span>
      )}
      <div>
        <b>{s.title}</b>
        {s.detail && <p className="small" style={{ margin: "2px 0 0" }}>{s.detail}</p>}
        {s.link && <a className="link small" href={s.link.url} target="_blank" rel="noopener noreferrer">{s.link.label} ↗</a>}
      </div>
    </li>
  );
}

export default function CareerPlan({ career }: { career: Career }) {
  const { plans, ready, start, stop, toggle } = usePlans();
  const [toast, setToast] = useState("");
  const [saved, setSaved] = useState(false);
  const plan = plans[career.id];
  const tracking = ready && !!plan;
  const total = career.tryThisWeek.length + career.steps.length;
  const done = plan?.done.length ?? 0;
  const pct = Math.round((done / total) * 100);
  const flip = (k: string) => toggle(career.id, k);

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 2200);
  }
  async function saveToBoard() {
    try {
      const notes = [
        career.oneLiner,
        "",
        "This week:",
        ...career.tryThisWeek.map((s) => `- ${s.title}`),
        "",
        "Route in Ontario:",
        ...career.steps.map((s, i) => `${i + 1}. ${s.title}`),
      ].join("\n");
      await call("/api/board", { title: `Career: ${career.title}`, theme: "career", notes, state: "curious" });
      setSaved(true);
      flash("Saved to your Life Board");
    } catch (e) {
      flash((e as Error).message);
    }
  }

  return (
    <>
      <div className="cplan-bar">
        {tracking ? (
          <>
            <div style={{ flex: 1, minWidth: 160 }}>
              <b>{done === total ? "Path complete. Huge." : `${done} of ${total} steps done`}</b>
              <div className="cprog big"><span style={{ width: `${pct}%` }} /></div>
            </div>
            <button type="button" className="btn sm" onClick={() => stop(career.id)}>Stop tracking</button>
          </>
        ) : (
          <>
            <div style={{ flex: 1, minWidth: 160 }}>
              <b>Curious? Make it a plan.</b>
              <div className="muted small">Tick off steps as you go. Your progress shows on the Careers page.</div>
            </div>
            <button type="button" className="btn primary" onClick={() => { start(career.id); flash("Plan started. Start with this week's steps"); }}>Start this path</button>
          </>
        )}
        <button type="button" className="btn sm" disabled={saved} onClick={saveToBoard}>{saved ? "On your Life Board" : "Save to Life Board"}</button>
      </div>

      <section className="cblock try">
        <h2>🔥 Try it this week</h2>
        <p className="muted small" style={{ marginTop: -4 }}>Small, free or cheap ways to find out if you'll love it before you commit.</p>
        <ol className="csteps">
          {career.tryThisWeek.map((s, i) => <StepRow key={i} s={s} k={`try-${i}`} on={!!plan?.done.includes(`try-${i}`)} tracking={tracking} toggle={flip} />)}
        </ol>
      </section>

      <section className="cblock">
        <h2>🧭 How to get there in Ontario</h2>
        <ol className="csteps">
          {career.steps.map((s, i) => <StepRow key={i} n={i + 1} s={s} k={`step-${i}`} on={!!plan?.done.includes(`step-${i}`)} tracking={tracking} toggle={flip} />)}
        </ol>
      </section>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
