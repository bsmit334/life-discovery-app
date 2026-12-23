"use client";
import { cityToday } from "@/lib/dates";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import { announceSaved } from "@/components/SaveSheet";
import { daysUntil } from "@/lib/careers/roadmap";
import { usePlans } from "@/components/careers/usePlans";
import type { HustlePhaseView } from "@/lib/hustles";
import { outHref, outRel } from "@/lib/affiliate";

const when = (d: string) => {
  const n = daysUntil(d);
  const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  return n < 0 ? `Target was ${label}` : n === 0 ? "Target is today" : `${n} days to go (${label})`;
};

/** The step-by-step roadmap for one side hustle: start it, tick steps off, set a target date. Saved to the account and shown on the Life Board. */
export default function HustlePlan({ planId, activityId, phases }: { planId: string; activityId: string; phases: HustlePhaseView[] }) {
  const { plans, ready, error, start, update, stop, toggle } = usePlans();
  const [toast, setToast] = useState("");
  const [date, setDate] = useState("");
  const plan = plans[planId];
  const tracking = ready && !!plan;
  const steps = phases.flatMap((p) => p.steps);
  const done = plan ? steps.filter((s) => plan.done.includes(s.key)).length : 0;
  const pct = steps.length ? Math.round((done / steps.length) * 100) : 0;
  const next = plan ? steps.find((s) => !plan.done.includes(s.key)) : undefined;

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 2400);
  }
  async function begin() {
    await start(planId, { targetDate: date || null });
    // Also pin it to the Life Board so it shows with everything else you want to try.
    await call("/api/board", { activityId, state: "planning" }).catch(() => {});
    announceSaved({ activityId }, "Roadmap saved");
  }

  return (
    <>
      <div className="cplan-bar">
        {tracking ? (
          <>
            <div style={{ flex: 1, minWidth: 180 }}>
              <b>{done === steps.length ? "Roadmap complete. Well done." : `${done} of ${steps.length} steps done`}</b>
              <div className="cprog big"><span style={{ width: `${pct}%` }} /></div>
              <div className="muted small">{plan.targetDate ? when(plan.targetDate) : "No target date"}{next ? ` · Next: ${next.title}` : ""}</div>
            </div>
            <input type="date" aria-label="Target date" value={plan.targetDate ?? ""} min={cityToday()} onChange={(e) => update(planId, { targetDate: e.target.value || null })} style={{ width: "auto" }} />
            <Link href="/board#roadmaps" className="btn sm">Life Board</Link>
            <button type="button" className="btn sm" onClick={() => { stop(planId); flash("Roadmap removed"); }}>Stop</button>
          </>
        ) : (
          <>
            <div style={{ flex: 1, minWidth: 180 }}>
              <b>Make this your roadmap</b>
              <div className="muted small">Save it to your Life Board, pick a date to aim for, and tick off each step as you go.</div>
            </div>
            <input type="date" aria-label="Target date (optional)" value={date} min={cityToday()} onChange={(e) => setDate(e.target.value)} style={{ width: "auto" }} />
            <button type="button" className="btn primary" disabled={!ready} onClick={begin}>Start my roadmap</button>
          </>
        )}
      </div>
      {error && <p className="small" style={{ color: "var(--bad)" }}>{error}</p>}

      <section className="cblock" id="roadmap">
        <h2>Step by step</h2>
        <div className="cphases">
          {phases.map((ph, pi) => (
            <div key={ph.title} className={`cphase ${pi === 0 ? "try" : ""}`}>
              <div className="cphase-head">
                <span className="cphase-num">{pi + 1}</span>
                <div>
                  <h3>{ph.title}</h3>
                  <p className="muted small">{ph.blurb}</p>
                </div>
              </div>
              <ol className="csteps">
                {ph.steps.map((s, i) => {
                  const on = !!plan?.done.includes(s.key);
                  return (
                    <li key={s.key} className={`cstep ${on ? "done" : ""}`}>
                      {tracking ? (
                        <button type="button" className="cstep-check" aria-pressed={on} aria-label={on ? `Mark "${s.title}" not done` : `Mark "${s.title}" done`} onClick={() => toggle(planId, s.key)}>{on ? "✓" : ""}</button>
                      ) : (
                        <span className="cstep-num" aria-hidden>{i + 1}</span>
                      )}
                      <div>
                        <b>{s.title}</b>
                        {s.detail && <p className="small" style={{ margin: "2px 0 0" }}>{s.detail}</p>}
                        {s.link && <a className="link small" href={outHref(s.link.url, { src: "hustle" })} target="_blank" rel={outRel(s.link.url)}>{s.link.label} ↗︎</a>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </section>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
