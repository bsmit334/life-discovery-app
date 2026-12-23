"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { inviteTo } from "@/lib/inviteTo";
import type { Invitees } from "@/lib/textInvite";
import { clock, fromTimeInput, MAX_STOPS, minutesOf, STOP_KINDS, STOP_LABELS, TIMES, toTimeInput, VIBES, type StopKind, type VibeId } from "@/lib/nightKinds";
import { withUnit, type OwnSpot } from "@/lib/ownPlace";
import type { Media } from "@/lib/types";
import Icon from "../Icon";
import WhoPicker, { whoCount, whoLabel } from "../invite/WhoPicker";
import Img from "../Img";
import RangePick from "../RangePick";
import OwnSpotSheet from "./OwnSpotSheet";

type Around = { kind: "place" | "event"; id: string; title: string; sub: string; media: Media; date?: string; stop: StopKind; timed: boolean };
type Row = { key: number; kind: StopKind; label: string; timeText: string; spot?: OwnSpot };
const MAX_NIGHTS = 4;
const ELSEWHERE = "*";
const EACH = [{ v: "", l: "No limit" }, { v: "0-30", l: "Up to $30" }, { v: "30-60", l: "$30 to $60" }, { v: "60-100", l: "$60 to $100" }];
const short = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

/** Starting a night out: when, what kind, where, who. Lively fills in the spots to vote on. */
export default function NightPlanner({ today, nights, areas, city, invited, around, custom }: {
  today: string; nights: { date: string; label: string }[]; areas: { id: string; label: string }[]; city: string; invited: string[]; around: Around | null; custom: boolean;
}) {
  const router = useRouter();
  const [dates, setDates] = useState<string[]>(around?.date ? [around.date] : []);
  const [start, setStart] = useState(19 * 60);
  const [vibe, setVibe] = useState<VibeId>("dinner");
  const [area, setArea] = useState("");
  const [near, setNear] = useState("");
  const [title, setTitle] = useState("");
  const [budget, setBudget] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [typing, setTyping] = useState<Row | null>(null);
  const [dry, setDry] = useState(false);
  const [who, setWho] = useState<Invitees>({ people: invited, groups: [] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const toggle = (d: string) => setDates((x) => (x.includes(d) ? x.filter((y) => y !== d) : x.length >= MAX_NIGHTS ? x : [...x, d].sort()));
  const extra = dates.filter((d) => !nights.some((n) => n.date === d));

  const change = (key: number, patch: Partial<Row>) => setRows((r) => r && r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  /** The mood's own stops, ready to change. */
  const listFor = (v: VibeId): Row[] => VIBES.find((x) => x.id === v)!.stops.map((k, i) => ({ key: Date.now() + i, kind: dry && (k === "drinks" || k === "dance") ? "sweet" : k, label: "", timeText: clock(start + i * 120) }));
  const addRow = (kind: StopKind) => setRows((r) => {
    const last = Math.max(...(r ?? []).map((x) => minutesOf(x.timeText) ?? 0), 0);
    return [...(r ?? []), { key: Date.now(), kind, label: "", timeText: clock(last ? Math.min(last + 120, 26 * 60) : start) }];
  });

  async function go() {
    setBusy(true);
    setErr("");
    try {
      const p = await call<{ id: string }>("/api/plans/night", { dates, start, vibe, area: area === ELSEWHERE ? "" : area, near: area === ELSEWHERE ? near : "", dry, title, budget, ...(rows ? { stops: rows.map(({ kind, label, timeText, spot }) => ({ kind, label, timeText, spot })) } : {}), ...(around ? (around.kind === "event" ? { eventId: around.id } : { activityId: around.id }) : {}) });
      router.push(await inviteTo(p.id, who));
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
              <button type="button" key={v.id} className={vibe === v.id ? "on" : ""} aria-pressed={vibe === v.id} onClick={() => { setVibe(v.id); if (rows && !rows.some((r) => r.spot || r.label)) setRows(listFor(v.id)); }}>
                <b>{v.label}</b><span>{v.hint}</span>
              </button>
            ))}
          </div>
          {!rows && <button type="button" className="btn block" style={{ marginTop: 8 }} onClick={() => setRows(listFor(vibe))}><Icon name="plus" size={16} /> Choose the stops myself</button>}
        </fieldset>
      )}

      {rows && (
        <fieldset>
          <legend>Your stops</legend>
          <p className="muted small" style={{ margin: "-4px 0 10px" }}>Set the times, add anywhere you already know you're going, and we suggest spots for the rest.</p>
          <ol className="stop-list">
            {rows.map((r, i) => (
              <li key={r.key}>
                <div className="stop-line">
                  <span className="night-num">{i + 1}</span>
                  <select aria-label={`Stop ${i + 1}: what kind`} value={r.kind} onChange={(e) => change(r.key, { kind: e.target.value as StopKind })}>
                    {STOP_KINDS.map((k) => <option key={k} value={k}>{STOP_LABELS[k]}</option>)}
                  </select>
                  <button type="button" className="icon-btn" aria-label={`Remove stop ${i + 1}`} disabled={rows.length === 1} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}><Icon name="x" size={16} /></button>
                </div>
                <div className="stop-pair">
                  <input type="time" aria-label={`Stop ${i + 1}: time`} value={toTimeInput(r.timeText)} onChange={(e) => change(r.key, { timeText: fromTimeInput(e.target.value) })} />
                  {custom && <input aria-label={`Stop ${i + 1}: name`} value={r.label} maxLength={40} placeholder="Name (optional)" onChange={(e) => change(r.key, { label: e.target.value })} />}
                </div>
                {r.spot ? (
                  <div className="stop-spot">
                    <Icon name={r.spot.home ? "lock" : "pin"} size={18} />
                    <span><b className="ellipsis">{r.spot.title || (r.spot.home ? "Your place" : r.spot.address)}</b>{r.spot.address && <span className="muted small ellipsis">{withUnit(r.spot.address, r.spot.unit)}</span>}</span>
                    <button type="button" className="linkish small" onClick={() => setTyping(r)}>Edit</button>
                    <button type="button" className="linkish small" onClick={() => change(r.key, { spot: undefined })}>Clear</button>
                  </div>
                ) : <button type="button" className="btn sm stop-know" onClick={() => setTyping(r)}><Icon name="pin" size={14} /> I know where we're going</button>}
              </li>
            ))}
          </ol>
          {rows.length < MAX_STOPS && <div className="night-kinds"><span className="small muted">Add:</span>{STOP_KINDS.map((k) => <button type="button" key={k} className="pill" onClick={() => addRow(k)}>{STOP_LABELS[k]}</button>)}</div>}
          <button type="button" className="linkish small" style={{ marginTop: 10 }} onClick={() => setRows(null)}>Never mind, plan it for me</button>
        </fieldset>
      )}
      {typing && <OwnSpotSheet title="Where to?" cta="Use this spot" addressOn={custom} initial={typing.spot} onClose={() => setTyping(null)} onSave={(spot) => { change(typing.key, { spot }); setTyping(null); }} />}

      <div className="night-pair">
        {!around?.timed && !rows && (
          <div>
            <label htmlFor="ns">Start around</label>
            <select id="ns" value={start} onChange={(e) => setStart(Number(e.target.value))}>
              {TIMES.filter((t) => t <= 22 * 60).map((t) => <option key={t} value={t}>{clock(t)}</option>)}
            </select>
          </div>
        )}
        {areas.length > 0 && (
          <div>
            <label htmlFor="na">{rows ? "Suggest spots around" : `Part of ${city}`}</label>
            <select id="na" value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Surprise us</option>
              {areas.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              <option value={ELSEWHERE}>Somewhere else...</option>
            </select>
          </div>
        )}
      </div>
      {area === ELSEWHERE && (
        <div>
          <label htmlFor="nw">Near</label>
          <input id="nw" value={near} maxLength={80} placeholder={`A cross street, neighbourhood or place in ${city}`} onChange={(e) => setNear(e.target.value)} />
        </div>
      )}
      {!rows && <label className="night-check"><input type="checkbox" checked={dry} onChange={(e) => setDry(e.target.checked)} /> Skip the bars (dessert or bubble tea instead of drinks)</label>}

      <RangePick label="Budget each (optional)" unit="$" own="My own" presets={EACH} value={budget} onChange={setBudget} />
      {budget && <p className="muted small night-each">Your friends see this on the plan. We don't know every price, so check the menu or tickets before you book.</p>}

      <div>
        <label htmlFor="nt">Name it (optional)</label>
        <input id="nt" value={title} maxLength={120} placeholder={around ? around.title : "Priya's birthday"} onChange={(e) => setTitle(e.target.value)} />
      </div>

      <fieldset>
        <legend>Who's coming</legend>
        <WhoPicker value={who} onChange={setWho} />
        <p className="muted small" style={{ margin: "8px 0 0" }}>You also get a link to send anyone else.</p>
      </fieldset>

      {err && <p className="error" role="alert">{err}</p>}
      <button type="button" className="btn primary block night-go" disabled={busy || !dates.length || (area === ELSEWHERE && !near.trim())} onClick={go}>
        {busy ? "Finding spots..." : !dates.length ? "Pick a night first" : area === ELSEWHERE && !near.trim() ? "Say where first" : whoCount(who) ? `Plan it and invite ${whoLabel(who)}` : "Plan it"}
      </button>
    </div>
  );
}
