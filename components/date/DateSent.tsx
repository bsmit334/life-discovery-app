"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { copyText, shareLink, shareMessage } from "@/lib/share";
import type { DateAsk } from "@/lib/dateKinds";
import Icon from "../Icon";
import SendTo from "../messages/SendTo";
import DayPick, { shortDay } from "./DayPick";
import DateDetails, { IdeaRow } from "./DateDetails";

/** What the person who asked sees: the link to send, then the answer. */
export default function DateSent({ initial, token, today, nights }: { initial: DateAsk; token?: string; today: string; nights: { date: string; label: string }[] }) {
  const router = useRouter();
  const [a, setA] = useState(initial);
  const [days, setDays] = useState(a.days.filter((d) => d >= today));
  const [time, setTime] = useState(a.timeText);
  const [changing, setChanging] = useState(false);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const them = a.picked?.name || a.toName || "They";
  const ask = a.toName ? `Want to go out, ${a.toName}?` : "Want to go out?";
  const open = a.status === "waiting" || a.status === "later";
  const url = () => `${window.location.origin}/s/${token}`;
  const say = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2500); };

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setErr("");
    try {
      setA(await call<DateAsk>(`/api/plans/${a.planId}/date`, body));
      setChanging(false);
      setBusy(false);
      return true;
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
      return false;
    }
  }
  async function outside(how: "copy" | "apps") {
    const r = how === "copy" ? ((await copyText(url())) ? "copied" : "failed") : await shareLink(url(), ask, ask);
    const m = shareMessage(r, url());
    if (r === "failed") setErr(m);
    else if (m) say(m);
  }
  async function remove() {
    if (!window.confirm("Delete this invite? The link will stop working.")) return;
    try {
      await call(`/api/plans/${a.planId}`, undefined, "DELETE");
      router.push("/friends");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const heading = a.status === "yes" ? `${them} said yes` : a.status === "later" ? `${them} would like another day` : a.status === "no" ? "Not this time" : a.status === "off" ? "You called this off" : a.past ? "Those days have gone by" : "Your invite is ready";
  const line = a.status === "yes" ? "It's a date. Here's what they picked." : a.status === "later" ? "None of those days work. Offer some others and the same link lets them pick again."
    : a.status === "no" ? `${them === "They" ? "They" : them} said no thanks. It takes nerve to ask, and now you know.` : a.status === "off" ? "The link now says it's been called off." : a.past ? "Offer some new days if you still want to go." : "Send it to one person. The first yes closes the link.";

  return (
    <div className="stack" style={{ marginTop: 12 }}>
      <div className="panel stack">
        <div>
          <h1 style={{ margin: "0 0 6px" }}>{heading}</h1>
          <p className="muted" style={{ margin: 0 }}>{line}</p>
        </div>
        {a.picked && <DateDetails idea={a.picked.idea} day={a.picked.day} calendar={{ path: `/plan/${a.planId}`, id: a.planId }} />}
        {a.picked?.username && <Link href={`/messages/${a.picked.username}`} className="btn block"><Icon name="chat" size={18} /> Message {a.picked.name}</Link>}
        {a.status === "waiting" && !a.past && token && (
          <>
            <button type="button" className="btn primary block" onClick={() => outside("apps")}>Send the link</button>
            <div className="inv-two">
              <button type="button" className="btn" onClick={() => outside("copy")}>Copy link</button>
              <button type="button" className="btn" onClick={() => setSending(true)}>Send on Lively</button>
            </div>
            <a href={`/s/${token}`} className="linkish small">See what they&apos;ll see</a>
          </>
        )}
        {(a.status === "later" || (a.past && open)) && !changing && <button type="button" className="btn primary block" onClick={() => setChanging(true)}>Offer other days</button>}
        {changing && (
          <div className="stack night-new" style={{ marginTop: 0 }}>
            <DayPick today={today} nights={nights} days={days} setDays={setDays} time={time} setTime={setTime} />
            <div className="row">
              <button type="button" className="btn primary" disabled={busy} onClick={() => act({ action: "days", days, timeText: time })}>Save the days</button>
              <button type="button" className="btn" onClick={() => setChanging(false)}>Cancel</button>
            </div>
          </div>
        )}
        {err && <p className="error" role="alert" style={{ margin: 0, overflowWrap: "anywhere" }}>{err}</p>}
      </div>

      {open && (
        <div className="panel stack">
          <h2 style={{ margin: 0 }}>What you offered</h2>
          {a.note && <p style={{ margin: 0, overflowWrap: "anywhere" }}>{a.note}</p>}
          <div className="date-list">{a.ideas.map((i) => <IdeaRow key={i.id} idea={i} />)}</div>
          {a.days.length > 0 && <p style={{ margin: 0 }}>{[a.days.map(shortDay).join(", "), a.timeText && `around ${a.timeText}`].filter(Boolean).join(", ")}</p>}
          {a.status === "waiting" && !a.past && !changing && <button type="button" className="btn" onClick={() => setChanging(true)}>Change the days</button>}
        </div>
      )}
      <div className="row between">
        <Link href="/guidelines" className="linkish small">Safety tips for meeting up</Link>
        {a.status === "yes" && !a.past
          ? <button type="button" className="linkish small" disabled={busy} onClick={() => { if (window.confirm(`Call off your date? ${a.picked?.username ? `We'll tell ${them}.` : `Let ${them === "They" ? "them" : them} know yourself too, because we can't message people without an account.`}`)) void act({ action: "off" }); }}>Call it off</button>
          : <button type="button" className="linkish small" onClick={remove}>Delete invite</button>}
      </div>
      {sending && <SendTo solo share={{ kind: "plan", id: a.planId }} onClose={() => setSending(false)} onDone={say} />}
      {msg && <div className="toast" role="status">{msg}</div>}
    </div>
  );
}
