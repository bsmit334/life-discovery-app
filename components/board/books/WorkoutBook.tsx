"use client";
// A workout plan, open: your week, each workout, doing one, and what you've done. The plan is saved with the board;
// what you did is saved for you alone (lib/workoutStore.ts).
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../../Icon";
import { call } from "@/lib/client";
import { addDays, cityToday, fmtDate } from "@/lib/dates";
import { isDay, move as shift, newId } from "@/lib/bookKinds";
import { mondayOf } from "@/lib/journalKinds";
import { EXERCISES, MOVE_GROUPS, watchUrl } from "@/lib/programs/exercises";
import { knowMove, makeMove, weekMuscles } from "@/lib/workoutKits";
import {
  DAY_NAMES, EFFORTS, MAX_MOVES, MAX_SETS, MAX_WORKOUTS, SET_TYPES, TRACKS, WORKOUT_COLOURS, copyWorkout, isEasy, lastTime, moveKey, newBests, newSet, nextUp, nextWeight, pairLabels, plates, readSecs, repRange, roughMins,
  saySecs, saySet, saySets, spread, stories, usesBar, weekOf, weekSlots, type DoneMove, type DoneSet, type Move, type MoveStory, type SetType, type Track, type Workout, type WorkoutLog, type WorkoutPlan,
} from "@/lib/workoutKinds";
import { Cover, LookFields, Num, Shell, Sure, TimerBar, useAwake, useDraft, useScreens, useTimers, type BookProps } from "./shared";

type Screen = { v: "home" | "look" | "go" | "progress" } | { v: "workout" | "edit" | "log" | "move"; id: string };
interface LiveSet extends DoneSet { done: boolean }
interface LiveMove { id: string; ex: string | null; name: string; track: Track; note: string; planNote: string; rest: number | null; link: boolean; goals: string[]; sets: LiveSet[] }
interface Live { planId: string; logId: string; workoutId: string; name: string; started: number; moves: LiveMove[] }
/** The workout you're in the middle of. Kept on this phone, so a call or a dead battery doesn't lose it. */
const LIVE = "lively-workout-now";
const readLive = (planId: string): Live | null => { try { const l = JSON.parse(localStorage.getItem(LIVE) ?? "null"); return l?.planId === planId && Array.isArray(l.moves) ? l : null; } catch { return null; } };
const keepLive = (l: Live | null) => { try { if (l) localStorage.setItem(LIVE, JSON.stringify(l)); else localStorage.removeItem(LIVE); } catch { /* private browsing */ } };
const short = { weekday: "short", month: "short", day: "numeric" } as const;
const some = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const secsBox = { read: readSecs, say: saySecs };

export default function WorkoutBook({ id, data: p, onChange, mine, together, shared, onShared, follow, uploads, error, onRemove, onClose, onLogged }: BookProps<WorkoutPlan> & { onLogged: (logs: WorkoutLog[]) => void }) {
  const today = cityToday(), scr = useScreens<Screen>({ v: "home" }), at = scr.at;
  const [logs, setLogs] = useState<WorkoutLog[] | null>(null);
  const [err, setErr] = useState("");
  const [live, setLiveState] = useState<Live | null>(() => readLive(id));
  const [said, setSaid] = useState<{ log: WorkoutLog; bests: ReturnType<typeof newBests> } | null>(null);
  const timers = useTimers();
  const setLive = (l: Live | null) => { setLiveState(l); keepLive(l); };
  const now = useRef(p);
  now.current = p;
  const put = (x: Partial<WorkoutPlan>) => onChange({ ...now.current, ...x });
  const load = () => call<{ logs: WorkoutLog[] }>("/api/workouts", undefined, "GET").then((r) => { setLogs(r.logs); setErr(""); }).catch((e) => { setLogs((l) => l ?? []); setErr(e instanceof TypeError ? "You seem to be offline, so your past workouts aren't here right now." : (e as Error).message); });
  useEffect(() => { void load(); }, []);
  const here = useMemo(() => (logs ?? []).filter((l) => l.planId === id), [logs, id]);
  const told = useRef(onLogged);
  told.current = onLogged;
  useEffect(() => { if (logs) told.current(logs); }, [logs]);

  function start(w: Workout) {
    const go = () => {
      const next: Live = { planId: id, logId: newId("wl_") + newId(""), workoutId: w.id, name: w.name, started: Date.now(), moves: w.moves.map((m) => liveMove(m, logs ?? [], p)) };
      setLive(next);
      setSaid(null);
      scr.go({ v: "go" });
    };
    if (live && live.moves.some((m) => m.sets.some((s) => s.done)) && !window.confirm(`You're in the middle of ${live.name}. Start ${w.name} instead? What you ticked in ${live.name} won't be saved.`)) return;
    go();
  }
  async function finish(extra: { day: string; mins: number | null; effort: number | null; note: string }) {
    if (!live) return;
    const moves = live.moves.map((m): DoneMove => ({ ex: m.ex, name: m.name, track: m.track, note: m.note, sets: m.sets.filter((s) => s.done).map(({ done: _, ...s }) => s) })).filter((m) => m.sets.length);
    const log = await call<WorkoutLog>("/api/workouts", { id: live.logId, planId: id, workoutId: live.workoutId, name: live.name, unit: p.unit, far: p.far, moves, ...extra });
    const before = logs ?? [];
    setSaid({ log, bests: newBests(log, before) });
    setLogs([log, ...before.filter((l) => l.id !== log.id)].sort((a, b) => b.day.localeCompare(a.day)));
    setLive(null);
    timers.stop("rest");
    // A plan with a set length starts counting the first time you use it.
    if (p.weeks && !p.start && mine) put({ start: log.day });
    scr.top();
  }
  async function forget(logId: string) {
    try { await call(`/api/workouts/${logId}`, undefined, "DELETE"); setLogs((xs) => (xs ?? []).filter((l) => l.id !== logId)); scr.back(); } catch (e) { setErr((e as Error).message); }
  }
  const w = "id" in at ? p.workouts.find((x) => x.id === at.id) : undefined;
  const editing = at.v === "edit" && w, log = at.v === "log" ? logs?.find((l) => l.id === at.id) : undefined;
  const story = at.v === "move" ? stories(logs ?? [], p).find((s) => s.key === at.id) : undefined;
  const home = at.v === "home" || (at.v === "go" && !live) || ((at.v === "workout" || at.v === "edit") && !w) || (at.v === "log" && !log) || (at.v === "move" && !story);
  const name = home ? "" : at.v === "look" ? "Customize" : at.v === "go" ? live!.name : at.v === "progress" ? "Progress" : log ? log.name : story ? story.name : editing ? "Edit workout" : w?.name ?? "";
  return (
    <Shell look={p.look} follow={follow} name={name} label={p.title} onBack={home ? undefined : scr.back} onClose={onClose} error={error || err}
      foot={<TimerBar api={timers} />}
      actions={home ? <><button className="jb-ico" aria-label="Progress" onClick={() => scr.go({ v: "progress" })}><Icon name="trend" size={20} /></button><button className="jb-ico" aria-label="Customize" onClick={() => scr.go({ v: "look" })}><Icon name="brush" size={20} /></button></> : at.v === "workout" && w ? <button className="jb-ico" aria-label={`Edit ${w.name}`} onClick={() => scr.go({ v: "edit", id: w.id })}><Icon name="edit" size={20} /></button> : undefined}>
      {home && <Home p={p} put={put} logs={logs} here={here} today={today} live={live} said={said} onSaid={() => setSaid(null)} start={start}
        open={(x) => scr.go({ v: "workout", id: x })} edit={(x) => scr.go({ v: "edit", id: x })} resume={() => scr.go({ v: "go" })} drop={() => setLive(null)} look={() => scr.go({ v: "look" })} progress={() => scr.go({ v: "progress" })} />}
      {!home && at.v === "look" && <LookScreen p={p} put={put} {...{ uploads, together, mine, shared, onShared }} onRemove={onRemove} />}
      {!home && at.v === "workout" && w && <WorkoutView w={w} p={p} logs={logs ?? []} onStart={() => start(w)} onEdit={() => scr.go({ v: "edit", id: w.id })} />}
      {editing && <EditWorkout key={w.id} w={w} p={p} save={(x) => put({ workouts: now.current.workouts.map((y) => (y.id === x.id ? x : y)) })}
        onCopy={() => { const c = copyWorkout(w); put({ workouts: [...now.current.workouts, c] }); scr.swap({ v: "edit", id: c.id }); }}
        onRemove={() => { put({ workouts: now.current.workouts.filter((x) => x.id !== w.id), days: now.current.days.map((d) => d.filter((x) => x !== w.id)) }); scr.back(); }} />}
      {!home && at.v === "go" && live && <Go live={live} setLive={setLive} p={p} logs={logs ?? []} timers={timers} finish={finish} drop={() => { setLive(null); timers.stop("rest"); scr.back(); }} />}
      {!home && at.v === "progress" && <Progress p={p} logs={logs} planId={id} today={today} openLog={(x) => scr.go({ v: "log", id: x })} openMove={(x) => scr.go({ v: "move", id: x })} />}
      {log && <LogView l={log} onRemove={() => forget(log.id)} />}
      {story && <Story s={story} p={p} />}
    </Shell>
  );
}

// ---------- your week ----------
function Home({ p, put, logs, here, today, live, said, onSaid, start, open, edit, resume, drop, look, progress }: {
  p: WorkoutPlan; put: (x: Partial<WorkoutPlan>) => void; logs: WorkoutLog[] | null; here: WorkoutLog[]; today: string; live: Live | null; said: { log: WorkoutLog; bests: ReturnType<typeof newBests> } | null; onSaid: () => void;
  start: (w: Workout) => void; open: (id: string) => void; edit: (id: string) => void; resume: () => void; drop: () => void; look: () => void; progress: () => void;
}) {
  const [day, setDay] = useState<number | null>(null);
  const next = nextUp(p, here, today), slots = weekSlots(p, here, today), week = weekOf(p, today), over = !!(p.weeks && week && week > p.weeks);
  const muscles = weekMuscles(p), top = Math.max(1, ...muscles.map(([, n]) => n));
  const doneNow = here.filter((l) => l.day >= mondayOf(today)).length, planned = p.by === "days" ? p.days.flat().length : 0;
  const when = !next ? "" : next.when === "today" ? "Today" : next.when === "next" ? "Next up" : next.when === "missed" ? `From ${DAY_NAMES[(new Date(`${next.day}T12:00:00Z`).getUTCDay() + 6) % 7]}, still time this week` : `Next, ${fmtDate(next.day!, { weekday: "long" })}`;
  function add() {
    const w: Workout = { id: newId("w"), name: `Workout ${p.workouts.length + 1}`, note: "", color: WORKOUT_COLOURS[p.workouts.length % WORKOUT_COLOURS.length], moves: [] };
    const free = p.days.findIndex((d) => !d.length);
    put({ workouts: [...p.workouts, w], ...(p.by === "days" && free >= 0 ? { days: p.days.map((d, k) => (k === free ? [w.id] : d)) } : {}) });
    edit(w.id);
  }
  return (
    <>
      <header className="bb-head"><Cover look={p.look} /><h2 className="jb-big">{p.title}</h2>
        <p>{[over ? `You finished all ${p.weeks} weeks` : week ? `Week ${week}${p.weeks ? ` of ${p.weeks}` : ""}` : p.weeks ? some(p.weeks, "week") : "", isEasy(p, today) && !over ? "easy week" : "", planned ? `${Math.min(doneNow, planned)} of ${planned} done this week` : doneNow ? `${some(doneNow, "workout")} this week` : ""].filter(Boolean).join(" · ")}</p>
        {p.about && <p className="bb-about">{p.about}</p>}
      </header>
      {said && (
        <section className="bb-card" role="status">
          <h3>{said.log.name} is saved</h3>
          <p>{[some(said.log.moves.reduce((n, m) => n + m.sets.length, 0), "set"), said.log.mins ? `${said.log.mins} min` : ""].filter(Boolean).join(" in ")}{said.bests.length ? ". New bests:" : "."}</p>
          {said.bests.length > 0 && <ul>{said.bests.map((b) => <li key={b.name}><b>{b.name}</b> {saySet(b.set, b.track, said.log)}</li>)}</ul>}
          <div className="bb-row"><button className="jb-chip" onClick={onSaid}>Nice</button><button className="jb-chip" onClick={progress}>See your progress</button></div>
        </section>
      )}
      {isEasy(p, today) && !over && !live && <p className="bb-tip">This is an easy week. Do about half the sets, or use lighter weights, and come back fresh.</p>}
      {over && !live && <section className="bb-card"><h3>That's the whole plan done</h3><p>Go again, or change it up first.</p><div className="bb-row"><button className="jb-chip" onClick={() => put({ start: today })}>Start again from week 1</button><button className="jb-chip" onClick={look}>Change the plan</button></div></section>}
      {live ? (
        <section className="bb-next"><small>You're in the middle of</small><b>{live.name}</b><span>{some(live.moves.reduce((n, m) => n + m.sets.filter((s) => s.done).length, 0), "set")} done so far</span>
          <div className="bb-row"><button className="bb-go" onClick={resume}><Icon name="play" size={18} /> Keep going</button><Sure ask="Delete what you ticked?" onYes={drop} className="jb-chip">Throw it away</Sure></div></section>
      ) : next && (
        <section className="bb-next" style={next.workout.color ? { background: next.workout.color, color: "#1f1b17" } : undefined}>
          <small>{when}</small><b>{next.workout.name}</b>
          <span>{next.workout.moves.length ? `${next.workout.moves.slice(0, 4).map((m) => m.name).join(", ")}${next.workout.moves.length > 4 ? ` and ${next.workout.moves.length - 4} more` : ""}` : next.workout.note || "Nothing in it yet"}</span>
          <div className="bb-row">{next.workout.moves.length || next.workout.note ? <button className="bb-go" onClick={() => start(next.workout)}><Icon name="play" size={18} /> Start</button> : <button className="bb-go" onClick={() => edit(next.workout.id)}><Icon name="plus" size={18} /> Add moves</button>}<button className="bb-ghost" onClick={() => open(next.workout.id)}>Look inside</button></div>
        </section>
      )}
      {p.by === "days" ? (
        <section>
          <h3 className="bb-h">Your week</h3>
          <div className="bb-week">
            {DAY_NAMES.map((n, k) => {
              const d = addDays(mondayOf(today), k), on = slots.filter((s) => s.day === d);
              return <button key={n} className={`${day === k ? "on" : ""} ${d === today ? "now" : ""}`} aria-expanded={day === k} aria-label={`${n}: ${on.map((s) => `${p.workouts.find((x) => x.id === s.workoutId)?.name}${s.done ? ", done" : ""}`).join(", ") || "rest"}`} onClick={() => setDay(day === k ? null : k)}>
                <small>{n.slice(0, 3)}</small>
                {on.length ? on.map((s, i) => { const x = p.workouts.find((y) => y.id === s.workoutId); return <i key={i} style={{ background: x?.color ?? "#c5dc58" }}>{s.done && <Icon name="check" size={15} />}</i>; }) : <i className="rest" />}
              </button>;
            })}
          </div>
          {day !== null && (
            <div className="bb-day">
              <b>{DAY_NAMES[day]}</b>
              <div className="bb-pills">
                {p.workouts.map((x) => { const on = p.days[day].includes(x.id); return <button key={x.id} className={on ? "on" : ""} aria-pressed={on} onClick={() => put({ days: p.days.map((d, k) => (k !== day ? d : on ? d.filter((y) => y !== x.id) : [...d, x.id].slice(-4))) })}>{x.name}</button>; })}
                <button className={p.days[day].length ? "" : "on"} aria-pressed={!p.days[day].length} onClick={() => put({ days: p.days.map((d, k) => (k === day ? [] : d)) })}>Rest</button>
              </div>
            </div>
          )}
          {day === null && <p className="bb-hint">Tap a day to change it. Missed one? Do it any other day this week and it still counts.</p>}
        </section>
      ) : <p className="bb-hint">Your workouts take turns. Whenever you train, the next one is waiting.</p>}
      <section>
        <h3 className="bb-h">Workouts</h3>
        <div className="bb-list">
          {p.workouts.map((x) => <button key={x.id} onClick={() => open(x.id)}><i style={{ background: x.color ?? "transparent" }} /><span><b>{x.name}</b><small>{x.moves.length ? `${some(x.moves.length, "move")} · about ${roughMins(x)} min` : x.note || "Empty"}</small></span><Icon name="right" size={18} /></button>)}
        </div>
        {p.workouts.length < MAX_WORKOUTS && <button className="jb-chip" onClick={add}><Icon name="plus" size={16} /> Add a workout</button>}
      </section>
      {muscles.length > 0 && (
        <details className="bb-more"><summary>What {p.by === "days" ? "your week" : "one round"} trains</summary>
          <div className="bb-bars">{muscles.map(([m, n]) => <div key={m}><span>{m}</span><span className="jb-bar"><i style={{ width: `${(n / top) * 100}%` }} /></span><small>{some(Math.round(n * 2) / 2, "set")}</small></div>)}</div>
          <p className="bb-hint">Warm-ups don't count. A muscle that only helps counts as half a set. Moves you typed yourself aren't in here.</p>
        </details>
      )}
      {logs === null && <p className="bb-hint" role="status">Finding your past workouts...</p>}
    </>
  );
}

function LookScreen({ p, put, uploads, together, mine, shared, onShared, onRemove }: { p: WorkoutPlan; put: (x: Partial<WorkoutPlan>) => void; uploads: boolean; together: boolean; mine: boolean; shared: boolean; onShared: (on: boolean) => void; onRemove: () => Promise<void> }) {
  const [d, set] = useDraft({ title: p.title, about: p.about }, (v) => put(v));
  const pills = <K extends string>(label: string, of: [K, string][], on: K, pick: (k: K) => void) => <div className="field"><label>{label}</label><div className="bb-pills" role="group" aria-label={label}>{of.map(([k, l]) => <button key={k} className={on === k ? "on" : ""} aria-pressed={on === k} onClick={() => pick(k)}>{l}</button>)}</div></div>;
  return (
    <div className="bb-form">
      {pills("How your week works", [["days", "Set days"], ["order", "In order, any day"]], p.by, (by) => put({ by, ...(by === "days" && !p.days.some((x) => x.length) ? { days: spread(p.workouts.map((w) => w.id)) } : {}) }))}
      <div className="bb-two">
        <div className="field"><label>How many weeks</label><Num wide value={p.weeks} hint="No end" label="How many weeks" onChange={(n) => put({ weeks: n && n >= 1 ? Math.min(104, Math.round(n)) : null })} /></div>
        <div className="field"><label htmlFor="bb-s">Starts</label><input id="bb-s" type="date" value={p.start ?? ""} onChange={(e) => { if (!e.target.value || isDay(e.target.value)) put({ start: e.target.value || null }); }} /></div>
      </div>
      {pills("Take an easy week", [["0", "Never"], ["4", "Every 4th"], ["5", "Every 5th"], ["6", "Every 6th"], ["8", "Every 8th"]], String(p.easy ?? 0), (n) => put({ easy: Number(n) || null, ...(!p.start && Number(n) ? { start: cityToday() } : {}) }))}
      {pills("Weights in", [["lb", "Pounds"], ["kg", "Kilograms"]], p.unit, (unit) => put({ unit }))}
      {pills("Distance in", [["km", "Kilometres"], ["mi", "Miles"]], p.far, (far) => put({ far }))}
      <LookFields title={d.title} about={d.about} look={p.look} what="plan" onTitle={(title) => set({ title })} onAbout={(about) => set({ about })} onLook={(l) => put({ look: l })} {...{ uploads, together, mine, shared, onShared }} />
      {together && <p className="bb-hint"><Icon name="lock" size={12} /> Friends only ever see the plan. What each of you did stays with you.</p>}
      {mine && <Sure ask="Delete this plan? The workouts you've done stay in your history." onYes={() => void onRemove()}>Delete this plan</Sure>}
    </div>
  );
}

// ---------- one workout ----------
function WorkoutView({ w, p, logs, onStart, onEdit }: { w: Workout; p: WorkoutPlan; logs: WorkoutLog[]; onStart: () => void; onEdit: () => void }) {
  const pair = pairLabels(w.moves), last = logs.find((l) => l.workoutId === w.id);
  return (
    <>
      <header className="bb-head"><h2 className="jb-big">{w.name}</h2><p>{[w.moves.length ? `${some(w.moves.length, "move")}, about ${roughMins(w)} min` : "", last ? `last done ${fmtDate(last.day, short)}` : ""].filter(Boolean).join(" · ")}</p>{w.note && <p className="bb-about">{w.note}</p>}</header>
      <div className="bb-row">{(w.moves.length > 0 || w.note) && <button className="bb-go solid" onClick={onStart}><Icon name="play" size={18} /> Start</button>}<button className="jb-chip" onClick={onEdit}><Icon name="edit" size={16} /> {w.moves.length ? "Edit" : "Add moves"}</button></div>
      <ol className="bb-moves">
        {w.moves.map((m) => { const was = lastTime(logs, m, p); return <li key={m.id} className={pair[m.id] ? "pair" : ""}><span><b>{pair[m.id] && <em>{pair[m.id]}</em>}{m.name}</b><small>{[saySets(m, p), m.rest ? `rest ${saySecs(m.rest)}` : "", was ? `last time ${saySet(was.sets.filter((s) => s.type !== "warm").reduce((a, b) => ((b.weight ?? 0) > (a.weight ?? 0) ? b : a)), m.track, p)}` : ""].filter(Boolean).join(" · ")}</small>{m.note && <small>{m.note}</small>}<How m={m} /></span></li>; })}
      </ol>
      {w.moves.some((m) => pair[m.id]) && <p className="bb-hint">Moves with the same letter go back to back, then rest.</p>}
    </>
  );
}
function How({ m }: { m: { ex: string | null; name: string } }) {
  const e = m.ex ? EXERCISES[m.ex] : undefined;
  return <details className="bb-how"><summary>How to do it</summary>{e && <><p>{e.how}</p><p>{e.swap}</p></>}<a href={watchUrl(m.name)} target="_blank" rel="noopener noreferrer">Watch it on YouTube</a></details>;
}

/** Search the exercise guide, or add your own. */
function MovePicker({ recent, onPick, onClose }: { recent: { ex: string | null; name: string }[]; onPick: (ex: string | null, name: string) => void; onClose: () => void }) {
  const [q, setQ] = useState(""), [group, setGroup] = useState("");
  const s = q.trim().toLowerCase(), all = Object.entries(EXERCISES);
  const hits = all.filter(([, e]) => (!group || e.group === group) && (!s || `${e.name} ${e.works} ${e.group}`.toLowerCase().includes(s))).sort((a, b) => Number(b[1].name.toLowerCase().includes(s)) - Number(a[1].name.toLowerCase().includes(s)));
  const know = s ? knowMove(q.trim()) : null, exact = !!know && (!!know.ex || hits.some(([, e]) => e.name.toLowerCase() === s));
  return (
    <div className="bb-picker">
      <div className="bb-row nowrap"><input autoFocus value={q} maxLength={80} placeholder="Search, or type your own" aria-label="Find a move" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && know) { e.preventDefault(); onPick(know.ex, know.name); setQ(""); } }} /><button className="jb-chip" onClick={onClose}>Done</button></div>
      <div className="bb-pills slide">{["", ...MOVE_GROUPS].map((g) => <button key={g} className={group === g ? "on" : ""} aria-pressed={group === g} onClick={() => setGroup(g)}>{g || "All"}</button>)}</div>
      <div className="bb-list tight">
        {s && !exact && <button onClick={() => { onPick(null, q.trim()); setQ(""); }}><Icon name="plus" size={16} /><span><b>Add "{q.trim()}"</b><small>A move of your own</small></span></button>}
        {!s && !group && recent.slice(0, 6).map((m) => <button key={`r${moveKey(m)}`} onClick={() => onPick(m.ex, m.name)}><Icon name="plus" size={16} /><span><b>{m.name}</b><small>You've done this lately</small></span></button>)}
        {hits.slice(0, 60).map(([id, e]) => <button key={id} onClick={() => { onPick(id, e.name); setQ(""); }}><Icon name="plus" size={16} /><span><b>{e.name}</b><small>{e.works}</small></span></button>)}
      </div>
    </div>
  );
}

function EditWorkout({ w: first, p, save, onCopy, onRemove }: { w: Workout; p: WorkoutPlan; save: (w: Workout) => void; onCopy: () => void; onRemove: () => void }) {
  const gone = useRef(false);
  const [w, set] = useDraft(first, (x) => { if (!gone.current) save(x); });
  const [open, setOpen] = useState<string | null>(null), [adding, setAdding] = useState(first.moves.length === 0), [added, setAdded] = useState("");
  const pair = pairLabels(w.moves);
  const change = (id: string, x: Partial<Move>) => set({ moves: w.moves.map((m) => (m.id === id ? { ...m, ...x } : m)) });
  return (
    <div className="bb-form">
      <div className="field"><label htmlFor="bb-wn">Name</label><input id="bb-wn" maxLength={60} value={w.name} onChange={(e) => set({ name: e.target.value })} /></div>
      <div className="bb-swatches" role="group" aria-label="Colour">{WORKOUT_COLOURS.map((c, n) => <button key={c} className={w.color === c ? "on" : ""} aria-pressed={w.color === c} aria-label={`Colour ${n + 1}`} style={{ background: c }} onClick={() => set({ color: c })} />)}</div>
      <div className="field"><label htmlFor="bb-wd">Warm-up or notes (optional)</label><textarea id="bb-wd" rows={2} maxLength={1000} value={w.note} onChange={(e) => set({ note: e.target.value })} placeholder="5 minutes on the bike, then arm circles" /></div>
      <div className="bb-edits">
        {w.moves.map((m, k) => (
          <section key={m.id} className={open === m.id ? "open" : ""}>
            <div className="bb-ehead">
              <button className="bb-ename" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? null : m.id)}><b>{pair[m.id] && <em>{pair[m.id]}</em>}{m.name}</b><small>{[saySets(m, p) || "No sets yet", m.rest ? `rest ${saySecs(m.rest)}` : ""].filter(Boolean).join(" · ")}</small></button>
              <button className="jb-ico" aria-label={`Move ${m.name} up`} disabled={k === 0} onClick={() => set({ moves: shift(w.moves, k, k - 1) })}><Icon name="up" size={16} /></button>
              <button className="jb-ico" aria-label={`Move ${m.name} down`} disabled={k === w.moves.length - 1} onClick={() => set({ moves: shift(w.moves, k, k + 1) })}><Icon name="down" size={16} /></button>
            </div>
            {open === m.id && <EditMove m={m} p={p} last={k === w.moves.length - 1} change={(x) => change(m.id, x)} onCopy={() => { const c = { ...m, id: newId("m") }; set({ moves: [...w.moves.slice(0, k + 1), c, ...w.moves.slice(k + 1)] }); setOpen(c.id); }} onRemove={() => { set({ moves: w.moves.filter((x) => x.id !== m.id) }); setOpen(null); }} />}
          </section>
        ))}
      </div>
      {adding ? <><MovePicker recent={[]} onClose={() => { setAdding(false); setAdded(""); }} onPick={(ex, name) => { if (w.moves.length >= MAX_MOVES) return; set({ moves: [...w.moves, makeMove(ex, name)] }); setAdded(name); }} />{added && <p className="bb-hint" role="status">Added {added}. Tap it above to set its sets and reps.</p>}</>
        : w.moves.length < MAX_MOVES && <button className="bb-go solid" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Add moves</button>}
      <div className="bb-row"><button className="jb-chip" onClick={onCopy}><Icon name="copy" size={16} /> Make a copy</button><Sure ask={`Delete ${w.name}?`} onYes={() => { gone.current = true; onRemove(); }}>Delete workout</Sure></div>
      <p className="bb-hint">Changes save by themselves.</p>
    </div>
  );
}
function EditMove({ m, p, last, change, onCopy, onRemove }: { m: Move; p: WorkoutPlan; last: boolean; change: (x: Partial<Move>) => void; onCopy: () => void; onRemove: () => void }) {
  const each = (k: number, x: Partial<Move["sets"][number]>) => change({ sets: m.sets.map((s, n) => (n === k ? { ...s, ...x } : s)) });
  const alike = m.sets.length > 1;
  return (
    <div className="bb-ebody">
      <div className="field"><label>Name</label><input value={m.name} maxLength={80} aria-label="Move name" onChange={(e) => change({ name: e.target.value, ex: null })} /></div>
      <div className="bb-pills" role="group" aria-label="What to write down">{(Object.keys(TRACKS) as Track[]).map((t) => <button key={t} className={m.track === t ? "on" : ""} aria-pressed={m.track === t} onClick={() => change({ track: t })}>{TRACKS[t]}</button>)}</div>
      <div className="bb-sets">
        {m.sets.map((s, k) => (
          <div key={k}>
            <select aria-label={`Set ${k + 1} kind`} value={s.type} onChange={(e) => each(k, { type: e.target.value as SetType })}>{(Object.keys(SET_TYPES) as SetType[]).map((t) => <option key={t} value={t}>{t === "normal" ? `Set ${m.sets.slice(0, k + 1).filter((x) => x.type !== "warm").length}` : SET_TYPES[t]}</option>)}</select>
            {(m.track === "weight" || m.track === "reps") && <label><input className="bb-num" value={s.reps} maxLength={14} placeholder="8-12" aria-label={`Set ${k + 1} reps`} onChange={(e) => each(k, { reps: e.target.value })} /><small>reps</small></label>}
            {m.track === "weight" && <label><Num value={s.weight} hint="any" label={`Set ${k + 1} weight`} onChange={(weight) => each(k, { weight })} /><small>{p.unit}</small></label>}
            {m.track === "distance" && <label><Num value={s.dist} hint="any" label={`Set ${k + 1} distance`} onChange={(dist) => each(k, { dist })} /><small>{p.far}</small></label>}
            {(m.track === "time" || m.track === "distance") && <label><Num value={s.secs} hint="0:30" label={`Set ${k + 1} time`} {...secsBox} onChange={(secs) => each(k, { secs })} /><small>min:sec</small></label>}
            <button className="jb-ico" aria-label={`Remove set ${k + 1}`} onClick={() => change({ sets: m.sets.filter((_, n) => n !== k) })}><Icon name="x" size={14} /></button>
          </div>
        ))}
        <div className="bb-row">{m.sets.length < MAX_SETS && <button className="jb-chip" onClick={() => change({ sets: [...m.sets, m.sets.length ? { ...m.sets[m.sets.length - 1] } : newSet({ reps: "8-12" })] })}><Icon name="plus" size={14} /> Set</button>}
          {alike && <button className="jb-chip" onClick={() => change({ sets: m.sets.map((s) => ({ ...m.sets[0], type: s.type })) })}>Make all like the first</button>}
          {m.sets.length < MAX_SETS && !m.sets.some((s) => s.type === "warm") && m.track === "weight" && <button className="jb-chip" onClick={() => change({ sets: [newSet({ type: "warm", reps: "10" }), ...m.sets] })}>Warm-up set</button>}</div>
      </div>
      <div className="bb-two">
        <div className="field"><label>Rest between sets</label><Num wide value={m.rest} hint="No timer" label="Rest between sets" {...secsBox} onChange={(rest) => change({ rest })} /></div>
        {m.track === "weight" && <div className="field"><label>Go up by ({p.unit})</label><Num wide value={m.step} hint="Never" label="Go up by" onChange={(step) => change({ step: step || null })} /></div>}
      </div>
      {m.track === "weight" && m.step && <p className="bb-hint">Once you hit the top of your reps on every set, next time starts {m.step} {p.unit} heavier.</p>}
      <div className="field"><label>Note</label><input value={m.note} maxLength={400} aria-label="Note" placeholder="Seat on 4, slow on the way down" onChange={(e) => change({ note: e.target.value })} /></div>
      {!last && <label className="tick"><input type="checkbox" checked={m.link} onChange={(e) => change({ link: e.target.checked })} /> <span>Do it back to back with the next move</span></label>}
      <div className="bb-row"><button className="jb-chip" onClick={onCopy}><Icon name="copy" size={14} /> Copy</button><button className="jb-chip" onClick={onRemove}><Icon name="trash" size={14} /> Remove</button></div>
    </div>
  );
}

// ---------- doing it ----------
/** Each set starts with what ticking it will write down: the plan's number, or what you did last time. */
function liveMove(m: Move, logs: WorkoutLog[], p: WorkoutPlan): LiveMove {
  const last = lastTime(logs, m, p), work = last?.sets.filter((s) => s.type !== "warm") ?? [], up = nextWeight(m, last);
  let n = -1;
  return {
    id: m.id, ex: m.ex, name: m.name, track: m.track, note: "", planNote: m.note, rest: m.rest, link: m.link, goals: m.sets.map((s) => saySet(s, m.track, p) || (s.type === "max" ? "as many as you can" : "")),
    sets: (m.sets.length ? m.sets : [newSet()]).map((s): LiveSet => {
      if (s.type !== "warm") n += 1;
      const was = s.type === "warm" ? undefined : work[n] ?? work[work.length - 1], r = repRange(s.reps);
      const reps = m.track !== "weight" && m.track !== "reps" ? null : up?.up || !was?.reps ? r?.[0] ?? null : r ? Math.min(r[1], Math.max(r[0], was.reps)) : was.reps;
      return { type: s.type, done: false, reps, weight: m.track !== "weight" ? null : s.weight ?? (s.type === "warm" ? null : s.type === "normal" ? up?.weight ?? was?.weight ?? null : was?.weight ?? null), secs: m.track === "time" ? s.secs ?? was?.secs ?? null : m.track === "distance" ? s.secs : null, dist: m.track === "distance" ? s.dist ?? was?.dist ?? null : null };
    }),
  };
}
function Go({ live, setLive, p, logs, timers, finish, drop }: { live: Live; setLive: (l: Live) => void; p: WorkoutPlan; logs: WorkoutLog[]; timers: ReturnType<typeof useTimers>; finish: (x: { day: string; mins: number | null; effort: number | null; note: string }) => Promise<void>; drop: () => void }) {
  const [adding, setAdding] = useState<false | "add" | string>(false), [ending, setEnding] = useState(false);
  const [end, setEnd] = useState({ day: cityToday(), mins: null as number | null, effort: null as number | null, note: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useAwake(!ending);
  const plan = p.workouts.find((w) => w.id === live.workoutId), pair = pairLabels(live.moves);
  const put = (moves: LiveMove[]) => setLive({ ...live, moves });
  const change = (id: string, x: Partial<LiveMove>) => put(live.moves.map((m) => (m.id === id ? { ...m, ...x } : m)));
  const done = live.moves.reduce((n, m) => n + m.sets.filter((s) => s.done).length, 0), all = live.moves.reduce((n, m) => n + m.sets.length, 0);
  function setTo(m: LiveMove, k: number, x: Partial<LiveSet>) {
    // A new weight carries down to the sets you haven't done, so it's typed once.
    const carry = x.weight !== undefined && m.sets[k].type === "normal";
    change(m.id, { sets: m.sets.map((s, n) => (n === k ? { ...s, ...x } : carry && n > k && !s.done && s.type === "normal" ? { ...s, weight: x.weight! } : s)) });
  }
  function tick(m: LiveMove, k: number) {
    const on = !m.sets[k].done;
    setTo(m, k, { done: on });
    if (!on) return;
    const at = live.moves.findIndex((x) => x.id === m.id), linked = m.link && at < live.moves.length - 1;
    const lastSet = k === m.sets.length - 1 && at === live.moves.length - 1;
    if (m.rest && !linked && !lastSet && m.sets[k].type !== "warm") timers.start("rest", "Rest", m.rest); else timers.stop("rest");
  }
  function finishUp() { setEnd((e) => ({ ...e, mins: Math.min(600, Math.max(1, Math.round((Date.now() - live.started) / 60000))) })); setEnding(true); timers.stop("rest"); document.querySelector(".jb-page")?.scrollTo(0, 0); }
  if (ending) return (
    <div className="bb-form">
      <header className="bb-head"><h2 className="jb-big">How was it?</h2><p>{done ? `${some(done, "set")} done` : "No sets ticked. It still counts as a workout."}</p></header>
      <div className="bb-pills" role="group" aria-label="How hard it was">{EFFORTS.slice(1).map((e, n) => <button key={e} className={end.effort === n + 1 ? "on" : ""} aria-pressed={end.effort === n + 1} onClick={() => setEnd({ ...end, effort: end.effort === n + 1 ? null : n + 1 })}>{e}</button>)}</div>
      <div className="bb-two"><div className="field"><label htmlFor="bb-gd">Day</label><input id="bb-gd" type="date" max={cityToday()} value={end.day} onChange={(e) => isDay(e.target.value) && setEnd({ ...end, day: e.target.value })} /></div><div className="field"><label>Minutes</label><Num wide value={end.mins} label="Minutes" onChange={(mins) => setEnd({ ...end, mins })} /></div></div>
      <div className="field"><label htmlFor="bb-gn">Note (optional)</label><textarea id="bb-gn" rows={3} maxLength={2000} value={end.note} onChange={(e) => setEnd({ ...end, note: e.target.value })} placeholder="What to change next time" /></div>
      {err && <p className="small" role="alert">{err}</p>}
      <div className="bb-row"><button className="bb-go solid" disabled={busy} onClick={async () => { setBusy(true); setErr(""); try { await finish(end); } catch (e) { setErr(e instanceof TypeError ? "You seem to be offline. Your workout is kept on this phone, so try again in a bit." : (e as Error).message); setBusy(false); } }}>{busy ? "Saving..." : "Save workout"}</button><button className="jb-chip" onClick={() => setEnding(false)}>Back to it</button></div>
    </div>
  );
  return (
    <>
      <div className="bb-goal"><span className="jb-bar"><i style={{ width: `${all ? (done / all) * 100 : 0}%` }} /></span><small>{done} of {some(all, "set")}</small></div>
      {plan?.note && <p className="bb-tip">{plan.note}</p>}
      {live.moves.map((m) => {
        const last = lastTime(logs, m, p), of = plan?.moves.find((x) => x.id === m.id), up = of ? nextWeight(of, last) : null, heavy = Math.max(0, ...m.sets.map((s) => s.weight ?? 0)), sides = usesBar(m) && heavy ? plates(heavy, p.unit) : null;
        const full = m.sets.length > 0 && m.sets.every((s) => s.done), goals = [...new Set(m.goals.filter(Boolean))];
        return (
          <section key={m.id} className={`bb-live ${full ? "full" : ""} ${pair[m.id] ? "pair" : ""}`}>
            <div className="bb-lhead"><div><b>{pair[m.id] && <em>{pair[m.id]}</em>}{m.name}</b>
              <small>{[goals.length ? `Goal ${goals.slice(0, 2).join(", ")}` : "", last ? `last time ${last.sets.filter((s) => s.type !== "warm").map((s) => saySet(s, m.track, p)).filter(Boolean).slice(0, 4).join(", ")}` : ""].filter(Boolean).join(" · ")}</small>
              {up?.up && <small className="up"><Icon name="trend" size={13} /> You hit every rep last time, so this starts at {up.weight} {p.unit}</small>}
              {m.planNote && <small>{m.planNote}</small>}
              {sides && sides.length > 0 && <small>{heavy} {p.unit} is {sides.join(" + ")} on each side of a {p.unit === "lb" ? "45 lb" : "20 kg"} bar</small>}</div></div>
            <div className="bb-lsets">
              {m.sets.map((s, k) => {
                const n = s.type === "normal" ? String(m.sets.slice(0, k + 1).filter((x) => x.type === "normal").length) : { warm: "W", drop: "D", max: "M" }[s.type as "warm"];
                return (
                  <div key={k} className={s.done ? "done" : ""}>
                    <span title={SET_TYPES[s.type]}>{n}</span>
                    {m.track === "weight" && <label><Num value={s.weight} label={`${m.name}, set ${k + 1}, weight`} hint="-" onChange={(weight) => setTo(m, k, { weight })} /><small>{p.unit}</small></label>}
                    {(m.track === "weight" || m.track === "reps") && <label><Num value={s.reps} label={`${m.name}, set ${k + 1}, reps`} hint="-" onChange={(reps) => setTo(m, k, { reps: reps === null ? null : Math.round(reps) })} /><small>reps</small></label>}
                    {m.track === "distance" && <label><Num value={s.dist} label={`${m.name}, set ${k + 1}, distance`} hint="-" onChange={(dist) => setTo(m, k, { dist })} /><small>{p.far}</small></label>}
                    {(m.track === "time" || m.track === "distance") && <label><Num value={s.secs} label={`${m.name}, set ${k + 1}, time`} hint="0:00" {...secsBox} onChange={(secs) => setTo(m, k, { secs })} /><small>min:sec</small></label>}
                    {m.track === "time" && !!s.secs && !s.done && <button className="jb-ico" aria-label={`Time set ${k + 1}`} onClick={() => timers.start(`${m.id}${k}`, m.name, s.secs!)}><Icon name="clock" size={20} /></button>}
                    <button className={`jb-tick ${s.done ? "on" : ""}`} aria-pressed={s.done} aria-label={`${m.name}, set ${k + 1} done`} onClick={() => tick(m, k)}>{s.done && <Icon name="check" size={18} />}</button>
                  </div>
                );
              })}
            </div>
            <div className="bb-row small">
              <button className="bb-link" onClick={() => change(m.id, { sets: [...m.sets, { ...(m.sets[m.sets.length - 1] ?? { type: "normal", reps: null, weight: null, secs: null, dist: null }), type: "normal", done: false }] })}>Add a set</button>
              {m.sets.length > 1 && !m.sets[m.sets.length - 1].done && <button className="bb-link" onClick={() => change(m.id, { sets: m.sets.slice(0, -1) })}>One less</button>}
              <button className="bb-link" onClick={() => setAdding(adding === m.id ? false : m.id)}>Swap</button>
            </div>
            {adding === m.id && <MovePicker recent={EXERCISES[m.ex ?? ""] ? Object.entries(EXERCISES).filter(([x, e]) => x !== m.ex && e.group === EXERCISES[m.ex!].group && e.main?.[0] === EXERCISES[m.ex!].main?.[0]).map(([ex, e]) => ({ ex, name: e.name })) : []} onClose={() => setAdding(false)}
              onPick={(ex, name) => { put(live.moves.map((x) => (x.id === m.id ? { ...liveMove({ ...makeMove(ex, name, Math.max(1, m.sets.length)), rest: m.rest, link: m.link }, logs, p), id: m.id } : x))); setAdding(false); }} />}
            <details className="bb-how" open={!!m.note || undefined}><summary>Note and how to</summary><input value={m.note} maxLength={400} aria-label={`Note on ${m.name}`} placeholder="Note for next time" onChange={(e) => change(m.id, { note: e.target.value })} />{last?.note && <p>Last time you wrote: {last.note}</p>}{m.ex && EXERCISES[m.ex] && <><p>{EXERCISES[m.ex].how}</p><p>{EXERCISES[m.ex].swap}</p></>}<a href={watchUrl(m.name)} target="_blank" rel="noopener noreferrer">Watch it on YouTube</a></details>
          </section>
        );
      })}
      {adding === "add" ? <MovePicker recent={logs.slice(0, 12).flatMap((l) => l.moves).filter((m, k, xs) => xs.findIndex((x) => moveKey(x) === moveKey(m)) === k && !live.moves.some((x) => moveKey(x) === moveKey(m)))} onClose={() => setAdding(false)} onPick={(ex, name) => { put([...live.moves, liveMove(makeMove(ex, name), logs, p)]); setAdding(false); }} />
        : <button className="jb-chip" style={{ width: "auto", margin: 0, alignSelf: "flex-start" }} onClick={() => setAdding("add")}><Icon name="plus" size={16} /> Add a move just for today</button>}
      <div className="bb-row"><button className="bb-go solid" onClick={finishUp}><Icon name="check" size={18} /> Finish</button><Sure ask="Throw this workout away?" onYes={drop}>Cancel workout</Sure></div>
      <p className="bb-hint">Keep Lively open to hear the rest timer. Closed by accident? This workout waits here for you.</p>
    </>
  );
}

// ---------- what you've done ----------
function Progress({ p, logs, planId, today, openLog, openMove }: { p: WorkoutPlan; logs: WorkoutLog[] | null; planId: string; today: string; openLog: (id: string) => void; openMove: (k: string) => void }) {
  const [every, setEvery] = useState(false), [more, setMore] = useState(20);
  const mine = (logs ?? []).filter((l) => every || l.planId === planId), other = (logs ?? []).some((l) => l.planId !== planId);
  const all = stories(mine, p), mon = mondayOf(today);
  const weeks = Array.from({ length: 8 }, (_, n) => { const from = addDays(mon, (n - 7) * 7), to = addDays(from, 6); return { from, n: mine.filter((l) => l.day >= from && l.day <= to).length }; }), top = Math.max(1, ...weeks.map((w) => w.n));
  if (!logs) return <p role="status">Finding your past workouts...</p>;
  return (
    <>
      {other && <div className="bb-pills"><button className={every ? "" : "on"} aria-pressed={!every} onClick={() => setEvery(false)}>This plan</button><button className={every ? "on" : ""} aria-pressed={every} onClick={() => setEvery(true)}>Everything I've done</button></div>}
      {!mine.length ? <section className="bb-card"><h3>Nothing here yet</h3><p>Finish a workout and it shows up here: your best on each move, how it's changed, and every workout you've done.</p></section> : (
        <>
          <section className="jb-card"><h3>Your last eight weeks</h3>
            <div className="jb-bars" role="img" aria-label={`Workouts in the last eight weeks: ${weeks.map((w) => w.n).join(", ")}`}>{weeks.map((w, n) => <span key={w.from}><small>{w.n || ""}</small><i style={{ height: `${(w.n / top) * 54 + 2}px` }} /><small>{n === 7 ? "Now" : n % 2 ? fmtDate(w.from, { month: "short", day: "numeric" }) : ""}</small></span>)}</div>
          </section>
          {all.length > 0 && <section><h3 className="bb-h">Your bests</h3><div className="bb-list">{all.slice(0, 40).map((s) => <button key={s.key} onClick={() => openMove(s.key)}><span><b>{s.name}</b><small>{saySet(s.best.set, s.track, p)} · {fmtDate(s.best.day, { month: "short", day: "numeric" })}</small></span><Spark points={s.points.slice(-12).map((x) => x.score)} /><Icon name="right" size={18} /></button>)}</div></section>}
          <section><h3 className="bb-h">Every workout</h3><div className="bb-list">{mine.slice(0, more).map((l) => <button key={l.id} onClick={() => openLog(l.id)}><span><b>{l.name}</b><small>{[fmtDate(l.day, short), l.mins ? `${l.mins} min` : "", l.effort ? EFFORTS[l.effort].toLowerCase() : ""].filter(Boolean).join(" · ")}</small></span><Icon name="right" size={18} /></button>)}</div>{mine.length > more && <button className="jb-chip" onClick={() => setMore(more + 40)}>Show more</button>}</section>
        </>
      )}
      <p className="bb-hint"><Icon name="lock" size={12} /> Only you can see this, even on a plan you share.</p>
    </>
  );
}
function Spark({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const lo = Math.min(...points), hi = Math.max(...points);
  return <svg className="bb-spark" viewBox="0 0 60 24" aria-hidden><polyline points={points.map((v, i) => `${(i / (points.length - 1)) * 56 + 2},${21 - ((v - lo) / (hi - lo || 1)) * 18}`).join(" ")} /></svg>;
}
function Story({ s, p }: { s: MoveStory; p: WorkoutPlan }) {
  const pts = s.points.slice(-30), lo = Math.min(...pts.map((x) => x.score)), hi = Math.max(...pts.map((x) => x.score)), say = (n: number) => (s.track === "time" ? saySecs(n) : `${n} ${s.track === "weight" ? p.unit : s.track === "reps" ? "reps" : p.far}`);
  const xy = pts.map((x, i) => [pts.length > 1 ? (i / (pts.length - 1)) * 300 + 10 : 160, 108 - ((x.score - lo) / (hi - lo || 1)) * 88] as const);
  return (
    <>
      <header className="bb-head"><h2 className="jb-big">{s.name}</h2><p>Best: {saySet(s.best.set, s.track, p)} on {fmtDate(s.best.day, { month: "short", day: "numeric", year: "numeric" })}</p></header>
      {pts.length > 1 && <figure className="bb-chart"><svg viewBox="0 0 320 120" role="img" aria-label={`From ${say(pts[0].score)} to ${say(pts[pts.length - 1].score)} over ${pts.length} workouts`}><line x1="10" x2="310" y1="108" y2="108" /><polyline points={xy.map((a) => a.join()).join(" ")} />{xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" />)}</svg><figcaption><span>{fmtDate(pts[0].day, { month: "short", day: "numeric" })}: {say(pts[0].score)}</span><span>{fmtDate(pts[pts.length - 1].day, { month: "short", day: "numeric" })}: {say(pts[pts.length - 1].score)}</span></figcaption></figure>}
      <div className="bb-rows">{[...s.points].reverse().slice(0, 60).map((x, i) => <div key={i}><span>{fmtDate(x.day, short)}</span><b>{saySet(x.set, s.track, p)}</b></div>)}</div>
    </>
  );
}
function LogView({ l, onRemove }: { l: WorkoutLog; onRemove: () => void }) {
  return (
    <>
      <header className="bb-head"><h2 className="jb-big">{l.name}</h2><p>{[fmtDate(l.day, { weekday: "long", month: "long", day: "numeric" }), l.mins ? `${l.mins} min` : "", l.effort ? EFFORTS[l.effort] : ""].filter(Boolean).join(" · ")}</p>{l.note && <p className="bb-about">{l.note}</p>}</header>
      <ol className="bb-moves">{l.moves.map((m, i) => <li key={i}><span><b>{m.name}</b><small>{m.sets.map((s) => `${s.type === "warm" ? "warm-up " : ""}${saySet(s, m.track, l) || "done"}`).join(", ")}</small>{m.note && <small>{m.note}</small>}</span></li>)}</ol>
      <Sure ask="Delete this workout from your history?" onYes={onRemove}>Delete this workout</Sure>
    </>
  );
}
