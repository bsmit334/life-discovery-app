"use client";
// What an open workout plan, cookbook or list shares: the page it's on, moving between its screens, changing its look,
// a few small inputs, timers, and keeping the phone awake while you train or cook.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "../../Icon";
import { pageVars } from "../JournalSetup";
import PhotoField from "../../own/PhotoField";
import { JOURNAL_FONTS, PAGE_COLOURS, type JournalFont } from "@/lib/journalKinds";
import { shown, type Look } from "@/lib/bookKinds";
import { saySecs } from "@/lib/workoutKinds";

/** What the board hands an open book. */
export interface BookProps<T> {
  id: string; data: T; onChange: (d: T) => void;
  /** Made by you, rather than shared with you. */
  mine: boolean;
  /** Friends edit this board too, and whether they can see and change this. */
  together: boolean; shared: boolean; onShared: (on: boolean) => void;
  /** The board's paper colour, and whether photos can be added. */
  follow?: string; uploads: boolean;
  /** Something went wrong saving, in words. */
  error: string;
  onRemove: () => Promise<void>; onClose: () => void;
}

/** Screens inside a book. Each has its own step in the phone's history, so Back goes up one screen, not out. */
export function useScreens<S extends { v: string }>(home: S) {
  const read = (): S => ((typeof window !== "undefined" && window.history.state?.at) as S) || home;
  const [at, setAt] = useState<S>(read);
  useEffect(() => {
    const back = () => setAt(read());
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  return {
    at,
    go(s: S) { window.history.pushState({ ...window.history.state, at: s, depth: (window.history.state?.depth ?? 0) + 1 }, "", window.location.href); setAt(s); document.querySelector(".jb-page")?.scrollTo(0, 0); },
    /** Another screen in this one's place. */
    swap(s: S) { window.history.replaceState({ ...window.history.state, at: s }, "", window.location.href); setAt(s); document.querySelector(".jb-page")?.scrollTo(0, 0); },
    back() { if (window.history.state?.depth) window.history.back(); else setAt(home); },
    /** All the way up to the first screen. */
    top() { const n = window.history.state?.depth ?? 0; if (n) window.history.go(-n); else setAt(home); },
  };
}

/** Something being edited. Saves itself a moment after you stop, and when you leave. */
export function useDraft<T>(first: T, save: (v: T) => void): [T, (p: Partial<T>) => void] {
  const [d, setD] = useState(first);
  const live = useRef({ d: first, dirty: false, save });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { live.current.save = save; });
  const flush = () => { if (timer.current) clearTimeout(timer.current); if (live.current.dirty) { live.current.dirty = false; live.current.save(live.current.d); } };
  const last = useRef(flush);
  last.current = flush;
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") last.current(); };
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); last.current(); };
  }, []);
  return [d, (p) => {
    const next = { ...live.current.d, ...p };
    live.current.d = next;
    live.current.dirty = true;
    setD(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => last.current(), 900);
  }];
}

/** Keeps the screen on, where the phone allows it. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, gone = false;
    const ask = () => { if (document.visibilityState === "visible") navigator.wakeLock.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => {}); };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => { gone = true; document.removeEventListener("visibilitychange", ask); void lock?.release().catch(() => {}); };
  }, [on]);
}

let sound: AudioContext | null = null;
/** Phones only let a page make sound after a tap, so starting a timer gets the sound ready. */
export function readySound() { try { sound ??= new AudioContext(); void sound.resume(); } catch { /* no sound here */ } }
export function chime() {
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* not on this phone */ }
  if (!sound) return;
  for (const [n, f] of [660, 880, 1100].entries()) {
    const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + n * 0.22;
    o.frequency.value = f; o.connect(g); g.connect(sound.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.start(t); o.stop(t + 0.22);
  }
}
export interface Timer { id: string; label: string; ends: number; secs: number; /** Seconds left while it's paused. */ held: number | null; rang: boolean }
/** Timers count to a moment, not by ticks, so they're still right after the screen was off. */
export function useTimers() {
  const [timers, setTimers] = useState<Timer[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const running = timers.some((t) => t.held === null && !t.rang);
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [running]);
  const due = timers.filter((t) => t.held === null && !t.rang && t.ends <= now).map((t) => t.id).join();
  useEffect(() => {
    if (!due) return;
    chime();
    setTimers((xs) => xs.map((t) => (due.split(",").includes(t.id) ? { ...t, rang: true } : t)));
  }, [due]);
  const left = (t: Timer) => t.held ?? Math.max(0, Math.ceil((t.ends - now) / 1000));
  return {
    timers, left,
    start(id: string, label: string, secs: number) { readySound(); setNow(Date.now()); setTimers((xs) => [...xs.filter((t) => t.id !== id), { id, label, secs, ends: Date.now() + secs * 1000, held: null, rang: false }]); },
    add(id: string, by: number) { setNow(Date.now()); setTimers((xs) => xs.map((t) => (t.id === id ? { ...t, rang: false, held: t.held === null ? null : Math.max(1, t.held + by), ends: Math.max(Date.now(), t.ends) + by * 1000 } : t))); },
    hold(id: string) { setTimers((xs) => xs.map((t) => (t.id !== id ? t : t.held === null ? { ...t, held: Math.max(0, Math.ceil((t.ends - Date.now()) / 1000)) } : { ...t, held: null, ends: Date.now() + t.held * 1000 }))); setNow(Date.now()); },
    stop(id: string) { setTimers((xs) => xs.filter((t) => t.id !== id)); },
  };
}
export function TimerBar({ api }: { api: ReturnType<typeof useTimers> }) {
  if (!api.timers.length) return null;
  return (
    <div className="bb-timers" role="group" aria-label="Timers">
      {api.timers.map((t) => {
        const left = api.left(t);
        return (
          <div key={t.id} className={`bb-timer ${t.rang ? "done" : ""}`}>
            <i style={{ width: `${t.rang ? 100 : 100 - (left / t.secs) * 100}%` }} />
            <span><b role="timer">{t.rang ? "Done" : saySecs(left)}</b><small>{t.label}</small></span>
            {!t.rang && <button onClick={() => api.hold(t.id)} aria-label={t.held === null ? `Pause ${t.label}` : `Go on with ${t.label}`}><Icon name={t.held === null ? "pause" : "play"} size={16} /></button>}
            <button onClick={() => api.add(t.id, t.secs >= 300 ? 60 : 15)}>{t.secs >= 300 ? "+1 min" : "+15 s"}</button>
            <button onClick={() => api.stop(t.id)}>{t.rang ? "OK" : "Skip"}</button>
          </div>
        );
      })}
    </div>
  );
}

/** The open book: its paper, its top bar, and whatever screen is on. */
export function Shell({ look, follow, name, label, onBack, onClose, actions, error, foot, children }: {
  look: Look; follow?: string; /** Its name, in the bar. */ name: string; label: string;
  /** Up one screen. Left out on the first one. */ onBack?: () => void; onClose: () => void;
  actions?: ReactNode; error?: string; /** Stays at the bottom. */ foot?: ReactNode; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="modal-back jb-back" onClick={onClose}>
      <div ref={box} tabIndex={-1} className={`jb bb ${(pageVars(look, follow) as Record<string, string>)["--ji"].startsWith("#f") ? "night" : ""}`} role="dialog" aria-modal="true" aria-label={label} style={pageVars(look, follow)} onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); (onBack ?? onClose)(); } }}>
        <div className="jb-top">
          {onBack ? <button className="jb-ico" aria-label="Back" onClick={onBack}><Icon name="back" size={20} /></button> : <span style={{ width: 10 }} />}
          <b>{name}</b>
          {actions}
          <button className="jb-ico" aria-label="Close" onClick={onClose}><Icon name="x" size={20} /></button>
        </div>
        {error && <p className="bb-error" role="alert">{error}</p>}
        <div className="jb-page">{children}</div>
        {foot}
      </div>
    </div>
  );
}

/** Its name, colour, writing, cover and who can see it, plus anything of its own passed in. */
export function LookFields({ title, about, look, uploads, onTitle, onAbout, onLook, together, mine, shared, onShared, what }: {
  title: string; about: string; look: Look; uploads: boolean; what: string;
  onTitle: (v: string) => void; onAbout: (v: string) => void; onLook: (l: Look) => void;
  together: boolean; mine: boolean; shared: boolean; onShared: (on: boolean) => void;
}) {
  const [err, setErr] = useState("");
  const own = !!look.color && !PAGE_COLOURS.includes(look.color);
  return (
    <>
      <div className="field"><label htmlFor="bb-t">Name</label><input id="bb-t" maxLength={60} value={title} onChange={(e) => onTitle(e.target.value)} /></div>
      <div className="field"><label htmlFor="bb-a">About it (optional)</label><textarea id="bb-a" rows={2} maxLength={1000} value={about} onChange={(e) => onAbout(e.target.value)} /></div>
      <div className="field"><label>Page colour</label>
        <div className="js-colours" role="group" aria-label="Page colour">
          <button type="button" className={`js-follow ${look.color === null ? "on" : ""}`} aria-pressed={look.color === null} onClick={() => onLook({ ...look, color: null })}>Match board</button>
          {PAGE_COLOURS.map((c, n) => <button key={c} type="button" className={look.color === c ? "on" : ""} aria-pressed={look.color === c} aria-label={`Colour ${n + 1}`} style={{ background: c }} onClick={() => onLook({ ...look, color: c })} />)}
          <label className={own ? "on" : ""} style={own ? { background: look.color! } : undefined}><input type="color" value={look.color ?? "#fbfaf6"} aria-label="Your own colour" onChange={(e) => onLook({ ...look, color: e.target.value })} /></label>
        </div>
      </div>
      <div className="field"><label>Writing</label><div className="bb-pills" role="group" aria-label="Writing">
        {(Object.keys(JOURNAL_FONTS) as JournalFont[]).map((k) => <button key={k} type="button" className={look.font === k ? "on" : ""} aria-pressed={look.font === k} style={{ fontFamily: JOURNAL_FONTS[k].family }} onClick={() => onLook({ ...look, font: k })}>{JOURNAL_FONTS[k].label}</button>)}
      </div></div>
      {uploads && <PhotoField value={look.cover} onChange={(cover) => onLook({ ...look, cover })} onError={setErr} onBusy={() => {}} />}
      {err && <p className="small" role="alert">{err}</p>}
      {together && mine && <label className="tick"><input type="checkbox" checked={shared} onChange={(e) => onShared(e.target.checked)} /> <span>Let the friends editing this board see and change this {what}</span></label>}
    </>
  );
}
export const Cover = ({ look }: { look: Look }) => (shown(look.cover) ? <img className="bb-cover" src={look.cover!} alt="" referrerPolicy="no-referrer" /> : null);

export function Stars({ value, onChange, label = "Rating" }: { value: number | null; onChange?: (v: number | null) => void; label?: string }) {
  if (!onChange) return value ? <span className="bb-stars" role="img" aria-label={`${value} out of 5`}>{[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= value ? "on" : ""}><Icon name="star" size={13} /></span>)}</span> : null;
  return <span className="bb-stars big" role="group" aria-label={label}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className={n <= (value ?? 0) ? "on" : ""} aria-pressed={value === n} aria-label={`${n} out of 5`} onClick={() => onChange(value === n ? null : n)}><Icon name="star" size={24} /></button>)}</span>;
}
/** A number that can be half typed. It's only passed on once it can be read, or cleared. */
export function Num({ value, onChange, label, hint, read = (s) => { const n = Number(s.trim().replace(",", ".")); return s.trim() && Number.isFinite(n) && n >= 0 ? n : null; }, say = String, wide }: { value: number | null; onChange: (v: number | null) => void; label: string; hint?: string; read?: (s: string) => number | null; say?: (n: number) => string; wide?: boolean }) {
  const [typed, setTyped] = useState<string | null>(null);
  return <input className={`bb-num ${wide ? "wide" : ""}`} inputMode={say === String ? "decimal" : "text"} maxLength={12} aria-label={label} placeholder={hint} value={typed ?? (value === null ? "" : say(value))}
    onFocus={(e) => e.target.select()} onChange={(e) => { setTyped(e.target.value); const n = read(e.target.value); if (n !== null || !e.target.value.trim()) onChange(n); }} onBlur={() => setTyped(null)} />;
}
export const PickPhoto = PhotoField;
/** Asks once before something is deleted. */
export function Sure({ children, ask, onYes, className = "bb-link" }: { children: ReactNode; ask: string; onYes: () => void; className?: string }) {
  const [on, setOn] = useState(false);
  return on ? <span className="bb-sure" role="alert"><span>{ask}</span><button className="jb-chip" onClick={() => { setOn(false); onYes(); }}>Yes, delete</button><button className="jb-chip" onClick={() => setOn(false)}>Keep it</button></span> : <button className={className} onClick={() => setOn(true)}>{children}</button>;
}
