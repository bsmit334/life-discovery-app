"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { CityEventView } from "@/lib/cityEvents";
import InviteSheet from "../invite/InviteSheet";
import { dateLabel } from "./format";

type Mode = "solo" | "friends";

/**
 * Going to any event: on your own (and find people there through "Go together" notes), or with friends, a
 * group chat, or anyone you text a link to (one plan, made as you invite them).
 */
export default function GoWith({ e, guest }: { e: CityEventView; guest?: boolean }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const here = `/events/${e.id}`;

  const [inviting, setInviting] = useState(false);
  const [made, setMade] = useState<{ id: string; people: string[] } | null>(null);
  const source = () => ({
    activityId: e.activityId, title: e.title, planDate: e.startsOn, timeText: e.timeText,
    note: `${[e.venue, dateLabel(e.startsOn, e.endsOn)].filter(Boolean).join(", ")}. Details: ${window.location.origin}${here}`,
  });

  async function choose(m: Mode) {
    if (guest) return void (window.location.href = `/signup?next=${encodeURIComponent(here)}`);
    setErr("");
    setMode(m);
    if (m === "friends") return setInviting(true);
    setBusy(true);
    try {
      if (e.myRsvp !== "going") await call(`/api/city-events/${e.id}/rsvp`, { state: "going" });
    } catch (x) {
      setErr((x as Error).message);
      setMode(null);
    }
    setBusy(false);
  }

  return (
    <div className="go-with">
      <b>How are you going?</b>
      <div className="go-with-options">
        <button type="button" className={`go-opt ${mode === "solo" ? "on" : ""}`} onClick={() => choose("solo")} disabled={busy}>
          <span>On my own</span><small>Say you're going and meet people there</small>
        </button>
        <button type="button" className={`go-opt ${mode === "friends" ? "on" : ""}`} onClick={() => choose("friends")} disabled={busy}>
          <span>With friends or a group</span><small>Pick friends, a group chat, or text a link</small>
        </button>
      </div>
      <a className="linkish small" href={`/plan/new?event=${encodeURIComponent(e.id)}`}>Make a night of it: add food and drinks close by</a>
      {mode === "solo" && !busy && (
        <p className="small" style={{ margin: 0 }}>
          You're going. {e.going > 0 ? `${e.going} ${e.going === 1 ? "person has" : "people have"} said they're going too. ` : ""}
          Want company? Add a <b>Go together</b> note below with when and where to meet.
        </p>
      )}
      {inviting && <InviteSheet title={e.title} source={source()} plan={made ?? undefined} exclude={made?.people} onPlan={(p) => setMade({ id: p.id, people: p.members.map((m) => m.username) })} askWhen={false} onClose={() => { setInviting(false); setMode(null); }} />}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
    </div>
  );
}
