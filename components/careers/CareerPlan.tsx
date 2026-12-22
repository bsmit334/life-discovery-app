"use client";
import { cityToday } from "@/lib/dates";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import type { Career, Specialty } from "@/lib/careers/types";
import type { CityId } from "@/lib/cities";
import { daysUntil, progress, roadmap, type RoadmapItem } from "@/lib/careers/roadmap";
import { usePlans } from "./usePlans";
import { outHref, outRel } from "@/lib/affiliate";

function ItemRow({ s, on, tracking, toggle, n }: { s: RoadmapItem; on: boolean; tracking: boolean; toggle: (k: string) => void; n?: number }) {
  return (
    <li className={`cstep ${on ? "done" : ""}`}>
      {tracking ? (
        <button type="button" className="cstep-check" aria-pressed={on} aria-label={on ? `Mark "${s.title}" not done` : `Mark "${s.title}" done`} onClick={() => toggle(s.key)}>{on ? "✓" : ""}</button>
      ) : (
        <span className="cstep-num" aria-hidden>{n ?? "•"}</span>
      )}
      <div>
        <b>{s.title}</b>
        {s.detail && <p className="small" style={{ margin: "2px 0 0" }}>{s.detail}</p>}
        {s.link && <a className="link small" href={outHref(s.link.url, { src: "career" })} target="_blank" rel={outRel(s.link.url)}>{s.link.label} ↗︎</a>}
      </div>
    </li>
  );
}

function groupTypes(list: Specialty[]) {
  const groups: { name: string; items: Specialty[] }[] = [];
  for (const s of list) {
    const name = s.group ?? "";
    const g = groups.find((x) => x.name === name) ?? groups[groups.push({ name, items: [] }) - 1];
    g.items.push(s);
  }
  return groups;
}

const when = (d: string) => {
  const n = daysUntil(d);
  const label = new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: "short", year: "numeric" });
  return n < 0 ? `Target was ${label}` : n < 60 ? `${n} days to go (${label})` : `${Math.round(n / 30.4)} months to go (${label})`;
};

/** Types of this career, the plan builder, and the roadmap you can tick off. `children` sits between the types and the plan. */
export default function CareerPlan({ career, children, city = "london" }: { career: Career; children?: ReactNode; city?: CityId }) {
  const { plans, ready, error, start, update, stop, toggle } = usePlans();
  const [building, setBuilding] = useState(false);
  const [draft, setDraft] = useState<{ specialtyId: string; targetDate: string }>({ specialtyId: "", targetDate: "" });
  const [toast, setToast] = useState("");
  const [allTypes, setAllTypes] = useState(false);
  const plan = plans[career.id];
  const tracking = ready && !!plan;
  const types = career.specialties ?? [];
  const pick = tracking ? plan.specialtyId : draft.specialtyId || null;
  const phases = roadmap(career, pick, city);
  const prog = plan ? progress(career, plan) : null;
  const flip = (k: string) => toggle(career.id, k);
  const chosen = types.find((t) => t.id === pick);
  const showAll = allTypes || types.length <= 8 || types.findIndex((x) => x.id === pick) >= 6;

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 2400);
  }
  function openBuilder(specialtyId?: string) {
    setDraft({ specialtyId: specialtyId ?? plan?.specialtyId ?? "", targetDate: plan?.targetDate ?? "" });
    setBuilding(true);
  }
  function choose(id: string) {
    if (tracking) {
      update(career.id, { specialtyId: plan.specialtyId === id ? null : id });
      flash(plan.specialtyId === id ? "Type removed from your roadmap" : "Roadmap updated");
    } else openBuilder(id);
  }
  function save() {
    const patch = { specialtyId: draft.specialtyId || null, targetDate: draft.targetDate || null };
    if (tracking) update(career.id, patch);
    else start(career.id, patch);
    setBuilding(false);
    flash(tracking ? "Plan updated" : "Roadmap started. It's on your Life Board too");
  }

  return (
    <>
      {types.length > 0 && (
        <section className="cblock">
          <h2>Types of {career.title.replace(/ \(.*\)$/, "").toLowerCase()}</h2>
          <p className="muted small" style={{ marginTop: -4 }}>{types.length} directions within this career, and the extra training each one takes. Pick one to add it to your plan.</p>
          {groupTypes(showAll ? types : types.slice(0, 6)).map((g) => (
            <div key={g.name || "all"} className="ctypes-group">
              {g.name && <h3 className="ctypes-head">{g.name}</h3>}
              <div className="ctypes">
                {g.items.map((t) => {
                  const on = pick === t.id;
                  return (
                    <div key={t.id} className={`ctype ${on ? "on" : ""}`}>
                      <b>{t.name}</b>
                      <p className="small">{t.what}</p>
                      <p className="small muted"><span className="ctype-label">How:</span> {t.path}</p>
                      <button type="button" className={`btn sm ${on ? "primary" : ""}`} onClick={() => choose(t.id)} aria-pressed={on}>{on ? "In your plan" : "Plan this path"}</button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {!showAll && (
            <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => setAllTypes(true)}>Show all {types.length} types</button>
          )}
        </section>
      )}

      {children}

      <div className="cplan-bar">
        {tracking && prog ? (
          <>
            <div style={{ flex: 1, minWidth: 180 }}>
              <b>{prog.done === prog.total ? "Roadmap complete. Huge." : `${prog.done} of ${prog.total} steps done`}{chosen ? ` · ${chosen.name}` : ""}</b>
              <div className="cprog big"><span style={{ width: `${prog.pct}%` }} /></div>
              <div className="muted small">
                {plan.targetDate ? when(plan.targetDate) : "No target date yet"}
                {prog.next ? ` · Next: ${prog.next.title}` : ""}
              </div>
            </div>
            <button type="button" className="btn sm" onClick={() => openBuilder()}>Edit plan</button>
            <Link href="/board?tab=design#roadmaps" className="btn sm">Life Board</Link>
            <button type="button" className="btn sm" onClick={() => { stop(career.id); flash("Plan removed"); }}>Stop</button>
          </>
        ) : (
          <>
            <div style={{ flex: 1, minWidth: 180 }}>
              <b>Build your plan</b>
              <div className="muted small">{types.length ? "Pick a type, set a target date, and tick off the roadmap as you go." : "Set a target date and tick off the roadmap as you go."} It shows on your Life Board.</div>
            </div>
            <button type="button" className="btn primary" disabled={!ready} onClick={() => openBuilder()}>Build my plan</button>
          </>
        )}
      </div>

      {building && (
        <section className="cbuilder" aria-label="Plan builder">
          {types.length > 0 && (
            <label className="field">
              <span>Which type of {career.title.replace(/ \(.*\)$/, "").toLowerCase()}?</span>
              <select value={draft.specialtyId} onChange={(e) => setDraft({ ...draft, specialtyId: e.target.value })}>
                <option value="">Not sure yet</option>
                {groupTypes(types).map((g) =>
                  g.name ? (
                    <optgroup key={g.name} label={g.name}>{g.items.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>
                  ) : (
                    g.items.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)
                  ),
                )}
              </select>
            </label>
          )}
          <label className="field">
            <span>When do you want to be working in it? (optional)</span>
            <input type="date" value={draft.targetDate} min={cityToday()} onChange={(e) => setDraft({ ...draft, targetDate: e.target.value })} />
          </label>
          <p className="muted small" style={{ margin: 0 }}>Typical time to start: {career.timeToStart}.</p>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn primary" onClick={save}>{tracking ? "Save plan" : "Start my roadmap"}</button>
            <button type="button" className="btn" onClick={() => setBuilding(false)}>Cancel</button>
          </div>
        </section>
      )}
      {error && <p className="small" style={{ color: "var(--bad)" }}>{error}</p>}

      <section className="cblock" id="roadmap">
        <h2>Your roadmap</h2>
        <p className="muted small" style={{ marginTop: -4 }}>{tracking ? "Tick steps off as you go. Your progress saves to your account." : "From trying it out to your first job and beyond. Build a plan to track it."}</p>
        <div className="cphases">
          {phases.map((ph, pi) => (
            <div key={ph.id} className={`cphase ${ph.id === "explore" ? "try" : ""}`}>
              <div className="cphase-head">
                <span className="cphase-num">{pi + 1}</span>
                <div>
                  <h3>{ph.title}</h3>
                  <p className="muted small">{ph.blurb}</p>
                </div>
              </div>
              {ph.items.length > 0 ? (
                <ol className="csteps">
                  {ph.items.map((s, i) => <ItemRow key={s.key} s={s} n={i + 1} on={!!plan?.done.includes(s.key)} tracking={tracking} toggle={flip} />)}
                </ol>
              ) : (
                <button type="button" className="btn sm" onClick={() => { setAllTypes(true); document.querySelector(".ctypes")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>See the types</button>
              )}
            </div>
          ))}
        </div>
      </section>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
