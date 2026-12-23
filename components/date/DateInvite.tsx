"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import type { DateAsk } from "@/lib/dateKinds";
import type { PosterLook } from "@/lib/poster";
import Poster from "../invite/Poster";
import DateDetails, { IdeaRow } from "./DateDetails";
import { shortDay } from "./DayPick";

type Answer = "yes" | "later" | "no";

/** The page somebody opens when they've been asked out: pick an idea, pick a day, say yes. Or not. */
export default function DateInvite({ token, initial, title, look, member }: { token: string; initial: DateAsk; title: string; look: PosterLook; member: boolean }) {
  const [a, setA] = useState(initial);
  const one = (list: { id: number }[]) => (list.length === 1 ? list[0].id : null);
  const open = a.ideas.filter((i) => i.days.length);
  const [ideaId, setIdeaId] = useState<number | null>(initial.picked?.idea.id ?? one(open));
  const [day, setDay] = useState(initial.picked?.day ?? "");
  const [name, setName] = useState(initial.picked?.name ?? initial.toName);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<Answer | null>(null);
  const [err, setErr] = useState("");
  const said = useRef<HTMLHeadingElement>(null);
  const host = a.host.name;
  const idea = open.find((i) => i.id === ideaId);
  const chosenDay = idea ? (idea.days.includes(day) ? day : idea.days.length === 1 ? idea.days[0] : "") : "";

  async function send(status: Answer) {
    setErr("");
    if (status === "yes" && !idea) return setErr("Pick one of the ideas first.");
    if (status === "yes" && !chosenDay) return setErr("Pick a day first.");
    if (status === "yes" && !member && !name.trim()) return setErr(`Add your first name so ${host} knows it's you.`);
    setBusy(status);
    try {
      setA(await call<DateAsk>(`/api/invites/${token}`, { status, ...(status === "yes" ? { idea: idea!.id, day: chosenDay } : {}), ...(status === "yes" && !member ? { name } : {}) }));
      setEditing(false);
      setTimeout(() => said.current?.focus(), 0);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(null);
  }

  const form = (
    <form className="invite-answer" onSubmit={(e) => { e.preventDefault(); void send("yes"); }}>
      <fieldset className="date-choose">
        <legend>{open.length > 1 ? "Pick what you'd like to do" : "The idea"}</legend>
        {open.map((i) => (
          <label key={i.id} className={i.id === ideaId ? "on" : ""}>
            <input type="radio" name="idea" checked={i.id === ideaId} onChange={() => setIdeaId(i.id)} />
            <IdeaRow idea={i} />
          </label>
        ))}
      </fieldset>
      {idea?.href && <a href={idea.href} target="_blank" rel="noopener noreferrer" className="linkish small">More about {idea.title}</a>}
      {idea && (
        <fieldset className="date-choose">
          <legend>{idea.days.length > 1 ? "Pick a day" : "When"}</legend>
          {idea.days.length > 1
            ? <div className="night-chips">{idea.days.map((d) => <button type="button" key={d} className={`pill ${chosenDay === d ? "on" : ""}`} aria-pressed={chosenDay === d} onClick={() => setDay(d)}>{shortDay(d)}</button>)}</div>
            : <p style={{ margin: 0 }}>{shortDay(idea.days[0])}</p>}
          {idea.timeText && <p className="muted small" style={{ margin: "8px 0 0" }}>{idea.kind === "event" ? "Starts at" : "Around"} {idea.timeText}</p>}
        </fieldset>
      )}
      {!member && idea && (
        <div>
          <label htmlFor="date-name">Your first name</label>
          <input id="date-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="given-name" autoCapitalize="words" enterKeyHint="done" />
        </div>
      )}
      {err && <p className="error small" role="alert" style={{ margin: 0 }}>{err}</p>}
      <button type="submit" className="btn primary block" disabled={!!busy}>{busy === "yes" ? "Saving" : "Yes, let's go"}</button>
      <div className="inv-two">
        <button type="button" className="btn" disabled={!!busy} onClick={() => send("later")}>{busy === "later" ? "Saving" : "Another day"}</button>
        <button type="button" className="btn" disabled={!!busy} onClick={() => send("no")}>{busy === "no" ? "Saving" : "No thanks"}</button>
      </div>
      {editing && <button type="button" className="linkish small" onClick={() => { setEditing(false); setErr(""); }}>Keep my answer</button>}
      <p className="muted small" style={{ margin: 0 }}>{member ? "" : "No account needed. "}Only {host} sees your answer. For people 18 and over. <Link href="/privacy" className="linkish">Privacy</Link></p>
    </form>
  );

  const done = (heading: string, text: string, change = true) => (
    <div className="invite-answer">
      <h2 ref={said} tabIndex={-1} className="invite-said">{heading}</h2>
      {a.status === "yes" && a.picked && <DateDetails idea={a.picked.idea} day={a.picked.day} calendar={{ path: `/s/${token}`, id: a.planId }} />}
      <p className="muted" style={{ margin: 0 }}>{text}</p>
      {change && !a.past && <div className="invite-small"><button type="button" className="linkish" onClick={() => setEditing(true)}>Change my answer</button></div>}
    </div>
  );

  let body;
  if (a.status === "off") body = <p className="invite-closed">{host} called this one off.</p>;
  else if (a.viewer === "closed") body = <p className="invite-closed">This invite has already been answered.</p>;
  else if (a.viewer === "host") {
    body = (
      <div className="invite-answer">
        <p style={{ margin: 0 }}>This is what they&apos;ll see, with your ideas to pick from:</p>
        <div className="date-list">{a.ideas.map((i) => <IdeaRow key={i.id} idea={i} />)}</div>
        <Link href={`/plan/${a.planId}`} className="btn primary block">Back to your invite</Link>
      </div>
    );
  } else if (a.past && a.status !== "yes") body = <p className="invite-closed">The days on this invite have gone by.</p>;
  else if (editing || a.viewer === "open" || a.status === "waiting") body = form;
  else if (a.status === "yes") body = done(a.past ? "Hope it was a good one." : "It's a date.", a.past ? "" : `${host} knows. Keep this link in case you need to check the details.`);
  else if (a.status === "later") body = done("Another day, then.", `${host} knows you'd like to, just not on those days. New days will show up on this same link.`);
  else body = done("No problem.", `${host} knows it's a no. You don't need to do anything else.`);

  return (
    <div className="invite">
      <Poster heading sticker={false} look={look} plan={{ title, timeText: "", motif: "sun" }} />
      <div className="invite-body">
        {a.viewer !== "closed" && (
          <div>
            <p className="invite-who">From {host}</p>
            {a.note && <p className="invite-note" style={{ marginTop: 0 }}>{a.note}</p>}
          </div>
        )}
        {body}
        {a.viewer !== "host" && (
          <p className="invite-join">
            Meeting for the first time? Pick a public place and tell a friend. <Link href="/guidelines" className="linkish">Safety tips</Link>, or <Link href="/contact?about=safety" className="linkish">report this invite</Link>.
          </p>
        )}
      </div>
    </div>
  );
}
