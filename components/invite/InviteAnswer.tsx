"use client";
import type { CalendarEntry } from "@/lib/calendarKinds";
import AddToCalendar from "../calendar/AddToCalendar";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";

type Status = "in" | "maybe" | "out";
const CHOICES: { status: Status; label: string }[] = [{ status: "in", label: "I'm in" }, { status: "maybe", label: "Maybe" }, { status: "out", label: "Can't" }];
const SAID: Record<Status, string> = { in: "You're in", maybe: "You're a maybe", out: "You can't make it" };

/** The answer box on an invite. Guests give a first name; members answer as themselves. */
export default function InviteAnswer({ token, host, member, initial, claim, calendar, directions, planHref }: {
  token: string; host: string; member: boolean; initial: { name: string; status: Status } | null; claim?: Status; calendar?: CalendarEntry; directions?: string; planHref?: string;
}) {
  const router = useRouter();
  const [answer, setAnswer] = useState(initial);
  const [editing, setEditing] = useState(!initial);
  const [name, setName] = useState(initial?.name ?? "");
  const [busy, setBusy] = useState<Status | "remove" | null>(null);
  const [err, setErr] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const said = useRef<HTMLHeadingElement>(null);

  async function send(status: Status) {
    setErr("");
    if (!member && !name.trim()) {
      setErr("Add your first name so they know who's coming.");
      field.current?.focus();
      return;
    }
    setBusy(status);
    try {
      const r = await call<{ name?: string; status: Status }>(`/api/invites/${token}`, { status, name });
      setAnswer({ name: r.name ?? name, status: r.status });
      setEditing(false);
      router.refresh(); // the count on the page
      setTimeout(() => said.current?.focus(), 0);
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(null);
  }
  // Someone who answered as a guest and then joined: carry their answer over to their account.
  const claimed = useRef(false);
  useEffect(() => {
    if (!claim || claimed.current) return;
    claimed.current = true;
    void send(claim);
  });
  async function remove() {
    setErr("");
    setBusy("remove");
    try {
      await call(`/api/invites/${token}`, undefined, "DELETE");
      setAnswer(null);
      setName("");
      setEditing(true);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(null);
  }

  if (answer && !editing) {
    return (
      <div className="invite-answer">
        <h2 ref={said} tabIndex={-1} className="invite-said">{SAID[answer.status]}{!member && answer.name ? `, ${answer.name}` : ""}.</h2>
        <p className="muted" style={{ margin: 0 }}>{answer.status === "out" ? `${host} will see that you can't come.` : `${host} can see your answer. Keep this link: any change to the plan shows up here.`}</p>
        {answer.status !== "out" && (calendar || directions) && (
          <div className="invite-actions">
            {calendar && <AddToCalendar entry={calendar} />}
            {directions && <a className="btn" href={directions} target="_blank" rel="noopener noreferrer">Directions</a>}
          </div>
        )}
        {planHref && <Link href={planHref} className="btn primary block">See who&apos;s coming</Link>}
        <div className="invite-small">
          <button type="button" className="linkish" onClick={() => setEditing(true)}>Change my answer</button>
          {!member && <button type="button" className="linkish" onClick={remove} disabled={!!busy}>Remove my answer</button>}
        </div>
        {err && <p className="error small" role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>
    );
  }
  return (
    <form className="invite-answer" onSubmit={(e) => { e.preventDefault(); void send("in"); }}>
      <h2 style={{ margin: 0 }}>Are you in?</h2>
      {!member && (
        <div>
          <label htmlFor="guest-name">Your first name</label>
          <input id="guest-name" ref={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="given-name" autoCapitalize="words" enterKeyHint="done" aria-describedby={err ? "guest-err" : undefined} aria-invalid={!!err || undefined} />
        </div>
      )}
      {err && <p id="guest-err" className="error small" role="alert" style={{ margin: 0 }}>{err}</p>}
      <div className="invite-choices">
        {CHOICES.map((c) => (
          <button key={c.status} type={c.status === "in" ? "submit" : "button"} className={`btn ${c.status === "in" ? "primary" : ""}`} disabled={!!busy} onClick={c.status === "in" ? undefined : () => send(c.status)}>
            {busy === c.status ? "Saving" : c.label}
          </button>
        ))}
      </div>
      {!member && <p className="muted small" style={{ margin: 0 }}>No account needed. Only people in this plan see your name. <Link href="/privacy" className="linkish">Privacy</Link></p>}
    </form>
  );
}
