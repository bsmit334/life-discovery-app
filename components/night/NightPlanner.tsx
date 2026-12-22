"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { clock, TIMES, VIBES, type StopKind, type VibeId } from "@/lib/nightKinds";
import type { Media } from "@/lib/types";
import FriendPicker from "../FriendPicker";
import Icon from "../Icon";
import Img from "../Img";

type Around = { kind: "place" | "event"; id: string; title: string; sub: string; media: Media; date?: string; stop: StopKind; timed: boolean };
const MAX_NIGHTS = 4;
const short = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

/** Starting a night out: when, what kind, where, who. Lively fills in the spots to vote on. */
export default function NightPlanner({ today, nights, areas, city, invited, around }: {
  today: string; nights: { date: string; label: string }[]; areas: { id: string; label: string }[]; city: string; invited: string[]; around: Around | null;
}) {
  const router = useRouter();
  const [dates, setDates] = useState<string[]>(around?.date ? [around.date] : []);
  const [start, setStart] = useState(19 * 60);
  const [vibe, setVibe] = useState<VibeId>("dinner");
  const [area, setArea] = useState("");
  const [dry, setDry] = useState(false);
  const [invite, setInvite] = useState<string[]>(invited);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toggle = (d: string) => setDates((x) => (x.includes(d) ? x.filter((y) => y !== d) : x.length >= MAX_NIGHTS ? x : [...x, d].sort()));
  const extra = dates.filter((d) => !nights.some((n) => n.date === d));

  async function go() {
    setBusy(true);
    setErr("");
    try {
      const p = await call<{ id: string }>("/api/plans/night", { dates, start, vibe, area, dry, invite, ...(around ? (around.kind === "event" ? { eventId: around.id } : { activityId: around.id }) : {}) });
      router.push(`/plan/${p.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="night-new">
      <div>
        <h1>{around ? "Make a night of it" : "Plan a night out"}</h1>
        <p className="muted" style={{ margin: 0 }}>{around ? "We'll add spots close by, and your friends vote." : "Pick a night and a mood. We suggest spots close together, and your friends vote."}</p>
      </div>

      {around && (
        <div className="night-around">
          <div className="night-photo"><Img media={around.media} /></div>
          <span><b className="ellipsis">{around.title}</b><span className="muted small ellipsis">{around.sub}</span></span>
        </div>
      )}

      <fieldset>
        <legend>When</legend>
        {around?.date ? <p style={{ margin: 0 }}>{short(around.date)}, the night it's on.</p> : (
          <>
            <div className="night-chips">
              {nights.map((n) => <button type="button" key={n.date} className={`pill ${dates.includes(n.date) ? "on" : ""}`} aria-pressed={dates.includes(n.date)} onClick={() => toggle(n.date)}>{n.label}</button>)}
              {extra.map((d) => <button type="button" key={d} className="pill on" aria-pressed onClick={() => toggle(d)}>{short(d)}</button>)}
              <label className="pill night-date">
                <Icon name="calendar" size={16} /> Later
                <input type="date" min={today} value="" aria-label="Pick a later night" onChange={(e) => e.target.value && toggle(e.target.value)} />
              </label>
            </div>
            <p className="muted small" style={{ margin: "8px 0 0" }}>{dates.length > 1 ? `Your friends vote on these ${dates.length} nights.` : "Not sure? Pick a few and your friends vote."}</p>
          </>
        )}
      </fieldset>

      {!around && (
        <fieldset>
          <legend>What kind of night</legend>
          <div className="night-vibes">
            {VIBES.map((v) => (
              <button type="button" key={v.id} className={vibe === v.id ? "on" : ""} aria-pressed={vibe === v.id} onClick={() => setVibe(v.id)}>
                <b>{v.label}</b><span>{v.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="night-pair">
        {!around?.timed && (
          <div>
            <label htmlFor="ns">Start around</label>
            <select id="ns" value={start} onChange={(e) => setStart(Number(e.target.value))}>
              {TIMES.filter((t) => t <= 22 * 60).map((t) => <option key={t} value={t}>{clock(t)}</option>)}
            </select>
          </div>
        )}
        {areas.length > 0 && (
          <div>
            <label htmlFor="na">Part of {city}</label>
            <select id="na" value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Surprise us</option>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </div>
        )}
      </div>
      <label className="night-check"><input type="checkbox" checked={dry} onChange={(e) => setDry(e.target.checked)} /> Skip the bars (dessert or bubble tea instead of drinks)</label>

      <fieldset>
        <legend>Who's coming</legend>
        <FriendPicker value={invite} onChange={setInvite} />
        <p className="muted small" style={{ margin: "8px 0 0" }}>You also get a link to send anyone else.</p>
      </fieldset>

      {err && <p className="error" role="alert">{err}</p>}
      <button type="button" className="btn primary block night-go" disabled={busy || !dates.length} onClick={go}>
        {busy ? "Finding spots..." : !dates.length ? "Pick a night first" : invite.length ? `Plan it and invite ${invite.length}` : "Plan it"}
      </button>
    </div>
  );
}
