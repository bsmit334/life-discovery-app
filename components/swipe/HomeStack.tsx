"use client";
import { useGo } from "@/components/going";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { TodayStack } from "@/lib/swipeKinds";
import { announceSaved } from "../SaveSheet";
import Stack from "./Stack";
import { boardTarget, solo, withDevice, writeToday } from "./solo";
import { useSwipes } from "./useSwipes";

const mix = () => "all" as const;

export default function HomeStack({ initial, today }: { initial: TodayStack; today: string }) {
  const visit = useGo();
  const [err, setErr] = useState("");
  const s = useSwipes({
    start: initial.left, before: initial.answered, ...solo(false, mix), onError: setErr,
    onReply: (a, r) => { if (a.yes) announceSaved(boardTarget(a.card, r.itemId)); },
  });
  const { reset, answers } = s;
  useEffect(() => { if (!initial.kept) { const w = withDevice(initial, today); reset(w.left, w.answered); } }, [initial, today, reset]);
  useEffect(() => { if (!initial.kept && answers.length) writeToday(today, { mixes: { all: answers.map(({ card, yes }) => ({ card, yes })) } }); }, [answers, initial.kept, today]);
  return (
    <section className="sw-home-box" aria-labelledby="swipe-home">
      <h2 className="section-title" id="swipe-home">Swipe to find something to do</h2>
      {s.left.length > 0 && <p className="muted small">Right to save it, left to skip. Ten new ones every day.</p>}
      {s.left.length ? (
        <Stack cards={s.left} at={answers.length} total={answers.length + s.left.length} onAnswer={(c, yes) => { setErr(""); s.answer(c, yes); }} onUndo={() => s.back()} onOpen={(c) => visit(c.href)} onFull={(c) => visit(`/swipe?card=${encodeURIComponent(c.key)}`)} />
      ) : (
        <div className="invite-nudge" style={{ margin: 0 }}><div><b>That&apos;s all for today</b><span className="muted small">See what you saved, or send the same cards to a friend.</span></div><Link href="/swipe" className="btn primary sm">See your picks</Link></div>
      )}
      {err && <p className="error small" role="alert">{err}</p>}
    </section>
  );
}
