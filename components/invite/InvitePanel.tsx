"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { shareLink, shareMessage } from "@/lib/share";
import { LOOKS, LOOK_ORDER, type PosterLook } from "@/lib/poster";
import type { PlanGuest } from "@/lib/planGuests";
import Poster, { type PosterPlan } from "./Poster";

const SAYS = { in: "In", maybe: "Maybe", out: "Can't make it" } as const;

/** On a plan: pick the invite's poster, send it, and see who answered without an account. */
export default function InvitePanel({ planId, plan, token: initialToken, look: initialLook, guests: initialGuests, isOwner }: {
  planId: string; plan: PosterPlan; token?: string; look?: PosterLook; guests: PlanGuest[]; isOwner: boolean;
}) {
  const router = useRouter();
  const looks = LOOK_ORDER.filter((l) => l !== "photo" || plan.photo);
  const [token, setToken] = useState(initialToken);
  const [look, setLook] = useState<PosterLook>(initialLook && looks.includes(initialLook) ? initialLook : looks[0]);
  const [guests, setGuests] = useState(initialGuests);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => setGuests(initialGuests), [initialGuests]);

  async function pick(l: PosterLook) {
    const was = look;
    setLook(l);
    setErr("");
    if (token) await call("/api/share", { token, look: l }, "PATCH").catch((e) => { setLook(was); setErr((e as Error).message); });
  }
  async function send() {
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      let t = token;
      if (!t) {
        t = (await call<{ token: string }>("/api/share", { kind: "plan", id: planId })).token;
        await call("/api/share", { token: t, look }, "PATCH");
        setToken(t);
      }
      const url = `${window.location.origin}/s/${t}`;
      const r = await shareLink(url, plan.title, `${plan.title}: are you in?`);
      if (r === "copied") { setCopied(true); setTimeout(() => setCopied(false), 2200); }
      if (r === "failed") setMsg(shareMessage(r, url));
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  async function turnOff() {
    setErr("");
    try {
      await call("/api/share", { token, active: false }, "PATCH");
      setToken(undefined);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  async function remove(g: PlanGuest) {
    if (!window.confirm(`Take ${g.name} off this plan? They won't be able to answer again from that phone.`)) return;
    setErr("");
    try {
      setGuests(await call<PlanGuest[]>(`/api/plans/${planId}/guests`, { guestId: g.id }, "DELETE"));
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="panel stack">
      <h2>Invite friends who aren&apos;t on Lively</h2>
      <p className="muted" style={{ margin: 0 }}>Send this poster to a group chat. Friends answer with just a first name, no account.</p>
      <fieldset className="poster-pick">
        <legend>Pick a poster</legend>
        {looks.map((l) => (
          <label key={l}>
            <input type="radio" name="poster-look" checked={look === l} onChange={() => pick(l)} />
            <Poster plan={plan} look={l} thumb />
            {l === "photo" ? "Photo" : LOOKS[l].label}
          </label>
        ))}
      </fieldset>
      <div className="row">
        <button type="button" className="btn primary" onClick={send} disabled={busy}>{copied ? "Link copied" : "Send the invite"}</button>
        {token && <a className="btn" href={`/s/${token}`}>See what friends see</a>}
        {token && <button type="button" className="btn" onClick={turnOff}>Turn off link</button>}
      </div>
      <p className="muted small" style={{ margin: 0 }}>Anyone with the link can see the day, time, place and your note, and how many are in. Names stay inside the plan.</p>
      {msg && <p className="small" role="status" style={{ margin: 0, overflowWrap: "anywhere" }}>{msg}</p>}
      {err && <p className="error" role="alert" style={{ margin: 0 }}>{err}</p>}
      {guests.length > 0 && (
        <div>
          <h3>Answered from the link</h3>
          <ul className="guest-list">
            {guests.map((g) => (
              <li key={g.id}>
                <b className="ellipsis">{g.name}</b>
                <span className={`status-tag ${g.status}`}>{SAYS[g.status]}</span>
                {isOwner && <button type="button" className="btn sm" onClick={() => remove(g)} aria-label={`Remove ${g.name}`}>Remove</button>}
              </li>
            ))}
          </ul>
          <p className="muted small" style={{ margin: "8px 0 0" }}>These friends typed their own name, so check with them if you&apos;re not sure who it is.</p>
        </div>
      )}
    </div>
  );
}
