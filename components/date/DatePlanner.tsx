"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { MAX_IDEAS, NOTE_MAX, type DateSpot } from "@/lib/dateKinds";
import Icon from "../Icon";
import Img from "../Img";
import DayPick, { shortDay } from "./DayPick";

type Pick = DateSpot | { kind: "own"; id: string; title: string; sub: string; media?: undefined; day?: undefined };
type Found = { saved: DateSpot[]; ideas: DateSpot[]; results: DateSpot[] };
const keyOf = (x: { kind: string; id: string }) => `${x.kind}:${x.id}`;
const subOf = (x: Pick) => [x.day && shortDay(x.day), x.sub].filter(Boolean).join(" · ");

/** Asking someone out: a few ideas, a few days, a note, then one link to send. */
export default function DatePlanner({ today, nights, start }: { today: string; nights: { date: string; label: string }[]; start: DateSpot[] }) {
  const router = useRouter();
  const [picks, setPicks] = useState<Pick[]>(start);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [days, setDays] = useState<string[]>([]);
  const [time, setTime] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [findErr, setFindErr] = useState("");
  const text = q.trim();

  useEffect(() => {
    let old = false;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/plans/date?q=${encodeURIComponent(text)}`);
        const j = await r.json();
        if (old) return;
        if (r.ok) { setFound(j); setFindErr(""); } else setFindErr(j.error || "Couldn't load ideas.");
      } catch {
        if (!old) setFindErr("Couldn't load ideas. Check your connection.");
      }
    }, text ? 300 : 0);
    return () => { old = true; clearTimeout(t); };
  }, [text]);

  const full = picks.length >= MAX_IDEAS;
  const add = (x: Pick) => { if (!full && !picks.some((p) => keyOf(p) === keyOf(x))) setPicks([...picks, x]); setQ(""); };
  // An event that happens once brings its own day.
  const needsDay = picks.some((p) => !p.day);
  const missing = !picks.length ? "Pick an idea first" : needsDay && !days.length ? "Pick a day first" : "";

  async function go() {
    setBusy(true);
    setErr("");
    try {
      const r = await call<{ id: string }>("/api/plans/date", { to, note, days, timeText: time, ideas: picks.map((p) => (p.kind === "own" ? { kind: "own", title: p.title } : { kind: p.kind, id: p.id })) });
      router.push(`/plan/${r.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  const list = (title: string, items: DateSpot[]) => {
    const left = items.filter((i) => !picks.some((p) => keyOf(p) === keyOf(i)));
    return left.length > 0 && (
      <div>
        <h3 className="muted small" style={{ margin: "12px 0 4px" }}>{title}</h3>
        {left.map((i) => (
          <button type="button" key={keyOf(i)} className="night-find" onClick={() => add(i)}>
            <span className="night-photo">{i.media && <Img media={i.media} />}</span>
            <span><b className="ellipsis">{i.title}</b><span className="muted small ellipsis">{subOf(i)}</span></span>
            <Icon name="plus" size={18} />
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="night-new">
      <div>
        <h1>Ask someone out</h1>
        <p className="muted" style={{ margin: 0 }}>Pick a few things you&apos;d like to do and send one link. They choose one, choose a day and say yes, without an account.</p>
      </div>

      <fieldset>
        <legend>What could you do?</legend>
        {picks.length > 0 && (
          <ul className="date-picks">
            {picks.map((p) => (
              <li key={keyOf(p)} className="night-around">
                <span className="night-photo">{p.media ? <Img media={p.media} /> : <span className="night-blank"><Icon name="heartline" size={22} /></span>}</span>
                <span><b className="ellipsis">{p.title}</b>{subOf(p) && <span className="muted small ellipsis">{subOf(p)}</span>}</span>
                <button type="button" className="icon-btn" aria-label={`Take off ${p.title}`} onClick={() => setPicks(picks.filter((x) => x !== p))}><Icon name="x" size={16} /></button>
              </li>
            ))}
          </ul>
        )}
        {full ? <p className="muted small" style={{ margin: "10px 0 0" }}>That&apos;s {MAX_IDEAS}, plenty to choose from.</p> : (
          <>
            <input type="search" value={q} maxLength={60} placeholder="Search, or type your own idea" aria-label="Search for an idea" onChange={(e) => setQ(e.target.value)} />
            {findErr && <p className="error" role="alert">{findErr}</p>}
            {text && (
              <button type="button" className="night-own" style={{ marginTop: 10 }} onClick={() => add({ kind: "own", id: text.toLowerCase(), title: text, sub: "" })}>
                <Icon name="plus" size={20} />
                <span><b className="ellipsis">Use &quot;{text}&quot;</b><span className="muted small">Your own idea. Leave out home addresses.</span></span>
              </button>
            )}
            <div className="date-found">
              {!found && !findErr && <p className="muted small">Finding ideas...</p>}
              {found && (text ? list("Places and events", found.results) : <>{list("On your Life Board", found.saved)}{list("Some ideas", found.ideas)}</>)}
            </div>
          </>
        )}
      </fieldset>

      <fieldset>
        <legend>When could you go?</legend>
        <DayPick today={today} nights={nights} days={days} setDays={setDays} time={time} setTime={setTime} />
        {picks.some((p) => p.day) && <p className="muted small" style={{ margin: "10px 0 0" }}>Events keep their own day and time.</p>}
      </fieldset>

      <div>
        <label htmlFor="date-to">Their first name (optional)</label>
        <input id="date-to" value={to} maxLength={24} autoComplete="off" onChange={(e) => setTo(e.target.value)} />
      </div>
      <div>
        <label htmlFor="date-note">Add a note (optional)</label>
        <textarea id="date-note" value={note} maxLength={NOTE_MAX} rows={3} placeholder="I've wanted to try this place since you mentioned it." onChange={(e) => setNote(e.target.value)} />
      </div>

      {err && <p className="error" role="alert">{err}</p>}
      <div>
        <button type="button" className="btn primary block night-go" disabled={busy || !!missing} onClick={go}>{busy ? "Making it..." : missing || "Make the invite"}</button>
        <p className="muted small" style={{ margin: "12px 0 0" }}>Nothing is sent until you send the link. For people 18 and over. First time meeting? Pick a public place and tell a friend. <Link href="/guidelines" className="linkish">Safety tips</Link></p>
      </div>
    </div>
  );
}
