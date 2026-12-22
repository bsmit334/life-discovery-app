"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import { EXERCISES } from "@/lib/programs/exercises";
import { MAX_DAYS, MAX_WEEKS, ownHref, type OwnDay, type OwnGuide, type OwnMove, type OwnProgram, type OwnSession } from "@/lib/ownKinds";
import Icon from "../Icon";
import PhotoField from "./PhotoField";
import WhoSees from "./WhoSees";

const NAMES = Object.entries(EXERCISES).map(([id, e]) => ({ id, name: e.name })).sort((a, b) => a.name.localeCompare(b.name));
const BY_NAME = new Map(NAMES.map((x) => [x.name.toLowerCase(), x.id]));
const newId = () => `s${Math.random().toString(36).slice(2, 10)}`;
const move = (): OwnMove => ({ ex: null, name: "", sets: "", rest: "", note: "" });
const session = (name = ""): OwnSession => ({ id: newId(), name, time: "", moves: [move(), move(), move()] });
const swap = <T,>(xs: T[], i: number, j: number) => { const y = [...xs]; if (j >= 0 && j < y.length) [y[i], y[j]] = [y[j], y[i]]; return y; };

export default function PlanEditor({ id, start, uploads }: { id?: string; start?: { title: string; data: OwnProgram; shared?: boolean }; uploads: boolean }) {
  const router = useRouter();
  const d = start?.data;
  const [title, setTitle] = useState(start?.title ?? "");
  const [about, setAbout] = useState(d?.about ?? "");
  const [weeks, setWeeks] = useState(String(d?.weeks ?? 8));
  const [sessions, setSessions] = useState<OwnSession[]>(() => d?.sessions ?? [session("Workout A")]);
  const [pattern, setPattern] = useState<OwnDay[][]>(() => d?.pattern ?? [[{ session: sessions[0].id, title: "", detail: "" }]]);
  const [week, setWeek] = useState(0);
  const [open, setOpen] = useState<string | null>(id || d ? null : sessions[0]?.id ?? null);
  const [photo, setPhoto] = useState<string | null>(d?.photo ?? null);
  const [shared, setShared] = useState(start?.shared ?? false);
  const [busy, setBusy] = useState(false);
  const [up, setUp] = useState(false);
  const [err, setErr] = useState("");

  const n = Math.min(MAX_WEEKS, Math.max(1, Math.round(Number(weeks)) || 1));
  const differ = pattern.length > 1;
  // While weeks differ there is one list per week, so a longer plan repeats its last one.
  const lists = differ ? Array.from({ length: n }, (_, i) => pattern[i] ?? pattern[pattern.length - 1]) : [pattern[0] ?? []];
  const at = Math.min(week, lists.length - 1);
  const days = lists[at];
  const setDays = (next: OwnDay[]) => setPattern(lists.map((w, i) => (i === at ? next : w)));
  const setSession = (sid: string, p: Partial<OwnSession>) => setSessions((xs) => xs.map((s) => (s.id === sid ? { ...s, ...p } : s)));
  const setMove = (s: OwnSession, i: number, p: Partial<OwnMove>) => setSession(s.id, { moves: s.moves.map((m, j) => (j === i ? { ...m, ...p } : m)) });

  function addSession() {
    const s = session(`Workout ${String.fromCharCode(65 + Math.min(25, sessions.length))}`);
    setSessions([...sessions, s]);
    setOpen(s.id);
    // Not in the week yet? A new workout usually wants a day.
    if (!differ && days.length < MAX_DAYS) setDays([...days, { session: s.id, title: "", detail: "" }]);
  }
  function removeSession(s: OwnSession) {
    if (s.moves.some((m) => m.name) && !confirm(`Remove ${s.name || "this workout"} and take it out of your week?`)) return;
    setSessions(sessions.filter((x) => x.id !== s.id));
    setPattern(pattern.map((w) => w.filter((x) => x.session !== s.id)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const g = await call<OwnGuide>(id ? `/api/own-guides/${id}` : "/api/own-guides", { kind: "program", title, shared, data: { about, weeks: n, sessions, pattern: lists, photo, basedOn: d?.basedOn ?? "" } }, id ? "PUT" : "POST");
      router.push(ownHref(g));
      router.refresh();
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="panel own-form">
      <h1>{id ? "Edit plan" : "Make your fitness plan"}</h1>
      {d?.basedOn && !id && <p className="muted small">Starting from {d.basedOn}. Change anything you like, and this copy is yours.</p>}
      <div className="own-two wide">
        <div className="field"><label htmlFor="p-t">Name</label><input id="p-t" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. My three-day split" /></div>
        <div className="field"><label htmlFor="p-w">How many weeks</label><input id="p-w" type="number" min={1} max={MAX_WEEKS} required value={weeks} onChange={(e) => setWeeks(e.target.value)} /></div>
      </div>
      <div className="field"><label htmlFor="p-a">What it&apos;s for (optional)</label><textarea id="p-a" rows={2} maxLength={600} style={{ minHeight: 60 }} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Your goal, or anything to remember" /></div>

      <h2>1. Your workouts</h2>
      <p className="muted small">Pick moves from the exercise guide as you type, or write your own. Only doing runs, swims or classes? Skip this and write them in your week.</p>
      <datalist id="own-moves">{NAMES.map((x) => <option key={x.id} value={x.name} />)}</datalist>
      <div className="own-sessions">
        {sessions.map((s) => (
          <section key={s.id} className="own-session" aria-label={s.name || "Workout"}>
            <div className="own-session-head">
              <button type="button" className="own-toggle" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}><b>{s.name || "New workout"}</b><span className="muted small">{(() => { const k = s.moves.filter((m) => m.name.trim()).length; return `${k} ${k === 1 ? "move" : "moves"}${s.time ? ` · ${s.time}` : ""}`; })()}</span></button>
              <button type="button" className="icon-btn" aria-label={`Remove ${s.name || "workout"}`} onClick={() => removeSession(s)}><Icon name="trash" size={16} /></button>
            </div>
            {open === s.id && (
              <div className="own-session-body">
                <div className="own-two wide">
                  <div className="field"><label htmlFor={`${s.id}-n`}>Workout name</label><input id={`${s.id}-n`} maxLength={80} value={s.name} onChange={(e) => setSession(s.id, { name: e.target.value })} placeholder="e.g. Legs" /></div>
                  <div className="field"><label htmlFor={`${s.id}-t`}>Time</label><input id={`${s.id}-t`} maxLength={40} value={s.time} onChange={(e) => setSession(s.id, { time: e.target.value })} placeholder="45 min" /></div>
                </div>
                <ol className="own-moves">
                  {s.moves.map((m, i) => (
                    <li key={i}>
                      <input list="own-moves" aria-label={`Move ${i + 1}`} maxLength={80} value={m.name} placeholder="Move, like Back squat" onChange={(e) => setMove(s, i, { name: e.target.value, ex: BY_NAME.get(e.target.value.trim().toLowerCase()) ?? null })} />
                      <input aria-label={`Sets and reps for move ${i + 1}`} maxLength={160} value={m.sets} placeholder="3 × 8" onChange={(e) => setMove(s, i, { sets: e.target.value })} />
                      <input aria-label={`Rest for move ${i + 1}`} maxLength={30} value={m.rest} placeholder="Rest" onChange={(e) => setMove(s, i, { rest: e.target.value })} />
                      <span className="own-tools">
                        <button type="button" className="icon-btn" aria-label={`Move ${m.name || `row ${i + 1}`} up`} disabled={!i} onClick={() => setSession(s.id, { moves: swap(s.moves, i, i - 1) })}><Icon name="left" size={16} /></button>
                        <button type="button" className="icon-btn" aria-label={`Remove ${m.name || `row ${i + 1}`}`} onClick={() => setSession(s.id, { moves: s.moves.filter((_, j) => j !== i) })}><Icon name="x" size={14} /></button>
                      </span>
                      {(m.name || m.note) && <input className="own-note" aria-label={`Note for ${m.name || `move ${i + 1}`}`} maxLength={300} value={m.note} placeholder="Note: weight, tempo, how it should feel (optional)" onChange={(e) => setMove(s, i, { note: e.target.value })} />}
                    </li>
                  ))}
                </ol>
                {s.moves.length < 30 && <button type="button" className="btn sm" onClick={() => setSession(s.id, { moves: [...s.moves, move()] })}><Icon name="plus" size={16} /> Add a move</button>}
              </div>
            )}
          </section>
        ))}
      </div>
      {sessions.length < 14 && <button type="button" className="btn" onClick={addSession}><Icon name="plus" size={16} /> Add a workout</button>}

      <h2>2. Your week</h2>
      <div className="pills" role="group" aria-label="Weeks">
        <button type="button" className={`pill ${!differ ? "on" : ""}`} aria-pressed={!differ} onClick={() => { if (differ && confirm("Use this week for every week? The other weeks' days will be replaced.")) { setPattern([days]); setWeek(0); } }}>Same every week</button>
        <button type="button" className={`pill ${differ ? "on" : ""}`} aria-pressed={differ} disabled={n < 2} onClick={() => { if (!differ) setPattern(Array.from({ length: n }, () => days.map((x) => ({ ...x })))); }}>Weeks are different</button>
      </div>
      {differ && <div className="week-strip" role="group" aria-label="Pick a week">{lists.map((_, i) => <button key={i} type="button" className={`week-btn ${i === at ? "on" : ""}`} aria-pressed={i === at} aria-label={`Week ${i + 1}`} onClick={() => setWeek(i)}>{i + 1}</button>)}</div>}
      <ol className="own-days">
        {days.map((x, i) => (
          <li key={i}>
            <span className="cstep-num" aria-hidden>{i + 1}</span>
            <div>
              <select aria-label={`Day ${i + 1}`} value={x.session ?? ""} onChange={(e) => setDays(days.map((y, j) => (j === i ? { ...y, session: e.target.value || null } : y)))}>
                {sessions.map((s) => <option key={s.id} value={s.id}>{s.name || "New workout"}</option>)}
                <option value="">Something else (run, swim, class)</option>
              </select>
              {!x.session && <>
                <input aria-label={`What day ${i + 1} is`} maxLength={80} value={x.title} placeholder="e.g. Easy run" onChange={(e) => setDays(days.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)))} />
                <input aria-label={`Details for day ${i + 1}`} maxLength={300} value={x.detail} placeholder="e.g. 5 km, easy enough to chat" onChange={(e) => setDays(days.map((y, j) => (j === i ? { ...y, detail: e.target.value } : y)))} />
              </>}
            </div>
            <button type="button" className="icon-btn" aria-label={`Remove day ${i + 1}`} onClick={() => setDays(days.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
          </li>
        ))}
      </ol>
      <div className="row">
        {days.length < MAX_DAYS && <button type="button" className="btn" onClick={() => setDays([...days, { session: sessions[days.length % Math.max(1, sessions.length)]?.id ?? null, title: "", detail: "" }])}><Icon name="plus" size={16} /> Add a day</button>}
        {differ && at > 0 && <button type="button" className="btn" onClick={() => setDays(lists[at - 1].map((x) => ({ ...x })))}>Copy week {at}</button>}
      </div>

      {uploads && <PhotoField value={photo} onChange={setPhoto} onError={setErr} onBusy={setUp} />}
      <WhoSees shared={shared} onChange={setShared} what="plans" />
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn primary block" disabled={busy || up}>{busy ? "Saving…" : "Save plan"}</button>
    </form>
  );
}
