"use client";
import Link from "next/link";
import { useState } from "react";
import { CHEERS, cheersFor, firstName, goalLine, paceLine, progress, type Cheer, type YearGoal, type YearPerson } from "@/lib/yearBoardKinds";
import Icon from "../Icon";

export interface GoalActs {
  done: (g: YearGoal) => void;
  /** Add one, for goals that go up by one. */
  one: (g: YearGoal) => void;
  /** Open one of your own: add progress, see how it's going, change it. */
  open: (g: YearGoal) => void;
  cheer: (g: YearGoal, word: Cheer | null) => void;
  /** Put a friend's goal on your own list too. */
  copy: (g: YearGoal) => void;
}

/** Goals that go up by one get a +1. Dollars, distances and big numbers get a place to type how much. */
export const byOne = (g: YearGoal) => g.kind === "week" || (g.kind === "total" && g.target! <= 100 && !/^(?:\$|km|kms|mi|miles|lbs?|kg|hours?|hrs?|minutes?|mins?|pages)$/i.test(g.unit));
/** The button that adds progress to a goal. */
export function Add({ g, busy, one, open }: { g: YearGoal; busy: boolean; one: (g: YearGoal) => void; open: (g: YearGoal) => void }) {
  if (g.kind === "once" || g.doneOn) return null;
  if (byOne(g)) return <button type="button" className="yb-act" disabled={busy} aria-label={`Add one to ${g.title}`} onClick={() => one(g)}>+1</button>;
  return <button type="button" className="yb-act" aria-label={`Add progress to ${g.title}`} onClick={() => open(g)}>{g.kind === "reach" ? "Update" : "Add"}</button>;
}
export const Bar = ({ g }: { g: YearGoal }) => (g.kind !== "once" && !g.doneOn && progress(g) > 0 ? <div className="yb-bar" aria-hidden="true"><i style={{ width: `${progress(g) * 100}%` }} /></div> : null);

/** One goal. Yours to add to and tick off, a friend's to cheer. */
export default function GoalRow({ g, me, people, have, busy, acts }: { g: YearGoal; me: string; people: Map<string, YearPerson>; /** On my own list already. */ have: boolean; busy: boolean; acts: GoalActs }) {
  const [open, setOpen] = useState(false);
  const mine = g.together || g.userId === me;
  const weekly = g.kind === "week", done = weekly ? g.week >= g.target! : !!g.doneOn;
  const my = g.cheers.find((c) => c.userId === me)?.word;
  const offers = cheersFor(g);
  const who = (id: string) => (id === me ? "You" : firstName(people.get(id)?.name ?? "Someone"));
  // Said the same thing? One line for all of them.
  const said = [...new Set(g.cheers.map((c) => c.word))].map((w) => ({ w, names: g.cheers.filter((c) => c.word === w).map((c) => who(c.userId)) }));
  const line = goalLine(g), pace = mine ? paceLine(g) : "";
  return (
    <li id={g.id} className={`yb-goal ${done ? "done" : ""} ${weekly ? "weekly" : ""}`}>
      <div className="yb-line">
        {mine && !weekly
          ? <button type="button" className="yb-tick" aria-pressed={done} aria-label={`${g.title}: ${done ? "done. Undo" : "mark as done"}`} disabled={busy} onClick={() => acts.done(g)}>{done && <Icon name="check" size={16} />}</button>
          : <span className="yb-tick" aria-label={weekly ? (done ? "Done for this week" : "Still to do this week") : done ? "Done" : "Not done yet"} role="img">{done && <Icon name="check" size={16} />}</span>}
        <button type="button" className="yb-title" aria-expanded={mine ? undefined : open} aria-haspopup={mine ? "dialog" : undefined} onClick={() => (mine ? acts.open(g) : setOpen(!open))}>
          <b>{g.title}</b>
          {(line || g.onlyMe) && <span className="yb-of">{g.onlyMe && <><Icon name="lock" size={12} /><span className="sr-only">Only you can see this. </span></>}{line}</span>}
          {pace && <span className="yb-of">{pace}</span>}
        </button>
        {mine && <Add g={g} busy={busy} one={acts.one} open={acts.open} />}
        {g.together && (g.kind === "once" || !!g.doneOn) && <button type="button" className="yb-act" aria-pressed={my === "in"} disabled={busy} onClick={() => acts.cheer(g, my ? null : "in")}>{my ? "You're in" : "I'm in"}</button>}
        {!mine && <button type="button" className="yb-act" aria-pressed={!!my} disabled={busy} aria-label={my ? `Take back your cheer for ${g.title}` : `Cheer for ${g.title}`} onClick={() => { acts.cheer(g, my ? null : offers[0]); setOpen(!my); }}>{my ? "Cheered" : "Cheer"}</button>}
      </div>
      <Bar g={g} />
      {said.length > 0 && <p className="yb-said">{said.map(({ w, names }) => <span key={w}>{w === "in" ? `In: ${names.join(", ")}` : `${names.join(", ")}: ${CHEERS[w]}`}</span>)}</p>}
      {g.together && g.kind !== "once" && !g.doneOn && !my && <button type="button" className="yb-chip yb-in" disabled={busy} onClick={() => acts.cheer(g, "in")}>I&apos;m in</button>}
      {open && !mine && (
        <div className="yb-open">
          {my && offers.map((w) => <button key={w} type="button" className="yb-chip" aria-pressed={my === w} disabled={busy} onClick={() => acts.cheer(g, w)}>{CHEERS[w]}</button>)}
          {g.activity && <Link className="yb-chip" href={`/activity/${g.activity.id}`}>See it on Lively</Link>}
          {have ? <span className="yb-quiet">On your list too</span> : <button type="button" className="yb-chip" disabled={busy} onClick={() => acts.copy(g)}><Icon name="plus" size={12} /> Add to my list</button>}
        </div>
      )}
    </li>
  );
}
