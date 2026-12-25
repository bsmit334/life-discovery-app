"use client";
// The sheets that open from a chat's + button: a poll, a plan, a place or event, a sticker.
import { smallPhoto } from "@/lib/photoSize";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import type { Found } from "@/lib/chatFind";
import { dayName, POLL_OPTIONS, STICKERS, type PollKind, type StickerId } from "@/lib/chatKinds";
import { addDays, cityToday } from "@/lib/dates";
import type { GroupPlan } from "@/lib/friends";
import type { InviteResult } from "@/lib/planInvites";
import Icon from "../Icon";

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-back" onClick={onClose} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}

const nice = (d: string, n: number) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : dayName(d));
/** The next week as buttons, and any later day. */
export function DayPick({ picked, onToggle }: { picked: string[]; onToggle: (d: string) => void }) {
  const today = cityToday();
  const soon = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  return (
    <div><div className="inv-days" role="group" aria-label="Day">
      {soon.map((d, n) => <button key={d} type="button" className={`pill ${picked.includes(d) ? "on" : ""}`} aria-pressed={picked.includes(d)} onClick={() => onToggle(d)}>{nice(d, n)}</button>)}
      {picked.filter((d) => !soon.includes(d)).map((d) => <button key={d} type="button" className="pill on" aria-pressed="true" onClick={() => onToggle(d)}>{dayName(d)}</button>)}
      <label className="pill night-date"><Icon name="calendar" size={16} /> Later<input type="date" min={today} value="" aria-label="Pick a later day" onChange={(e) => e.target.value && !picked.includes(e.target.value) && onToggle(e.target.value)} /></label>
    </div></div>
  );
}

/** Search Lively's places and upcoming events. */
export function Finder({ onPick, typed }: { onPick: (f: Found) => void; /** Also offer what they typed, as it is. */ typed?: (text: string) => void }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<Found[] | null>(null);
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) return setList(null);
    let live = true;
    const t = setTimeout(() => fetch(`/api/messages/find?q=${encodeURIComponent(text)}`).then((r) => (r.ok ? r.json() : [])).catch(() => []).then((j) => live && setList(j)), 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  return (
    <div className="people-pick">
      <div className="dm-search"><Icon name="search" size={16} /><input autoFocus value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder="Search places and events" aria-label="Search places and events" /></div>
      <div className="people-list">
        {typed && q.trim() && <button type="button" className="dm-person" onClick={() => { typed(q.trim()); setQ(""); }}><span className="cf-pic"><Icon name="plus" size={18} /></span><span className="cf-text"><b className="ellipsis">{q.trim()}</b><span className="muted small">Use what I typed</span></span></button>}
        {list?.map((f) => (
          <button key={f.id} type="button" className="dm-person" onClick={() => { onPick(f); setQ(""); }}>
            <span className="cf-pic">{f.image ? <img src={smallPhoto(f.image, 300)} alt="" loading="lazy" /> : <Icon name={f.kind === "cityEvent" ? "calendar" : "pin"} size={18} />}</span>
            <span className="cf-text"><b className="ellipsis">{f.title}</b><span className="muted small ellipsis">{f.sub}</span></span>
          </button>
        ))}
        {list?.length === 0 && !typed && <p className="muted small">Nothing by that name. Try a shorter word.</p>}
      </div>
    </div>
  );
}

export function PollSheet({ start, onSend, onClose }: { start: PollKind; onSend: (poll: unknown) => Promise<void>; onClose: () => void }) {
  const [kind, setKind] = useState<PollKind>(start);
  const [question, setQuestion] = useState("");
  const [words, setWords] = useState(["", ""]);
  const [days, setDays] = useState<string[]>([]);
  const [places, setPlaces] = useState<(Found | { title: string })[]>([]);
  const [multi, setMulti] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const options = kind === "day" ? days.map((date) => ({ date })) : kind === "place" ? places.map((p) => ("id" in p ? { ref: { kind: p.kind, id: p.id } } : { text: p.title })) : words.map((w) => w.trim()).filter(Boolean).map((text) => ({ text }));
  const ready = options.length > 1 && (kind !== "text" || !!question.trim());
  async function send() {
    setBusy(true);
    setErr("");
    try {
      await onSend({ kind, question, multi, options });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  const setWord = (i: number, v: string) => setWords((w) => { const n = w.map((x, j) => (j === i ? v : x)); return n[n.length - 1].trim() && n.length < POLL_OPTIONS ? [...n, ""] : n; });
  return (
    <Sheet title="New poll" onClose={onClose}>
      <div className="row" role="group" aria-label="What to vote on" style={{ gap: 6 }}>
        {([["text", "Anything"], ["day", "Which day"], ["place", "Which place"]] as const).map(([k, l]) => <button key={k} type="button" className={`pill ${kind === k ? "on" : ""}`} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}
      </div>
      <input value={question} maxLength={200} onChange={(e) => setQuestion(e.target.value)} placeholder={kind === "day" ? "Which day works?" : kind === "place" ? "Where should we go?" : "Ask a question"} aria-label="Question" />
      {kind === "text" && words.map((w, i) => <input key={i} value={w} maxLength={100} onChange={(e) => setWord(i, e.target.value)} placeholder={`Choice ${i + 1}`} aria-label={`Choice ${i + 1}`} />)}
      {kind === "day" && <DayPick picked={days} onToggle={(d) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].slice(0, POLL_OPTIONS)))} />}
      {kind === "place" && <>
        {places.length > 0 && <div className="row" style={{ gap: 6 }}>{places.map((p) => <button key={"id" in p ? p.id : p.title} type="button" className="pill on" onClick={() => setPlaces((x) => x.filter((y) => y !== p))} aria-label={`Take off ${p.title}`}><span className="ellipsis" style={{ maxWidth: 200 }}>{p.title}</span> <Icon name="x" size={12} /></button>)}</div>}
        {places.length < POLL_OPTIONS && <Finder onPick={(f) => setPlaces((x) => (x.some((y) => "id" in y && y.id === f.id) ? x : [...x, f]))} typed={(title) => setPlaces((x) => (x.some((y) => y.title.toLowerCase() === title.toLowerCase()) ? x : [...x, { title }]))} />}
      </>}
      <label className="cx-check"><input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} /> People can pick more than one</label>
      {err && <p className="error small" role="alert" style={{ margin: 0 }}>{err}</p>}
      <button type="button" className="btn primary block" disabled={!ready || busy} onClick={send}>{busy ? "Sending..." : ready ? "Send poll" : kind === "text" && !question.trim() ? "Write a question" : "Add at least two choices"}</button>
    </Sheet>
  );
}

/** What a plan starts from: a poll's winner, or a place or event somebody sent. */
export interface PlanSeed { title?: string; date?: string; activityId?: string; pageItemId?: string; note?: string; place?: string }

/** Start a plan without leaving the chat. Everyone in it is invited, and the plan arrives as a card they answer right there. */
export function PlanSheet({ seed, to, nightUrl, onDone, onClose }: { seed: PlanSeed; to: { group?: string; person?: string }; /** The longer way, with several stops. */ nightUrl?: string; onDone: (planId: string, needsCard: boolean) => Promise<void>; onClose: () => void }) {
  const [s, setS] = useState(seed);
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [finding, setFinding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const made = useRef<{ id: string; card: boolean } | null>(null);
  const seeded = !!(seed.activityId || seed.pageItemId || seed.note);
  function pick(f: Found) {
    setS((x) => ({ ...x, title: x.title || f.title, place: f.title, date: x.date ?? f.date, activityId: f.kind === "activity" ? f.id : undefined, note: f.kind === "cityEvent" ? `${f.title}. Details: ${location.origin}/events/${f.id}` : undefined }));
    setFinding(false);
  }
  async function make() {
    setBusy(true);
    setErr("");
    try {
      // Trying again after a dropped connection carries on with the plan already made.
      if (!made.current) {
        const p = await call<GroupPlan & { result?: InviteResult }>("/api/plans", {
          title: s.title?.trim() || s.place, planDate: s.date, timeText: time, activityId: s.activityId, pageItemId: s.pageItemId, note: [note.trim(), s.note].filter(Boolean).join("\n"),
          who: to.group ? { groups: [to.group] } : { people: [to.person] },
        });
        // Someone who isn't a friend yet already got the card as their invite.
        made.current = { id: p.id, card: !!to.person && !p.result?.messaged.length };
        if (p.result?.failed.length && !p.result.groups.length && !p.result.invited.length && !p.result.messaged.length) throw new Error(p.result.failed[0]);
      }
      await onDone(made.current.id, made.current.card);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Sheet title="Make a plan" onClose={onClose}>
      {finding ? <><Finder onPick={pick} typed={(t) => { setS((x) => ({ ...x, title: x.title || t, place: t, activityId: undefined, note: `At ${t}.` })); setFinding(false); }} /><button type="button" className="btn block" onClick={() => setFinding(false)}>Back</button></> : <>
        <input autoFocus={!s.title} value={s.title ?? ""} maxLength={120} onChange={(e) => setS({ ...s, title: e.target.value })} placeholder="What's the plan?" aria-label="What's the plan?" />
        <DayPick picked={s.date ? [s.date] : []} onToggle={(d) => setS({ ...s, date: s.date === d ? undefined : d })} />
        <input value={time} maxLength={60} onChange={(e) => setTime(e.target.value)} placeholder="What time? e.g. 8 pm (optional)" aria-label="What time (optional)" />
        {!seeded && <button type="button" className="btn block" onClick={() => setFinding(true)}><Icon name="pin" size={16} /> <span className="ellipsis">{s.place ?? "Add a place or event"}</span></button>}
        <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Add a note (optional)" aria-label="Note (optional)" />
        <p className="muted small" style={{ marginBottom: 0 }}>{to.group ? "Everyone in this chat gets it" : "They get it"} here and can answer In, Maybe or Can't.</p>
        {err && <p className="error small" role="alert" style={{ margin: 0 }}>{err}</p>}
        <button type="button" className="btn primary block" disabled={busy || !(s.title?.trim() || s.place)} onClick={make}>{busy ? "Sending..." : "Send the plan"}</button>
        {nightUrl && <a className="linkish small center" href={nightUrl}>Plan a night with a few stops instead</a>}
      </>}
    </Sheet>
  );
}

export const StickerArt = ({ id }: { id: StickerId }) => {
  const s = STICKERS.find((x) => x.id === id);
  return s ? <span className={`stk stk-${s.look}`}><span>{s.text}</span></span> : null;
};
export function StickerSheet({ onPick, onClose }: { onPick: (id: StickerId) => void; onClose: () => void }) {
  return (
    <Sheet title="Stickers" onClose={onClose}>
      <div className="stk-grid">{STICKERS.map((s) => <button key={s.id} type="button" onClick={() => onPick(s.id)} aria-label={s.text}><StickerArt id={s.id} /></button>)}</div>
    </Sheet>
  );
}
