"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import { announceSaved } from "@/components/SaveSheet";
import { usePlans } from "@/components/careers/usePlans";
import { flowFromPhases } from "@/lib/flow";
import type { SkillVideo } from "@/lib/skillVideos";
import MoveVideos from "@/components/skills/MoveVideos";
import type { WeekView } from "@/lib/programs";

export interface MoveView { /** Its skill (lib/skills.ts), when it's a move from our guide. */ skill?: string; name: string; works: string; how: string; swap: string; watch: string; sets: string[]; rest?: string; note?: string }
export interface SessionView { id: string; name: string; time: string; about?: string; warmup: string[]; moves: MoveView[] }
interface Props { planId: string; /** The listing to pin to the Life Board, for a built-in program. */ activityId?: string; /** Someone else's plan: shown in place of the start button. */ notYours?: React.ReactNode; weeks: WeekView[]; sessions: SessionView[]; tests: string[]; title: string; href: string; canChart: boolean; /** Members' videos by skill. */ videos?: Record<string, SkillVideo[]>; guest?: boolean }

/** The plan itself: pick a week, tick off sessions, open each workout. Progress is saved to the account and shown on the Life Board. */
export default function ProgramPlan({ planId, activityId, notYours, weeks, sessions, tests, title, href, canChart, videos = {}, guest = true }: Props) {
  const { plans, ready, error, start, update, stop, toggle } = usePlans();
  const plan = plans[planId];
  const tracking = ready && !!plan;
  const all = weeks.flatMap((w) => w.days.map((d) => ({ ...d, week: w.n })));
  const done = plan ? all.filter((d) => plan.done.includes(d.key)).length : 0;
  const next = plan ? all.find((d) => !plan.done.includes(d.key)) : undefined;
  const [openMoves, setOpenMoves] = useState<string[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const strip = useRef<HTMLDivElement>(null);
  const current = next?.week ?? 1;
  const week = weeks[(picked ?? current) - 1];
  // Workouts used this week, in order, each once.
  const ids = [...new Set(week.days.flatMap((d) => (d.session ? [d.session] : [])))];
  const [open, setOpen] = useState<string | null>(null);
  const shown = ids.includes(open ?? "") ? open : week.days.find((d) => d.session && !plan?.done.includes(d.key))?.session ?? ids[0];
  const session = sessions.find((s) => s.id === shown);

  useEffect(() => {
    // Bring this week into view inside the strip without moving the page.
    const el = strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && strip.current) strip.current.scrollLeft = el.offsetLeft - strip.current.offsetLeft - 60;
  }, [week.n]);

  function flash(m: string) {
    setToast(m);
    setTimeout(() => setToast(""), 2400);
  }
  async function begin() {
    await start(planId);
    // Also pin it to the Life Board so it shows with everything else you're planning.
    if (activityId) await call("/api/board", { activityId, state: "planning" }).catch(() => {});
    if (activityId) announceSaved({ activityId }, "Program saved");
    else flash("Tracking on. It's on your Life Board under Training");
  }
  const [charted, setCharted] = useState(false);
  const [busy, setBusy] = useState(false);
  // The program as a flow chart on the Life Board: one step per phase, its weeks inside as to-dos.
  async function chart() {
    setBusy(true);
    const phases = [...new Set(weeks.map((w) => w.phase))].map((ph) => {
      const mine = weeks.filter((w) => w.phase === ph);
      return {
        title: `${mine[0].phaseName}: ${mine.length > 1 ? `weeks ${mine[0].n} to ${mine.at(-1)!.n}` : `week ${mine[0].n}`}`,
        steps: mine.map((w) => ({ title: `Week ${w.n}: ${w.days.length} sessions`, done: !!plan && w.days.every((d) => plan.done.includes(d.key)) })),
      };
    });
    try {
      await call("/api/board/blocks", { section: "movement", kind: "flow", data: flowFromPhases({ goal: title, href, phases }) });
      setCharted(true);
      flash("Flow chart added to your Life Board");
    } catch (e) {
      flash(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
    setBusy(false);
  }
  function openSession(id: string) {
    setOpen(id);
    document.getElementById("workout")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  const pct = Math.round((done / all.length) * 100);

  return (
    <>
      <div className="cplan-bar" id="plan">
        {tracking ? (
          <>
            <div style={{ flex: 1, minWidth: 180 }}>
              <b>{next ? `Week ${next.week} of ${weeks.length}` : `${activityId ? "Program" : "Plan"} finished. Well done.`}</b>
              <div className="cprog big"><span style={{ width: `${pct}%` }} /></div>
              <div className="muted small">{done} of {all.length} sessions done{next ? ` · Next: ${next.title}` : ""}</div>
            </div>
            <Link href="/board#roadmaps" className="btn sm">Life Board</Link>
          </>
        ) : (
          <>
            <div style={{ flex: 1, minWidth: 180 }}>
              <b>{activityId ? "Follow this program" : "Follow this plan"}</b>
              <div className="muted small">Tick off each session, keep your numbers in one place, and see it on your Life Board. Miss a day? Just carry on where you left off.</div>
            </div>
            {notYours ?? <button type="button" className="btn primary" disabled={!ready} onClick={begin}>{activityId ? "Start program" : "Start plan"}</button>}
          </>
        )}
      </div>
      {error && <p className="small" role="alert" style={{ color: "var(--bad)" }}>{error}</p>}

      <section className="cblock" id="weeks">
        <h2>Week by week</h2>
        <div className="week-strip" ref={strip} role="group" aria-label="Pick a week">
          {weeks.map((w) => {
            const full = !!plan && w.days.every((d) => plan.done.includes(d.key));
            return <button key={w.n} type="button" aria-pressed={w.n === week.n} aria-label={`Week ${w.n}${full ? ", done" : ""}`} className={`week-btn ${w.n === week.n ? "on" : ""} ${full ? "full" : ""}`} onClick={() => setPicked(w.n)}>{w.n}</button>;
          })}
        </div>
        <div className="week-card">
          <h3>Week {week.n} {week.phaseName && <span className="chip static mini">{week.phaseName}</span>}</h3>
          {week.focus && <p className="small">{week.focus}</p>}
          {!week.days.length && <p className="small muted">Nothing planned this week.</p>}
          <ol className="csteps">
            {week.days.map((d, i) => {
              const on = !!plan?.done.includes(d.key);
              return (
                <li key={d.key} className={`cstep ${on ? "done" : ""}`}>
                  {tracking
                    ? <button type="button" className="cstep-check" aria-pressed={on} aria-label={`${on ? "Undo" : "Done"}: ${d.title}, session ${i + 1}`} onClick={() => toggle(planId, d.key)}>{on ? "✓" : ""}</button>
                    : <span className="cstep-num" aria-hidden>{i + 1}</span>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>{d.title}</b>
                    {d.detail && <p className="small" style={{ margin: "2px 0 0" }}>{d.detail}</p>}
                  </div>
                  {d.session && <button type="button" className="btn sm" onClick={() => openSession(d.session!)}>Open</button>}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {session && (
        <section className="cblock workout" id="workout">
          <h2>The workouts</h2>
          <div className="pills">
            {ids.map((id) => { const s = sessions.find((x) => x.id === id)!; return <button key={id} type="button" aria-pressed={id === shown} className={`pill ${id === shown ? "on" : ""}`} onClick={() => setOpen(id)}>{s.name}</button>; })}
          </div>
          <p className="small muted" style={{ marginTop: 0 }}>{session.time && `${session.time} · `}{activityId ? `Week ${week.n} numbers. ` : ""}Tap a move to see how to do it.</p>
          {session.about && <p>{session.about}</p>}
          {session.warmup.length > 0 && <div className="warm"><b>Warm up</b><ul className="hs-list">{session.warmup.map((w) => <li key={w}>{w}</li>)}</ul></div>}
          <ol className="moves">
            {session.moves.map((m, i) => (
              <li key={`${session.id}-${i}`}>
                <details onToggle={(e) => { const k = `${session.id}-${i}`, on = e.currentTarget.open; setOpenMoves((xs) => (on ? [...xs.filter((x) => x !== k), k] : xs.filter((x) => x !== k))); }}>
                  <summary>
                    <span className="move-name"><b>{m.name}</b>{m.works && <span className="small muted">{m.works}</span>}</span>
                    <span className="move-dose"><b>{m.sets[Math.min(week.phase, m.sets.length - 1)]}</b>{m.rest && <span className="small muted">Rest {m.rest}</span>}</span>
                  </summary>
                  <div className="move-more">
                    {m.how && <p>{m.how}</p>}
                    {m.note && <p><b>Note:</b> {m.note}</p>}
                    {m.swap && <p>{m.swap}</p>}
                    {m.skill && openMoves.includes(`${session.id}-${i}`) && <MoveVideos skillId={m.skill} name={m.name} videos={videos[m.skill]} guest={guest} />}
                    <a className="linkish small" href={m.watch} target="_blank" rel="noopener noreferrer">Find a video on YouTube ↗︎</a>
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </section>
      )}

      {(tests.length > 0 || tracking) && <section className="cblock" id="numbers">
        <h2>{tests.length ? "Test yourself" : "Your numbers"}</h2>
        {tests.length > 0 && <>
          <p className="small">Write these down in week 1 and again at the end. Progress is easier to feel when you can see it.</p>
          <ul className="hs-list">{tests.map((t) => <li key={t}>{t}</li>)}</ul>
        </>}
        {tracking && (
          <div className="field" style={{ marginTop: 12 }}>
            <label htmlFor="prog-notes">My numbers and notes (only you see this)</label>
            <textarea id="prog-notes" key={planId} maxLength={2000} defaultValue={plan.notes} style={{ minHeight: 110 }} placeholder={"Week 1: squat 60 kg × 8\nWeek 2: 62.5 kg × 8"} onBlur={(e) => { if (e.target.value !== plan.notes) { update(planId, { notes: e.target.value }); flash("Notes saved"); } }} />
            {canChart && (
              <div style={{ margin: "10px 0" }}>
                {charted ? <Link href="/board?s=movement&tab=plan" className="btn sm">See it on my board</Link> : <button type="button" className="btn sm" disabled={busy} onClick={chart}>Put it on my board as a flow chart</button>}
              </div>
            )}
            <div style={{ marginTop: 8 }}><button type="button" className="linkish small muted" onClick={() => { if (done === 0 || confirm(`${activityId ? "Stop this program" : "Stop tracking this plan"}? Your ticks and notes for it will be cleared.`)) { stop(planId); flash(activityId ? "Program removed" : "Tracking stopped"); } }}>{activityId ? "Stop this program" : "Stop tracking"}</button></div>
          </div>
        )}
      </section>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
