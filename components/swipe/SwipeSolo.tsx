"use client";
// Today's ten cards on your own. Right saves to the Life Board, left skips. It ends, and says what to do next.
import { smallPhoto } from "@/lib/photoSize";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { addDays } from "@/lib/dates";
import { MIXES, oneToDo, type Mix, type StackRow, type SwipeCard, type TodayStack } from "@/lib/swipeKinds";
import Icon from "../Icon";
import PlanButton from "../PlanButton";
import { announceSaved, chooseBoards } from "../SaveSheet";
import Stack from "./Stack";
import FriendsSheet, { StackRows, useSendStack } from "./WithFriends";
import { boardTarget, readToday, solo, withDevice, writeToday } from "./solo";
import { useSwipes } from "./useSwipes";

export default function SwipeSolo({ initial, guest, together, stacks, today, group }: { initial: TodayStack; guest: boolean; together: boolean; stacks: StackRow[]; today: string; group?: string }) {
  const [mix, setMix] = useState<Mix>(initial.mix);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState("");
  const [friends, setFriends] = useState(!!group);
  const mixRef = useRef(mix);
  const kept = useRef(initial.kept && !guest);
  // Asked for boards on a card that's still being saved.
  const wantBoards = useRef<string | null>(null);
  const say = useCallback((m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); }, []);

  const s = useSwipes({
    start: initial.left, before: initial.answered,
    ...solo(guest, () => mixRef.current),
    onReply: (a, r) => {
      if (!a.yes) return;
      const t = boardTarget(a.card, r.itemId);
      if (wantBoards.current === a.card.key) { wantBoards.current = null; chooseBoards(t); } else announceSaved(t);
    },
    onError: say,
  });

  // Signed out, or before the account can remember: this device keeps today's answers.
  const { reset } = s;
  useEffect(() => {
    const mine = readToday(today);
    if (!guest && mine.guest) {
      // They swiped first and signed up after: keep what they picked.
      const picks = Object.entries(mine.mixes).flatMap(([m, as]) => as.map((a) => ({ m, a })));
      writeToday(today, { mixes: {} });
      void (async () => {
        for (const { m, a } of picks) await call("/api/swipe", { card: a.card.key, yes: a.yes, mix: m }).catch(() => {});
        if (picks.length) { const f = await call<TodayStack>(`/api/swipe?mix=${mixRef.current}`, undefined, "GET").catch(() => null); if (f) reset(f.left, f.answered); }
      })();
    } else if (!kept.current) { const w = withDevice(initial, today); reset(w.left, w.answered); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ready = useRef(false);
  useEffect(() => {
    if (!ready.current) { ready.current = true; return; }
    if (kept.current) return;
    const mine = readToday(today);
    writeToday(today, { guest, mixes: { ...mine.mixes, [mixRef.current]: s.answers.map(({ card, yes }) => ({ card, yes })) } });
  }, [s.answers, guest, today]);

  async function pick(m: Mix) {
    if (m === mix || loading) return;
    setLoading(true);
    try {
      const f = await call<TodayStack>(`/api/swipe?mix=${m}`, undefined, "GET");
      mixRef.current = m;
      setMix(m);
      const w = kept.current ? f : withDevice(f, today);
      reset(w.left, w.answered);
      window.history.replaceState(null, "", m === "all" ? "/swipe" : `/swipe?mix=${m}`);
    } catch (e) { say((e as Error).message); }
    setLoading(false);
  }

  const all = [...s.answers.map((a) => a.card), ...s.left];
  const total = all.length;
  const send = useSendStack(all.map((c) => c.key), group, say);
  const saved = s.answers.filter((a) => a.yes).map((a) => a.card);
  const boards = (c: SwipeCard) => !guest && <button className="btn sm" onClick={() => { wantBoards.current = c.key; s.answer(c, true); }}><Icon name="bookmark" size={14} /> Save to a board</button>;
  const chips = <div className="pills" role="group" aria-label="What to swipe through">{MIXES.map((m) => <button key={m.id} className={`pill ${m.id === mix ? "on" : ""}`} aria-pressed={m.id === mix} disabled={loading} onClick={() => pick(m.id)}>{m.label}</button>)}</div>;
  const canSend = together && !guest && total >= 3;

  return (
    <>
      {s.left.length > 0 ? (
        <div className="sw-wrap deck">
          <h1 className="sr-only">Swipe through things to do</h1>
          <div className="sw-top">
            {chips}
            {canSend && <button className="icon-btn" onClick={() => setFriends(true)} aria-label="Swipe with friends" title="Swipe with friends"><Icon name="people" size={24} /></button>}
          </div>
          <Stack key={mix} cards={s.left} at={s.answers.length} total={total} onAnswer={s.answer} onUndo={() => s.back()} extra={boards} />
        </div>
      ) : (
        <End mix={mix} saved={saved} total={total} guest={guest} today={today} settled={s.settled} chips={chips} stacks={stacks} onUndo={s.answers.length ? () => s.back() : undefined}
          onSend={canSend ? send.start : undefined} sending={send.busy} />
      )}
      {friends && canSend && <FriendsSheet stacks={stacks} busy={send.busy} onClose={() => setFriends(false)} onStart={() => { setFriends(false); void send.start(); }} />}
      {send.sheet}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

function End({ mix, saved, total, guest, today, settled, chips, stacks, onUndo, onSend, sending }: {
  mix: Mix; saved: SwipeCard[]; total: number; guest: boolean; today: string; settled: boolean; chips: React.ReactNode; stacks: StackRow[]; onUndo?: () => void; onSend?: () => void; sending: boolean;
}) {
  const one = oneToDo(saved, today, addDays(today, 7));
  return (
    <div className="sw-wrap sw-end stack">
      <div className="center">
        <h1>{total ? "That's all for today" : "Nothing new here today"}</h1>
        <p className="muted" style={{ margin: 0 }}>{!total ? "Try another kind below, or come back tomorrow." : saved.length ? `You ${guest ? "picked" : "saved"} ${saved.length} of ${total}. New cards tomorrow.` : "Nothing caught your eye. New cards tomorrow."}</p>
        {onUndo && <button className="linkish small" onClick={onUndo}>Take the last one back</button>}
      </div>
      {guest && saved.length > 0 && <Link href="/signup?next=%2Fswipe" className="btn primary block">Sign up to keep {saved.length === 1 ? "it" : `these ${saved.length}`}</Link>}
      {one && (
        <section className="stack">
          <h2 style={{ margin: "14px 0 0" }}>One to do this week</h2>
          <Link href={one.href} className="sw-big"><img src={one.photo} alt="" referrerPolicy="no-referrer" /></Link>
          <div className="row between" style={{ flexWrap: "nowrap" }}>
            <span style={{ minWidth: 0 }}><b>{one.title}</b><span className="muted small" style={{ display: "block" }}>{one.line}</span></span>
            {one.kind === "event" ? <Link href={one.href} className="btn primary sm" style={{ flex: "none" }}>See details</Link> : null}
          </div>
          {!guest && one.kind !== "event" && settled && <PlanButton activityId={one.key.slice("activity:".length)} label="Pick a day for it" />}
        </section>
      )}
      {onSend && (
        <section className="invite-nudge" style={{ margin: "18px 0" }}>
          <div><b>What would your friends pick?</b><span className="muted small">Send them the same cards. You only see what you agree on.</span></div>
          <button className="btn primary sm" disabled={sending} onClick={onSend}>{sending ? "Getting it ready..." : "Swipe with friends"}</button>
        </section>
      )}
      {stacks.length > 0 && <section className="stack"><h2 style={{ margin: 0 }}>With friends</h2><StackRows stacks={stacks} /></section>}
      {saved.length > 0 && !guest && (
        <section className="stack">
          <div className="row between"><h2 style={{ margin: 0 }}>Saved today</h2><Link href="/board" className="btn sm">Life Board</Link></div>
          <SavedRows cards={saved} mix={mix} />
        </section>
      )}
      <section className="stack"><h2 style={{ margin: "14px 0 0" }}>Another kind?</h2>{chips}</section>
    </div>
  );
}

/** Saves from this stack, each with a way to put it on other boards. */
function SavedRows({ cards, mix }: { cards: SwipeCard[]; mix: Mix }) {
  async function boards(c: SwipeCard) {
    // Events are saved by link, so ask which save it is. Answering yes again changes nothing.
    const r = c.kind === "event" ? await call<{ itemId?: string }>("/api/swipe", { card: c.key, yes: true, mix }).catch(() => ({ itemId: undefined })) : {};
    chooseBoards(boardTarget(c, (r as { itemId?: string }).itemId));
  }
  return (
    <div className="sw-list">
      {cards.map((c) => (
        <div key={c.key} className="sw-row">
          <img src={smallPhoto(c.photo, 300)} alt="" loading="lazy" referrerPolicy="no-referrer" />
          <Link href={c.href}><b className="ellipsis">{c.title}</b><span className="muted small ellipsis" style={{ display: "block" }}>{c.line}</span></Link>
          <button className="btn sm" onClick={() => boards(c)}>Boards</button>
        </div>
      ))}
    </div>
  );
}
