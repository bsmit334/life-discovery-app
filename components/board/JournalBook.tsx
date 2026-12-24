"use client";
// A journal, open: one page for each day or week. What you type saves by itself. Pages save one after the
// other, and never on top of something newer from another device.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "../Icon";
import Mood from "./Mood";
import JournalSetup, { pageVars } from "./JournalSetup";
import { sendPhoto } from "./Album";
import { call } from "@/lib/client";
import { photoSrc } from "@/lib/albums";
import { addDays, cityToday, daysUntil, fmtDate } from "@/lib/dates";
import { MAX_ANSWER, MAX_PAGE_PHOTOS, MAX_TEXT, MOODS, amount, goalNow, isBlank, relog, mondayOf, pageDay, pageName, peekWith, step, type DidThis, type Every, type Goal, type GoalWeek, type Journal, type JournalPage, type JournalPeek, type PageLine } from "@/lib/journalKinds";

type At = { every: Every; day: string };
type Saving = "" | "saving" | "saved" | "failed";
const keyOf = (id: string, a: At) => `${id} ${a.every} ${a.day}`;
/** Words that couldn't be saved (no connection) wait here, so closing the journal doesn't lose them. */
const unsaved = new Map<string, JournalPage>();
const isUsed = (p: JournalPage) => !isBlank(p) || p.photos.length > 0;

/** A dropped connection is a TypeError with the browser's own words. */
const why = (e: unknown) => (e instanceof TypeError ? "You seem to be offline. Your words are still here." : (e as Error).message);

/** A box that grows with what's in it. */
function Words({ value, max, rows, label, placeholder, onChange }: { value: string; max: number; rows: number; label: string; placeholder?: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const t = ref.current, box = t?.closest(".jb-page");
    if (!t) return;
    const y = box?.scrollTop ?? 0;
    t.style.height = "auto";
    t.style.height = `${t.scrollHeight}px`;
    if (box) box.scrollTop = y;
  }, [value]);
  return <textarea ref={ref} className="jb-words" value={value} rows={rows} maxLength={max} aria-label={label} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
}

/** One goal on a page: tick it, count it, or add to it. */
function GoalRow({ g, every, value, log, week, onMark }: { g: Goal; every: Every; value: number; log: GoalWeek[] | null; week: string; onMark: (v: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const at = log ? goalNow(g, log, week) : null, tick = g.kind === "week" && every === "day";
  const [bad, setBad] = useState(false);
  function put(v: string) {
    setTyped(null);
    const n = amount(v);
    setBad(!!v.trim() && !n && Number(v) !== 0);
    if (n || !v.trim() || Number(v) === 0) onMark(n ?? 0);
  }
  return (
    <div className="jb-goal">
      {tick && <button className={`jb-tick ${value ? "on" : ""}`} aria-pressed={!!value} aria-label={g.text} onClick={() => onMark(value ? 0 : 1)}>{value > 0 && <Icon name="check" size={18} />}</button>}
      <div>
        <b>{g.text}</b>
        <small>{bad ? "Type a number, like 5" : at ? `${at.words}${g.kind === "week" ? " this week" : ""}${at.done ? (g.kind === "week" ? ", done" : ", you got there") : ""}` : ""}</small>
        {at && <span className="jb-bar"><i style={{ width: `${Math.min(100, (at.now / g.target) * 100)}%` }} /></span>}
      </div>
      {g.kind === "week" && every === "week" && <span className="jb-count"><button className="jb-ico" aria-label={`One less: ${g.text}`} disabled={!value} onClick={() => onMark(value - 1)}><Icon name="minus" size={16} /></button><b>{value}</b><button className="jb-ico" aria-label={`One more: ${g.text}`} disabled={value >= 21} onClick={() => onMark(value + 1)}><Icon name="plus" size={16} /></button></span>}
      {g.kind === "total" && <label className="jb-add"><input inputMode="decimal" maxLength={10} placeholder="Add" aria-label={`${g.text}: ${every === "week" ? "this week" : "this day"}${g.unit ? `, in ${g.unit}` : ""}`} value={typed ?? (value || "")} onChange={(e) => { setTyped(e.target.value); if (amount(e.target.value)) onMark(amount(e.target.value)!); }} onBlur={(e) => { if (typed !== null) put(e.target.value); }} />{g.unit && <small>{g.unit}</small>}</label>}
    </div>
  );
}

/** One goal over the last eight weeks. */
function GoalCard({ g, log, today }: { g: Goal; log: GoalWeek[]; today: string }) {
  const now = mondayOf(today), at = goalNow(g, log, now), left = g.by ? daysUntil(g.by) : null;
  const bars = Array.from({ length: 8 }, (_, n) => { const week = addDays(now, (n - 7) * 7); return { week, value: log.find((x) => x.id === g.id && x.week === week)?.value ?? 0 }; });
  const top = Math.max(g.kind === "week" ? g.target : 0, ...bars.map((b) => b.value)) || 1;
  return (
    <section className="jb-card">
      <h3>{g.text}</h3>
      <p>{at.words}{g.kind === "week" ? " this week" : ""}{at.done ? (g.kind === "week" ? ". Done for this week." : ". You got there.") : left !== null ? (left > 0 ? `, ${left} ${left === 1 ? "day" : "days"} to go` : left === 0 ? ", due today" : `, planned for ${fmtDate(g.by!, { month: "short", day: "numeric" })}`) : ""}</p>
      <span className="jb-bar"><i style={{ width: `${Math.min(100, (at.now / g.target) * 100)}%` }} /></span>
      <div className="jb-bars" role="img" aria-label={`Last eight weeks: ${bars.map((b) => b.value).join(", ")}`}>{bars.map((b, n) => <span key={b.week}><small>{b.value ? b.value.toLocaleString("en-CA") : ""}</small><i className={g.kind === "week" && b.value >= g.target ? "full" : ""} style={{ height: `${(b.value / top) * 54 + 2}px` }} /><small>{n === 7 ? "Now" : n % 2 ? fmtDate(b.week, { month: "short", day: "numeric" }) : ""}</small></span>)}</div>
    </section>
  );
}

export default function JournalBook({ id, journal: j, peek, did, follow, photosOn, onPeek, onChange, onRemove, onClose }: {
  id: string; journal: Journal; peek?: JournalPeek; did: DidThis[]; /** The board's paper colour. */ follow?: string; photosOn: boolean;
  onPeek: (p: JournalPeek) => void; onChange: (j: Journal) => void; onRemove: () => Promise<void>; onClose: () => void;
}) {
  const today = cityToday();
  const [at, setAt] = useState<At>({ every: j.every, day: pageDay(j.every, today) });
  const [page, setPage] = useState<JournalPage | null>(null);
  const [state, setState] = useState<Saving>("");
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState<JournalPage | null>(null);
  const [list, setList] = useState<PageLine[] | null>(null);
  const [setup, setSetup] = useState<false | "look" | "goals">(false);
  /** What every goal adds up to, and whether that view is open. */
  const [log, setLog] = useState<GoalWeek[] | null>(null);
  const [goals, setGoals] = useState(false);
  const [adding, setAdding] = useState("");
  const [zoom, setZoom] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  // The page being written: what's typed, whether it still needs saving, and the line its saves wait in.
  const live = useRef<{ page: JournalPage; dirty: boolean; used: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const line = useRef<Promise<unknown>>(Promise.resolve());
  const tell = useRef({ peek, onPeek });
  useEffect(() => { tell.current = { peek, onPeek }; });
  const queue = <T,>(fn: () => Promise<T>): Promise<T> => { const p = line.current.then(fn, fn); line.current = p.catch(() => {}); return p; };
  const url = (a: At) => `/api/journal/${id}?every=${a.every}&day=${a.day}`;

  /** Takes on what the server has, without touching words typed since. */
  function settle(mine: NonNullable<typeof live.current>, got: JournalPage) {
    mine.page = { ...mine.page, photos: got.photos, updatedAt: got.updatedAt };
    const is = isUsed(got);
    if (is || mine.used) {
      const next = peekWith(tell.current.peek, mine.used, got, is);
      tell.current.peek = next;
      tell.current.onPeek(next);
    }
    mine.used = is;
    if (live.current === mine) setPage(mine.page);
  }
  /** Saves the open page now. False when it couldn't. */
  function flush(force = false): Promise<boolean> {
    if (timer.current) clearTimeout(timer.current);
    const mine = live.current;
    if (!mine) return Promise.resolve(true);
    return queue(async () => {
      if (!mine.dirty) return true;
      mine.dirty = false;
      if (live.current === mine) setState("saving");
      const { every, day, text, mood, answers, goals: marks, updatedAt } = mine.page;
      try {
        const r = await call<{ page?: JournalPage; conflict?: JournalPage }>(`/api/journal/${id}`, { every, day, text, mood, answers, goals: marks, base: updatedAt, force }, "PUT");
        if (r.conflict) {
          mine.dirty = true;
          if (live.current === mine) { setConflict(r.conflict); setState("failed"); }
          return false;
        }
        settle(mine, r.page!);
        if (!mine.dirty) unsaved.delete(keyOf(id, mine.page));
        if (live.current === mine) { setState(mine.dirty ? "saving" : "saved"); setError(""); }
        return true;
      } catch (e) {
        mine.dirty = true;
        unsaved.set(keyOf(id, mine.page), mine.page);
        if (live.current === mine) { setState("failed"); setError(why(e)); }
        return false;
      }
    });
  }
  function edit(p: Partial<JournalPage>) {
    const mine = live.current;
    if (!mine) return;
    mine.page = { ...mine.page, ...p };
    mine.dirty = true;
    unsaved.set(keyOf(id, mine.page), mine.page);
    setPage(mine.page);
    setState("saving");
    if (timer.current) clearTimeout(timer.current);
    if (!conflict) timer.current = setTimeout(() => void flush(), 900);
  }

  useEffect(() => {
    let gone = false;
    live.current = null;
    setPage(null);
    setError("");
    setState("");
    setConflict(null);
    // Anything still being saved goes first, so this never reads an older page than the one just written.
    line.current.then(() => call<JournalPage>(url(at), undefined, "GET")).then((p) => {
      if (gone) return;
      const waiting = unsaved.get(keyOf(id, at));
      live.current = { page: waiting ? { ...p, text: waiting.text, mood: waiting.mood, answers: waiting.answers, goals: waiting.goals, updatedAt: waiting.updatedAt } : p, dirty: !!waiting, used: isUsed(p) };
      setPage(live.current.page);
      if (waiting) void flush();
    }).catch((e) => { if (!gone) setError(why(e)); });
    return () => { gone = true; };
  }, [id, at.every, at.day, tries]);
  useEffect(() => { if (conflict) document.querySelector(".jb-page")?.scrollTo(0, 0); }, [conflict]);
  const saveNow = useRef(flush);
  useEffect(() => { saveNow.current = flush; });
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") void saveNow.current(); };
    const leave = (e: BeforeUnloadEvent) => { if (live.current?.dirty) { void saveNow.current(); e.preventDefault(); } };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("beforeunload", leave);
    return () => { document.removeEventListener("visibilitychange", hide); window.removeEventListener("beforeunload", leave); void saveNow.current(); };
  }, []);

  /** The old page goes first, so it's never shown, or typed on, under the new day. */
  function turn(to: At) {
    live.current = null;
    setPage(null);
    setAt(to);
  }
  async function loadLog() {
    // After anything still saving, so the sums match the pages.
    await line.current;
    await call<{ weeks: GoalWeek[] }>(`/api/journal/${id}?goals=1`, undefined, "GET").then((r) => setLog(r.weeks)).catch(() => {});
  }
  const tracks = j.goals.length > 0;
  useEffect(() => { if (tracks) void loadLog(); }, [id, tracks, tries]);
  function mark(g: Goal, value: number) {
    const mine = live.current;
    if (!mine) return;
    const was = mine.page.goals.find((x) => x.id === g.id)?.value ?? 0;
    if (value === was) return;
    setLog((l) => (l ? relog(l, g.id, mondayOf(mine.page.day), value - was) : l));
    edit({ goals: [...mine.page.goals.filter((x) => x.id !== g.id), ...(value > 0 ? [{ id: g.id, value }] : [])] });
  }
  async function go(to: At) {
    setGoals(false);
    if (to.every === at.every && to.day === at.day) return setList(null);
    if (!(await flush())) return;
    setList(null);
    turn(to);
  }
  async function close() {
    if (await flush()) onClose();
    else if (!conflict && window.confirm("This page hasn't saved yet. Close it anyway? Lively tries again next time you open it, as long as you don't close the app.")) onClose();
  }
  async function lookBack() {
    setGoals(false);
    if (list) return setList(null);
    if (!(await flush())) return;
    try { setList((await call<{ pages: PageLine[] }>(`/api/journal/${id}`, undefined, "GET")).pages); } catch (e) { setError(why(e)); }
  }
  async function addPhotos(files: File[]) {
    const mine = live.current;
    if (!mine || !files.length || !(await flush())) return;
    setError("");
    for (const [n, f] of files.entries()) {
      setAdding(files.length > 1 ? `Adding ${n + 1} of ${files.length}` : "Adding");
      try {
        await queue(async () => settle(mine, (await sendPhoto<{ page: JournalPage }>(f, `/api/journal/${id}/photos`, { every: mine.page.every, day: mine.page.day })).page));
      } catch (e) { setError(why(e)); break; }
    }
    setAdding("");
  }
  async function removePhoto(photo: string) {
    const mine = live.current;
    if (!mine || !window.confirm("Delete this photo from the page?")) return;
    try {
      await call(`/api/board/photos/${photo}`, undefined, "DELETE");
      setZoom(null);
      // Saving again tidies up: a page with nothing left on it is taken out.
      mine.page = { ...mine.page, photos: mine.page.photos.filter((x) => x.id !== photo) };
      mine.dirty = true;
      setPage(mine.page);
      if (tell.current.peek?.photo === photo) { const next = { ...tell.current.peek, photo: null }; tell.current.peek = next; tell.current.onPeek(next); }
      void flush();
    } catch (e) { setError(why(e)); }
  }
  async function removePage() {
    const mine = live.current;
    if (!mine || !window.confirm("Delete this page and its photos? This can't be undone.")) return;
    try {
      await queue(async () => {
        await call(url(at), undefined, "DELETE");
        mine.dirty = false;
        unsaved.delete(keyOf(id, at));
        const empty: JournalPage = { ...at, text: "", mood: null, answers: [], goals: [], photos: [], updatedAt: null };
        mine.page = empty;
        settle(mine, empty);
      });
      setState("");
      setConflict(null);
      void loadLog();
    } catch (e) { setError(why(e)); }
  }

  const name = pageName(at.every, at.day, today), now = pageDay(at.every, today), isNow = at.day === now;
  const last = at.every === "week" ? addDays(at.day, 6) : at.day;
  const things = did.filter((d) => d.day >= at.day && d.day <= last).slice(0, 12);
  // What the journal asks now, and any older question this page already answered.
  const asked = page ? [...j.questions.map((q) => ({ id: q.id, q: q.text })), ...page.answers.filter((a) => !j.questions.some((q) => q.id === a.id)).map((a) => ({ id: a.id, q: a.q }))] : [];
  const answer = (qid: string, q: string, text: string) => { const xs = live.current!.page.answers; edit({ answers: xs.some((a) => a.id === qid) ? xs.map((a) => (a.id === qid ? { ...a, q, text } : a)) : [...xs, { id: qid, q, text }] }); };
  const week = mondayOf(at.day), marks = new Map((peek?.recent ?? []).map((r) => [`${r.every} ${r.day}`, r]));
  const months: [string, PageLine[]][] = [];
  for (const p of list ?? []) { const m = p.day.slice(0, 7); if (months[months.length - 1]?.[0] === m) months[months.length - 1][1].push(p); else months.push([m, [p]]); }
  const open = zoom ? page?.photos.find((p) => p.id === zoom) : undefined;

  return (
    <div className="modal-back jb-back" onClick={() => void close()}>
      <div className={`jb jpaper-${j.paper}`} style={pageVars(j, follow)} role="dialog" aria-modal="true" aria-label={j.title} onClick={(e) => e.stopPropagation()}>
        <header className="jb-top">
          <button className="jb-ico" aria-label="Close" onClick={() => void close()}><Icon name="x" size={20} /></button>
          <b>{j.title}</b>
          <span className="jb-state" role="status">{state === "saving" ? "Saving" : state === "saved" ? "Saved" : state === "failed" ? "Not saved" : ""}</span>
          {tracks && <button className={`jb-ico ${goals ? "on" : ""}`} aria-label="Your goals" aria-pressed={goals} onClick={() => { setList(null); setGoals(!goals); }}><Icon name="trend" size={18} /></button>}
          <button className={`jb-ico ${list ? "on" : ""}`} aria-label="Look back" aria-pressed={!!list} onClick={() => void lookBack()}><Icon name="stack" size={18} /></button>
          <button className="jb-ico" aria-label="Customize this journal" onClick={() => setSetup("look")}><Icon name="brush" size={18} /></button>
        </header>
        {goals && tracks ? (
          <div className="jb-page">
            <h2 className="jb-big">Your goals</h2>
            {!log && <p role="status">Adding it up...</p>}
            {log && j.goals.map((g) => <GoalCard key={g.id} g={g} log={log} today={today} />)}
            <button className="jb-chip jb-now" onClick={() => setSetup("goals")}>Change goals</button>
          </div>
        ) : list ? (
          <div className="jb-page">
            <h2 className="jb-big">Look back</h2>
            {!list.length && <p>Pages you write show up here.</p>}
            {months.map(([m, xs]) => (
              <section key={m} className="jb-month">
                <h3>{fmtDate(`${m}-01`, { month: "long", year: "numeric" })}</h3>
                {xs.map((p) => (
                  <button key={`${p.every} ${p.day}`} onClick={() => void go({ every: p.every, day: p.day })}>
                    <span className="jb-num"><b>{Number(p.day.slice(8))}</b><small>{p.every === "week" ? "Week" : fmtDate(p.day, { weekday: "short" })}</small></span>
                    <span className="jb-peek">{p.peek || (p.photos || p.goals ? "" : "No words, just how it felt")}{p.goals > 0 && <small>{p.goals} {p.goals === 1 ? "goal" : "goals"} marked</small>}{p.photos > 0 && <small>{p.photos} {p.photos === 1 ? "photo" : "photos"}</small>}</span>
                    {p.mood && <Mood n={p.mood} size={26} />}
                  </button>
                ))}
              </section>
            ))}
          </div>
        ) : (
          <div className="jb-page" key={`${at.every} ${at.day}`}>
            <div className="jb-when">
              <button className="jb-ico" aria-label={at.every === "week" ? "The week before" : "The day before"} onClick={() => void go({ ...at, day: step(at.every, at.day, -1) })}><Icon name="left" size={20} /></button>
              <div><h2 className="jb-big">{name.big}</h2><small>{name.small}</small></div>
              <button className="jb-ico" aria-label={at.every === "week" ? "The week after" : "The day after"} disabled={isNow} onClick={() => void go({ ...at, day: step(at.every, at.day, 1) })}><Icon name="right" size={20} /></button>
            </div>
            {at.every === "day" && (
              <div className="jb-week">
                {[0, 1, 2, 3, 4, 5, 6].map((n) => {
                  const d = addDays(week, n), r = marks.get(`day ${d}`);
                  return <button key={d} disabled={d > today} className={d === at.day ? "on" : ""} aria-current={d === at.day ? "date" : undefined} aria-label={`${fmtDate(d, { weekday: "long", month: "long", day: "numeric" })}${r ? ", written" : ""}`} onClick={() => void go({ every: "day", day: d })}>
                    <small>{fmtDate(d, { weekday: "narrow" })}</small><b>{Number(d.slice(8))}</b><i className={r ? "yes" : ""} />
                  </button>;
                })}
              </div>
            )}
            {(!isNow || at.every !== j.every) && <button className="jb-chip jb-now" onClick={() => void go({ every: j.every, day: pageDay(j.every, today) })}>Go to {j.every === "week" ? "this week" : "today"}</button>}
            {conflict && (
              <div className="jb-note" role="alert">
                <p>This page was changed somewhere else since you opened it.</p>
                <button className="jb-chip" onClick={() => { setConflict(null); void flush(true); }}>Keep what's here</button>
                <button className="jb-chip" onClick={() => { unsaved.delete(keyOf(id, at)); live.current = { page: conflict, dirty: false, used: isUsed(conflict) }; setPage(conflict); setConflict(null); setState(""); void loadLog(); }}>Use the other one</button>
              </div>
            )}
            {error && <div className="jb-note" role="alert"><p>{error}</p><button className="jb-chip" onClick={() => { setError(""); if (page) void flush(); else setTries((n) => n + 1); }}>Try again</button></div>}
            {!page && !error && <p role="status">Opening the page...</p>}
            {page && (
              <>
                {(j.mood || page.mood) && (
                  <div className="jb-moods" role="group" aria-label={`How the ${at.every} felt`}>
                    {MOODS.map((m) => <button key={m.id} className={page.mood === m.id ? "on" : page.mood ? "off" : ""} aria-pressed={page.mood === m.id} onClick={() => edit({ mood: page.mood === m.id ? null : m.id })}><Mood n={m.id} size={34} /><small>{m.label}</small></button>)}
                  </div>
                )}
                {tracks && (
                  <div className="jb-goals" role="group" aria-label="Goals">
                    {j.goals.map((g) => <GoalRow key={g.id} g={g} every={at.every} value={page.goals.find((x) => x.id === g.id)?.value ?? 0} log={log} week={week} onMark={(v) => mark(g, v)} />)}
                  </div>
                )}
                {things.length > 0 && j.did && j.words && (
                  <div className="jb-did">
                    <small>{at.every === "week" ? "From your week in Lively" : "From your day in Lively"}. Tap one to write about it.</small>
                    <div>{things.map((d) => <button key={`${d.day} ${d.title}`} className="jb-chip" onClick={() => { const t = live.current!.page.text; edit({ text: `${t}${t && !t.endsWith("\n") ? "\n" : ""}${d.title}: `.slice(0, MAX_TEXT) }); }}><Icon name={d.tried ? "check" : "calendar"} size={13} /> {d.title}</button>)}</div>
                  </div>
                )}
                {asked.map((x) => <div key={x.id} className="jb-q"><b>{x.q}</b><Words rows={2} max={MAX_ANSWER} label={x.q} placeholder="Write here" value={page.answers.find((a) => a.id === x.id)?.text ?? ""} onChange={(v) => answer(x.id, x.q, v)} /></div>)}
                {(j.words || page.text) && <div className="jb-q">{asked.length > 0 && <b>Anything else</b>}<Words rows={asked.length ? 3 : 9} max={MAX_TEXT} label="Your page" placeholder={at.every === "week" ? "How was your week?" : "What's on your mind?"} value={page.text} onChange={(text) => edit({ text })} /></div>}
                {(page.photos.length > 0 || (j.photos && photosOn)) && (
                  <div className="jb-photos">
                    {page.photos.map((p) => <button key={p.id} aria-label="Open photo" onClick={() => setZoom(p.id)}><img src={photoSrc(p.id, "small")} alt="" loading="lazy" /></button>)}
                    {j.photos && photosOn && page.photos.length < MAX_PAGE_PHOTOS && (
                      <label className={adding ? "busy" : ""}><Icon name="camera" size={20} /><span aria-live="polite">{adding || "Add photos"}</span>
                        <input type="file" accept="image/*" multiple disabled={!!adding} onChange={(e) => { const fs = [...(e.target.files ?? [])].slice(0, MAX_PAGE_PHOTOS - page.photos.length); e.target.value = ""; void addPhotos(fs); }} />
                      </label>
                    )}
                  </div>
                )}
                {!tracks && <button className="jb-chip jb-now jb-start" onClick={() => setSetup("goals")}><Icon name="plus" size={13} /> Track a goal</button>}
                <footer className="jb-foot"><span><Icon name="lock" size={12} /> Only you can open this.</span>{isUsed(page) && <button onClick={() => void removePage()}>Delete page</button>}</footer>
              </>
            )}
          </div>
        )}
        {open && (
          <div className="jb-zoom" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setZoom(null)}>
            <img src={photoSrc(open.id, "full")} alt="" onClick={(e) => e.stopPropagation()} />
            <div><button onClick={(e) => { e.stopPropagation(); void removePhoto(open.id); }}>Delete</button><button onClick={() => setZoom(null)}>Close</button></div>
          </div>
        )}
      </div>
      {setup && (
        <div onClick={(e) => e.stopPropagation()}>
          <JournalSetup toGoals={setup === "goals"} journal={j} follow={follow} onClose={() => setSetup(false)}
            onSave={async (next) => { if (next.every !== j.every && !(await flush())) throw new Error("Your page hasn't saved yet. Try again in a moment."); onChange(next); setSetup(false); if (next.every !== j.every) turn({ every: next.every, day: pageDay(next.every, today) }); }}
            onRemove={async () => { if (timer.current) clearTimeout(timer.current); if (live.current) live.current.dirty = false; unsaved.delete(keyOf(id, at)); await onRemove(); }} />
        </div>
      )}
    </div>
  );
}
