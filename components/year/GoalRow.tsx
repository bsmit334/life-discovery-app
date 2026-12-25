"use client";
import Link from "next/link";
import { useState } from "react";
import { CHEERS, MAX_TITLE, cheersFor, firstName, type Cheer, type YearGoal, type YearPerson } from "@/lib/yearBoardKinds";
import Icon from "../Icon";

export interface GoalActs {
  change: (g: YearGoal, patch: { title?: string; target?: number | null; done?: boolean; count?: number }) => Promise<boolean>;
  remove: (g: YearGoal) => void;
  cheer: (g: YearGoal, word: Cheer | null) => void;
  /** Put a friend's goal on your own list too. */
  copy: (g: YearGoal) => void;
  plan: (g: YearGoal) => void;
}

/** One goal. Yours to tick off and change, a friend's to cheer. Tapping the words opens the rest. */
export default function GoalRow({ g, me, people, have, busy, acts }: { g: YearGoal; me: string; people: Map<string, YearPerson>; /** On my own list already. */ have: boolean; busy: boolean; acts: GoalActs }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(g.title);
  const [target, setTarget] = useState(g.target ? String(g.target) : "");
  const mine = g.together || g.userId === me;
  const done = !!g.doneOn;
  const my = g.cheers.find((c) => c.userId === me)?.word;
  const offers = cheersFor(g);
  const show = () => { setTitle(g.title); setTarget(g.target ? String(g.target) : ""); setOpen(!open); };
  const who = (id: string) => (id === me ? "You" : firstName(people.get(id)?.name ?? "Someone"));
  // Said the same thing? One line for all of them.
  const said = [...new Set(g.cheers.map((c) => c.word))].map((w) => ({ w, names: g.cheers.filter((c) => c.word === w).map((c) => who(c.userId)) }));
  return (
    <li id={g.id} className={`yb-goal ${done ? "done" : ""}`}>
      <div className="yb-line">
        {mine
          ? <button type="button" className="yb-tick" aria-pressed={done} aria-label={`${g.title}: ${done ? "done. Undo" : "mark as done"}`} disabled={busy} onClick={() => acts.change(g, { done: !done })}>{done && <Icon name="check" size={16} />}</button>
          : <span className="yb-tick" aria-label={done ? "Done" : "Not done yet"} role="img">{done && <Icon name="check" size={16} />}</span>}
        <button type="button" className="yb-title" aria-expanded={open} onClick={show}>
          <b>{g.title}</b>
          {g.target && <span className="yb-of">{g.count} of {g.target}</span>}
        </button>
        {mine && g.target && !done && <button type="button" className="yb-act" disabled={busy} aria-label={`Add one to ${g.title}`} onClick={() => acts.change(g, { count: g.count + 1 })}>+1</button>}
        {g.together && !(g.target && !done) && <button type="button" className="yb-act" aria-pressed={my === "in"} disabled={busy} onClick={() => acts.cheer(g, my ? null : "in")}>{my ? "You're in" : "I'm in"}</button>}
        {!mine && <button type="button" className="yb-act" aria-pressed={!!my} disabled={busy} aria-label={my ? `Take back your cheer for ${g.title}` : `Cheer for ${g.title}`} onClick={() => { acts.cheer(g, my ? null : offers[0]); setOpen(!my); }}>{my ? "Cheered" : "Cheer"}</button>}
      </div>
      {g.target && g.target > 1 && !done && g.count > 0 && <div className="yb-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (g.count / g.target) * 100)}%` }} /></div>}
      {said.length > 0 && <p className="yb-said">{said.map(({ w, names }) => <span key={w}>{w === "in" ? `In: ${names.join(", ")}` : `${names.join(", ")}: ${CHEERS[w]}`}</span>)}</p>}
      {open && (
        <div className="yb-open">
          {!mine && my && offers.map((w) => <button key={w} type="button" className="yb-chip" aria-pressed={my === w} disabled={busy} onClick={() => acts.cheer(g, w)}>{CHEERS[w]}</button>)}
          {g.activity && <Link className="yb-chip" href={`/activity/${g.activity.id}`}>See it on Lively</Link>}
          {mine && !done && <button type="button" className="yb-chip" onClick={() => acts.plan(g)}><Icon name="calendar" size={14} /> Make a plan</button>}
          {!mine && (have ? <span className="yb-quiet">On your list too</span> : <button type="button" className="yb-chip" disabled={busy} onClick={() => acts.copy(g)}><Icon name="plus" size={12} /> Add to my list</button>)}
          {mine && (
            <form onSubmit={async (e) => { e.preventDefault(); if (await acts.change(g, { title, target: target ? Number(target) : null })) setOpen(false); }}>
              <input value={title} maxLength={MAX_TITLE} aria-label="Goal" onChange={(e) => setTitle(e.target.value)} />
              <label>Count up to <input value={target} inputMode="numeric" maxLength={6} placeholder="No count" aria-label="Count up to (optional)" onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} /></label>
              {g.target && g.count > 0 && <button type="button" className="yb-chip" disabled={busy} onClick={() => acts.change(g, { count: g.count - 1 })}>Take one off the count</button>}
              <div className="row"><button className="btn sm primary" disabled={busy || !title.trim()}>Save</button><button type="button" className="btn sm" disabled={busy} onClick={() => acts.remove(g)}>Remove</button></div>
            </form>
          )}
        </div>
      )}
    </li>
  );
}
