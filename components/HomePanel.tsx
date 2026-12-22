"use client";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import type { PlanHome } from "@/lib/planHome";
import type { RsvpStatus } from "@/lib/friends";
import Icon from "./Icon";

/** Where a plan at someone's home is. Only shows the address to people the host chose (lib/planHome.ts). */
export default function HomePanel({ planId, initial, hosting, hostName, status, people }: { planId: string; initial: PlanHome; hosting: boolean; hostName: string; status: RsvpStatus; people: number }) {
  const [h, setH] = useState(initial);
  const [editing, setEditing] = useState(hosting && initial.host && initial.available && !initial.added);
  const [draft, setDraft] = useState({ address: initial.address ?? "", detail: initial.detail ?? "" });
  const [err, setErr] = useState("");
  // An answer or a new person changes who may see it, so ask again.
  const asked = useRef(`${status}:${people}`);
  useEffect(() => {
    const now = `${status}:${people}`;
    if (now === asked.current) return;
    asked.current = now;
    call<PlanHome>(`/api/plans/${planId}/home`, undefined, "GET").then(setH).catch(() => {});
  }, [status, people, planId]);

  async function send(body: Record<string, unknown>) {
    setErr("");
    try {
      const next = await call<PlanHome>(`/api/plans/${planId}/home`, body);
      setH(next);
      setEditing(false);
      setDraft({ address: next.address ?? "", detail: next.detail ?? "" });
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!h.available) return h.host && hosting ? <div className="panel"><h2>Your address</h2><p style={{ margin: 0 }}>Send it in the group chat below. Keep it out of the note, because the note shows on the invite link.</p></div> : null;
  if (!h.host && !h.added) return null;
  if (!h.host) {
    return (
      <div className="panel home-panel">
        <h2>Where</h2>
        {h.address ? (
          <>
            <p><b>{h.address}</b></p>
            {h.detail && <p>{h.detail}</p>}
            <a className="btn sm" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.address)}`} target="_blank" rel="noreferrer"><Icon name="pin" size={16} /> Directions</a>
            <p className="muted small">This is someone's home, so please don't pass it on.</p>
          </>
        ) : <p>{status === "out" ? `At ${hostName}'s place.` : `At ${hostName}'s place. ${hostName} can share the address with you here.`}</p>}
      </div>
    );
  }
  return (
    <div className="panel home-panel">
      <h2>{hosting || h.added ? "Your address" : "Hosting at your place?"}</h2>
      {editing ? (
        <>
          <input value={draft.address} maxLength={160} onChange={(e) => setDraft({ ...draft, address: e.target.value })} placeholder="Street, unit and city" aria-label="Your address" autoComplete="street-address" />
          <input value={draft.detail} maxLength={200} onChange={(e) => setDraft({ ...draft, detail: e.target.value })} placeholder="Buzzer, parking, which door" aria-label="How to get in" />
          <div className="row">
            <button className="btn primary sm" disabled={!draft.address.trim()} onClick={() => send(draft)}>Save</button>
            <button className="btn sm" onClick={() => setEditing(false)}>{h.added ? "Cancel" : "Not now"}</button>
          </div>
        </>
      ) : h.added ? (
        <>
          <p><b>{h.address}</b></p>
          {h.detail && <p>{h.detail}</p>}
          <div className="row">
            <button className="btn sm" onClick={() => setEditing(true)}>Change</button>
            <button className="btn sm" onClick={() => send({ address: "" })}>Remove</button>
          </div>
        </>
      ) : (
        <button className="btn sm" onClick={() => setEditing(true)}>Add your address</button>
      )}
      <p className="muted small"><Icon name="lock" size={14} /> Friends you invite here can see it. It's never on the link or the poster, and it's deleted a week after the day.</p>
      {h.added && h.others.length > 0 && (
        <div className="home-others">
          <h3>Joined another way</h3>
          <p className="muted small">They came from the link or a friend invited them. They can't see your address unless you say so.</p>
          {h.others.map((o) => (
            <div key={o.username} className="row">
              <span className="ellipsis"><b>{o.name}</b> <span className="muted small">@{o.username}</span></span>
              <button className={`btn sm ${o.shown ? "" : "primary"}`} onClick={() => send({ show: o.username, on: !o.shown })}>{o.shown ? "Hide address" : "Show address"}</button>
            </div>
          ))}
        </div>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
