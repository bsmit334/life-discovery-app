"use client";
import Link from "next/link";
import { useState } from "react";
import { createPortal } from "react-dom";
import { call } from "@/lib/client";
import type { GoingSummary, Visibility } from "@/lib/going";
import Avatar from "./Avatar";

import type { Night } from "@/lib/going";
const VIS: { id: Visibility; label: string; hint: string }[] = [
  { id: "friends", label: "Friends", hint: "Friends see your name and may get an alert. Everyone else only sees a number, once 3 or more are going." },
  { id: "public", label: "Everyone", hint: "Any member can see your name." },
  { id: "private", label: "Only me", hint: "Nobody sees it and you aren't counted." },
];
/** Nights shown before "More days". */
const FIRST = 7;
const visLabel = (v: Visibility) => VIS.find((x) => x.id === v)!.label;

/**
 * "I'm going": pick a night and who sees it. Shows how many are going and which friends.
 * `small` is for lists and the map card: a small button, and nothing said when nobody is going.
 */
export default function GoingButton({ activityId, initial, nights, signedIn, small, day, onChange }: { activityId: string; initial: GoingSummary; nights: Night[]; signedIn: boolean; small?: boolean; /** The night being looked at, so it's already picked. */ day?: string; onChange?: () => void }) {
  const [g, setG] = useState(initial);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [night, setNight] = useState(nights[0].date);
  const [vis, setVis] = useState<Visibility>("friends");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const label = (d: string) => nights.find((n) => n.date === d)?.label ?? d;
  // "tonight", "tomorrow", "on Saturday"
  const when = (d: string) => { const l = label(d); return l === "Tonight" || l === "Tomorrow" ? l.toLowerCase() : `on ${l}`; };

  async function run(fn: () => Promise<GoingSummary>) {
    setBusy(true);
    setErr("");
    try {
      setG(await fn());
      setOpen(false);
      onChange?.();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  function start() {
    if (!signedIn) {
      window.location.href = `/signup?next=${encodeURIComponent(location.pathname + location.search)}`;
      return;
    }
    const free = nights.filter((n) => !g.mine.some((m) => m.night === n.date));
    const pick = (free.find((n) => n.date === day) ?? free[0] ?? nights[0]).date;
    setNight(pick);
    setMore(nights.findIndex((n) => n.date === pick) >= FIRST);
    setOpen(true);
  }
  if (!g.available) return null;

  // People counted without a name: never fewer than 3 on a night, so a number doesn't point at one person.
  const others = g.total - g.people.length - g.mine.filter((m) => m.visibility !== "private").length;
  const summary = g.nights.map((n) => `${n.count} ${when(n.night).replace(/^on /, "")}`).join(" · ");

  return (
    <div className={`going ${small ? "small-going" : ""}`} id={small ? undefined : "going"}>
      <div className="row" style={{ gap: 8 }}>
        <button className={`btn ${small ? "sm" : ""} ${small && g.mine.length ? "" : "primary"}`} onClick={start}>{g.mine.length ? "Add another night" : "I'm going"}</button>
        {g.total > 0 && <span className="muted small">{g.nights.length === 1 ? `${g.total} going ${when(g.nights[0].night)}` : `${g.total} going: ${summary}`}</span>}
        {g.total === 0 && !small && <span className="muted small">Say which night you're going. Friends can see it and join.</span>}
      </div>
      {g.mine.map((m) => (
        <div key={m.id} className="going-mine">
          <b>You're going {when(m.night)}</b>
          <select aria-label="Who can see this" value={m.visibility} disabled={busy}
            onChange={(e) => run(() => call(`/api/going/${m.id}`, { visibility: e.target.value }, "PATCH"))}>
            {VIS.map((v) => <option key={v.id} value={v.id}>Visible to: {v.label}</option>)}
          </select>
          <button className="linkish small" disabled={busy} onClick={() => run(() => call(`/api/going/${m.id}?activityId=${encodeURIComponent(activityId)}`, undefined, "DELETE"))}>Cancel</button>
        </div>
      ))}
      {g.people.length > 0 && (
        <div className="going-people">
          {g.people.slice(0, 8).map((p) => (
            <Link key={p.profile.id + p.night} href={`/u/${p.profile.username}`} className="going-person" title={p.profile.name}>
              <Avatar p={p.profile} size={28} />
              <span className="small"><b>{p.profile.username}</b> <span className="muted">{label(p.night)}</span></span>
            </Link>
          ))}
          {g.people.length > 8 && <span className="muted small">and {g.people.length - 8} more you know</span>}
        </div>
      )}
      {!small && others > 0 && <p className="muted small" style={{ margin: 0 }}>You see names when they&apos;re friends, or when someone shares with everyone.</p>}
      {err && !open && <p className="error">{err}</p>}
      {open && createPortal(
        <div className="modal-back" onClick={() => setOpen(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Which night?</h2>
            <div className="cchips">
              {(more ? nights : nights.slice(0, FIRST)).map((n) => (
                <button key={n.date} className={`chip ${night === n.date ? "on" : ""}`} aria-pressed={night === n.date} onClick={() => setNight(n.date)}>{n.label}{n.big ? ` · ${n.big}` : ""}</button>
              ))}
              {!more && nights.length > FIRST && <button className="chip" onClick={() => setMore(true)}>More days</button>}
            </div>
            <div>
              <label>Who can see you're going</label>
              <div className="vis-options">
                {VIS.map((v) => (
                  <button key={v.id} className={`vis-option ${vis === v.id ? "on" : ""}`} onClick={() => setVis(v.id)}>
                    <b>{v.label}</b><span className="muted small">{v.hint}</span>
                  </button>
                ))}
              </div>
            </div>
            <p className="muted small" style={{ margin: 0 }}>It goes on your Life Board, and nobody sees it after the night. Places you keep going to show under your usual spots, only for you. We never use your location.</p>
            {err && <p className="error">{err}</p>}
            <div className="row">
              <button className="btn primary" disabled={busy} onClick={() => run(() => call("/api/going", { activityId, night, visibility: vis }))}>
                I'm going {when(night)}
              </button>
              <button className="btn" onClick={() => setOpen(false)}>Cancel</button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>Visible to: {visLabel(vis)}. You can change it any time.</p>
          </div>
        </div>, document.body)}
    </div>
  );
}
