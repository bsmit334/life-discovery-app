"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { shareLink } from "@/lib/share";
import type { CityEventView } from "@/lib/cityEvents";
import InviteSheet from "../invite/InviteSheet";
import { dateLabel } from "./format";

type Mode = "solo" | "friends" | "group";

/**
 * Going to any event three ways: on your own (and find people there through "Go together" notes),
 * with friends (a plan you invite them to), or with a group (a plan with a link for a group chat,
 * a club or a team, where anyone with the link can say they're in).
 */
export default function GoWith({ e, guest }: { e: CityEventView; guest?: boolean }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [groupUrl, setGroupUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const here = `/events/${e.id}`;

  const [inviting, setInviting] = useState(false);
  const [made, setMade] = useState<{ id: string; people: string[] } | null>(null);
  const source = () => ({
    activityId: e.activityId, title: e.title, planDate: e.startsOn, timeText: e.timeText,
    note: `${[e.venue, dateLabel(e.startsOn, e.endsOn)].filter(Boolean).join(", ")}. Details: ${window.location.origin}${here}`,
  });
  const plan = () => call<{ id: string }>("/api/plans", source());

  async function choose(m: Mode) {
    if (guest) return void (window.location.href = `/signup?next=${encodeURIComponent(here)}`);
    setErr("");
    setMode(m);
    if (m === "friends") return setInviting(true);
    setBusy(true);
    try {
      if (m === "solo") {
        if (e.myRsvp !== "going") await call(`/api/city-events/${e.id}/rsvp`, { state: "going" });
      } else {
        const p = await plan();
        const link = await call<{ url: string }>("/api/share", { kind: "plan", id: p.id });
        setGroupUrl(new URL(link.url, window.location.origin).toString());
      }
    } catch (x) {
      setErr((x as Error).message);
      setMode(null);
    }
    setBusy(false);
  }

  async function shareGroup() {
    const text = `Who's in for ${e.title} (${dateLabel(e.startsOn, e.endsOn)})? Tap to say you're in.`;
    const r = await shareLink(groupUrl, e.title, text);
    if (r === "copied") { setCopied(true); setTimeout(() => setCopied(false), 2200); }
  }
  return (
    <div className="go-with">
      <b>How are you going?</b>
      <div className="go-with-options">
        <button type="button" className={`go-opt ${mode === "solo" ? "on" : ""}`} onClick={() => choose("solo")} disabled={busy}>
          <span>On my own</span><small>Say you're going and meet people there</small>
        </button>
        <button type="button" className={`go-opt ${mode === "friends" ? "on" : ""}`} onClick={() => choose("friends")} disabled={busy}>
          <span>With friends</span><small>Pick friends or a whole group chat</small>
        </button>
        <button type="button" className={`go-opt ${mode === "group" ? "on" : ""}`} onClick={() => choose("group")} disabled={busy}>
          <span>With a club or team</span><small>A link anyone can answer</small>
        </button>
      </div>
      <a className="linkish small" href={`/plan/new?event=${encodeURIComponent(e.id)}`}>Make a night of it: add food and drinks close by</a>
      {mode === "solo" && !busy && (
        <p className="small" style={{ margin: 0 }}>
          You're going. {e.going > 0 ? `${e.going} ${e.going === 1 ? "person has" : "people have"} said they're going too. ` : ""}
          Want company? Add a <b>Go together</b> note below with when and where to meet.
        </p>
      )}
      {mode === "group" && groupUrl && (
        <div className="stack" style={{ gap: 6 }}>
          <div className="invite-link"><code>{groupUrl}</code><button type="button" className="btn primary sm" onClick={shareGroup}>{copied ? "Copied" : "Share"}</button></div>
          <p className="muted small" style={{ margin: 0 }}>Anyone with this link can see the plan and say they're in. You can turn the link off from the plan page.</p>
        </div>
      )}
      {inviting && <InviteSheet title={e.title} source={source()} plan={made ?? undefined} exclude={made?.people} onPlan={(p) => setMade({ id: p.id, people: p.members.map((m) => m.username) })} askWhen={false} onClose={() => { setInviting(false); setMode(null); }} />}
      {busy && mode !== "solo" && <p className="muted small" style={{ margin: 0 }}>Making your plan…</p>}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
    </div>
  );
}
