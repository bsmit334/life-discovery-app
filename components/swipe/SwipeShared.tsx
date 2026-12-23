"use client";
// A stack with friends: join, swipe on your own, then see only what you agree on and pick a night.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { call } from "@/lib/client";
import { addDays } from "@/lib/dates";
import { shareLink, shareMessage } from "@/lib/share";
import { matchWords, type StackMatch, type StackView, type SwipeCard } from "@/lib/swipeKinds";
import Avatar from "../Avatar";
import Icon from "../Icon";
import SendTo from "../messages/SendTo";
import { announceSaved, chooseBoards } from "../SaveSheet";
import Stack from "./Stack";
import { boardTarget } from "./solo";
import { useSwipes, type Reply } from "./useSwipes";

const REFRESH_MS = 12_000;

export default function SwipeShared({ initial, code, today }: { initial: StackView; code?: string; today: string }) {
  const [v, setV] = useState(initial);
  if (!v.joined) return <Invite v={v} code={code} onJoined={setV} />;
  return <Joined key={v.id} initial={v} today={today} />;
}

function Invite({ v, code, onJoined }: { v: StackView; code?: string; onJoined: (v: StackView) => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function join() {
    setBusy(true);
    setErr("");
    try { onJoined(await call<StackView>(`/api/swipe/stacks/${v.id}`, { action: "join", code, name })); } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <form className="sw-invite stack" onSubmit={(e) => { e.preventDefault(); void join(); }}>
      <div className="sw-fan" aria-hidden>{[...v.covers].reverse().map((c) => <img key={c} src={c} alt="" referrerPolicy="no-referrer" />)}</div>
      <h1>{v.owner.name} wants to swipe with you</h1>
      <p className="muted">{v.total} things to do. Swipe right on what you&apos;d do together, left to skip. You only see what you agree on, and nobody sees what you skipped.{!v.guest && " What you say yes to is saved to your Life Board too."}</p>
      {v.ended ? <p className="notice">This stack has closed. Ask {v.owner.name} to start a new one.</p> : (
        <>
          {v.guest && <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Your first name" aria-label="Your first name" autoComplete="given-name" />}
          <button className="btn primary block" disabled={busy || (v.guest && !name.trim())}>{busy ? "Opening..." : "Start swiping"}</button>
          {v.guest && <p className="muted small">No account needed. Already on Lively? <Link className="linkish" href={`/login?next=${encodeURIComponent(`/swipe/${v.id}?code=${code ?? ""}`)}`}>Log in</Link></p>}
        </>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </form>
  );
}

function Joined({ initial, today }: { initial: StackView; today: string }) {
  const [v, setV] = useState(initial);
  const [toast, setToast] = useState("");
  const [match, setMatch] = useState<StackMatch | null>(null);
  const [plan, setPlan] = useState<StackMatch | null>(null);
  const [send, setSend] = useState(false);
  const say = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); }, []);
  const api = `/api/swipe/stacks/${v.id}`;
  const s = useSwipes<Reply & { match?: StackMatch }>({
    start: initial.left,
    send: (card, yes) => call(api, { action: "answer", card: card.key, yes }),
    undo: (a) => call(api, { action: "undo", card: a.card.key, yes: a.yes, itemId: a.reply?.fresh ? a.reply.itemId : undefined }),
    onReply: (a, r) => { if (r.match) setMatch(r.match); else if (a.yes && r.itemId) announceSaved(boardTarget(a.card, r.itemId)); },
    onError: say,
  });
  const swiping = s.left.length > 0 && !v.ended;
  const { settled } = s;
  // Once finished, look for friends' answers now and then, only while the page is open and in view.
  useEffect(() => {
    if (swiping || !settled) return;
    let live = true;
    const look = () => { if (document.visibilityState === "visible") call<StackView>(api, undefined, "GET").then((n) => live && setV(n)).catch(() => {}); };
    look();
    const t = v.ended ? undefined : setInterval(look, REFRESH_MS);
    return () => { live = false; clearInterval(t); };
  }, [swiping, settled, api, v.ended]);

  const link = `/swipe/${v.id}?code=${v.code}`;
  async function share() {
    const url = new URL(link, location.origin).href;
    const m = shareMessage(await shareLink(url, "Swipe with me on Lively", `Swipe through ${v.total} things to do with me. We'll see what we both pick.`), url);
    if (m) say(m);
  }
  const total = s.answers.length + s.left.length;
  return (
    <>
      {swiping ? (
        <div className="sw-wrap deck">
          <div className="sw-top">
            <b className="ellipsis" style={{ flex: 1 }}>{v.people.length > 1 ? `With ${v.people.filter((p) => !p.me).map((p) => p.name).join(", ")}` : "Swipe with friends"}</b>
            {!v.guest && <button className="btn sm" onClick={() => setSend(true)}>Send</button>}
          </div>
          <Stack cards={s.left} at={s.answers.length} total={total} onAnswer={s.answer} onUndo={() => s.back()} yesLabel="Say yes" />
        </div>
      ) : <Results v={v} waiting={!settled} onPlan={setPlan} onShare={share} onSend={() => setSend(true)} onUndo={s.answers.length && !v.ended ? () => s.back() : undefined} />}
      {match && !plan && (
        <div className="sw-match" role="dialog" aria-modal="true" aria-label="It's a match">
          <div>
            <h2>{matchWords(match)}</h2>
            <img src={match.card.photo} alt="" referrerPolicy="no-referrer" />
            <b style={{ fontSize: 18 }}>{match.card.title}</b>
            <p style={{ opacity: .85 }}>{match.card.line}</p>
            {match.planUrl ? <Link className="btn white block" href={match.planUrl}>See the plan</Link> : !v.guest && <button className="btn white block" onClick={() => { setPlan(match); setMatch(null); }}>Pick a night</button>}
            <button autoFocus className="btn dark block" onClick={() => setMatch(null)}>{swiping ? "Keep swiping" : "Done"}</button>
          </div>
        </div>
      )}
      {plan && <PickNight m={plan} api={api} today={today} others={v.people.filter((p) => !p.me && p.username).map((p) => p.name)} onClose={() => setPlan(null)} />}
      {send && <SendTo share={{ kind: "swipe", id: v.id }} link={link} onDone={say} onClose={() => setSend(false)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

function Results({ v, waiting, onPlan, onShare, onSend, onUndo }: { v: StackView; waiting: boolean; onPlan: (m: StackMatch) => void; onShare: () => void; onSend: () => void; onUndo?: () => void }) {
  const others = v.people.filter((p) => !p.me);
  const n = v.matches.length;
  return (
    <div className="sw-wrap sw-end stack">
      <div className="center">
        <h1>{n ? `${n} ${n === 1 ? "match" : "matches"}` : "No matches yet"}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {n ? (v.guest ? "Here's what you agree on." : "Pick a night for one of them.") : v.ended ? "This stack has closed. Start a new one together." : !others.length ? "Send it to someone. What you both say yes to shows up here." : "What someone else says yes to as well shows up here."}
        </p>
        {onUndo && <button className="linkish small" onClick={onUndo} disabled={waiting}>Take my last one back</button>}
      </div>
      <div className="sw-people" style={{ justifyContent: "center" }}>
        {v.people.map((p) => (
          <span key={p.id}>
            {p.username ? <Avatar p={{ name: p.name, username: p.username, avatarUrl: p.avatarUrl }} size={48} /> : <i className="sw-initial" style={{ fontStyle: "normal" }}>{p.name[0]?.toUpperCase()}</i>}
            <span className="ellipsis" style={{ maxWidth: 68 }}>{p.me ? "You" : p.name}</span><small>{p.done || p.me ? "Finished" : "Swiping"}</small>
          </span>
        ))}
      </div>
      {!v.ended && (
        <div className="row" style={{ justifyContent: "center" }}>
          {!v.guest && <button className={`btn ${others.length ? "sm" : "primary"}`} onClick={onSend}>{others.length ? "Send to more people" : "Send to friends"}</button>}
          <button className={`btn ${others.length ? "sm" : ""}`} onClick={onShare}><Icon name="share" size={16} /> Share the link</button>
        </div>
      )}
      {v.matches.map((m, i) => (
        <section key={m.card.key} className="stack">
          {i === 0 && <Link href={m.card.href} className="sw-big"><img src={m.card.photo} alt="" referrerPolicy="no-referrer" /></Link>}
          <div className="sw-row">
            {i > 0 && <img src={m.card.photo} alt="" loading="lazy" referrerPolicy="no-referrer" />}
            <span><Link href={m.card.href}><b>{m.card.title}</b><span className="muted small">{matchWords(m)}</span></Link>{!v.guest && <Boards card={m.card} />}</span>
            {m.planUrl ? <Link href={m.planUrl} className="btn sm">See the plan</Link> : !v.guest && <button className={`btn sm ${i === 0 ? "primary" : ""}`} onClick={() => onPlan(m)}>Pick a night</button>}
          </div>
        </section>
      ))}
      {v.guest && <Link href="/signup?next=%2Fswipe" className="btn primary block">Join Lively to plan it and find more</Link>}
      {!v.guest && <Link href="/swipe" className="btn block">Swipe on your own</Link>}
    </div>
  );
}

/** Places and ideas can go on any of your boards from here. Events sit on the Life Board under their own save. */
function Boards({ card }: { card: SwipeCard }) {
  return card.kind === "event" ? null : <button className="linkish small" style={{ display: "block" }} onClick={() => chooseBoards(boardTarget(card))}>Choose boards</button>;
}

function PickNight({ m, api, today, others, onClose }: { m: StackMatch; api: string; today: string; others: string[]; onClose: () => void }) {
  const router = useRouter();
  const c = m.card;
  const fixed = !!c.startsOn && (!c.endsOn || c.endsOn === c.startsOn);
  const from = c.startsOn && c.startsOn > today ? c.startsOn : today;
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter((d) => !c.endsOn || d <= c.endsOn);
  const [date, setDate] = useState(fixed ? c.startsOn! : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const label = (d: string) => (d === today ? "Today" : d === addDays(today, 1) ? "Tomorrow" : new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" }));
  async function go(day?: string) {
    setBusy(true);
    setErr("");
    try { router.push((await call<{ url: string }>(api, { action: "plan", card: c.key, date: day })).url); } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>{c.title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>
        {fixed ? <p className="muted">It&apos;s on {label(c.startsOn!)}.</p> : (
          <>
            <div className="row">{days.map((d) => <button key={d} className={`pill ${date === d ? "on" : ""}`} aria-pressed={date === d} onClick={() => setDate(d)}>{label(d)}</button>)}</div>
            <label className="small">Another day<input type="date" value={date} min={from} max={c.endsOn} onChange={(e) => setDate(e.target.value)} /></label>
          </>
        )}
        <p className="muted small">{others.length ? `This makes a plan and invites ${others.length > 3 ? `all ${others.length} of them` : others.join(", ").replace(/, ([^,]*)$/, " and $1")}.` : "This makes a plan you can share."}</p>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn primary block" disabled={busy || !date} onClick={() => go(date)}>{busy ? "Making the plan..." : "Make it a plan"}</button>
        {!fixed && <button className="btn block" disabled={busy} onClick={() => go()}>Decide the day later</button>}
      </div>
    </div>
  );
}
