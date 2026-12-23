"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { GroupPlan } from "@/lib/friends";
import { call } from "@/lib/client";
import { km } from "@/lib/geo";
import { hasIdeas, hop, leads, MAX_STOPS, nightCalendar, STOP_KINDS, STOP_LABELS, type NightStop, type StopKind, type StopOption } from "@/lib/nightKinds";
import { looksLikeHome } from "@/lib/ownPlace";
import type { Profile } from "@/lib/types";
import Avatar from "../Avatar";
import Icon from "../Icon";
import Img from "../Img";
import OwnSpotSheet from "./OwnSpotSheet";
import RouteMap from "./RouteMap";
import SpotSheet from "./SpotSheet";
import StopSheet from "./StopSheet";

const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
const Voters = ({ people, votes }: { people: Profile[]; votes: number }) => votes > 0 ? (
  <span className="night-voters" title={people.map((p) => p.name).join(", ")}>
    <span className="avatar-stack">{people.slice(0, 4).map((p) => <Avatar key={p.id} p={p} size={20} />)}</span>
    <span className="small">{votes} {votes === 1 ? "vote" : "votes"}</span>
  </span>
) : null;
const between = (a?: StopOption, b?: StopOption) => (a?.lat != null && b?.lat != null ? hop(km({ lat: a.lat, lng: a.lng! }, { lat: b.lat, lng: b.lng! })) : "");

/** The address of a spot somebody typed in, and for whoever added a home, who can see it. */
function Address({ o, busy, run, onEdit }: { o: StopOption; busy: boolean; run: (data: Record<string, unknown>) => void; onEdit?: () => void }) {
  const [who, setWho] = useState(false);
  if (o.kind !== "custom" || (!o.own && !onEdit)) return null;
  const hidden = o.own?.others.filter((x) => !x.shown).length ?? 0;
  return (
    <div className="spot-own small">
      {o.own && !o.own.address && <p className="muted"><Icon name="lock" size={14} /> {o.addedBy ? `${o.addedBy} can share the address with you here.` : "The address is private."}</p>}
      {o.address && <p>{o.own?.home && <Icon name="lock" size={14} />} {o.address}</p>}
      {o.own?.detail && <p className="muted">{o.own.detail}</p>}
      <div className="night-meta">
        {o.own?.address && <a className="linkish" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.own.address)}`} target="_blank" rel="noreferrer">Directions</a>}
        {onEdit && <button type="button" className="linkish" disabled={busy} onClick={onEdit}>{o.own ? "Edit" : "Add an address"}</button>}
        {o.own && o.own.others.length > 0 && <button type="button" className="linkish" aria-expanded={who} onClick={() => setWho(!who)}>{hidden ? `${hidden} can't see the address` : "Who sees it"}</button>}
      </div>
      {who && o.own && (
        <div className="home-others">
          {hidden > 1 && <button type="button" className="btn sm" disabled={busy} onClick={() => run({ action: "show_spot", optionId: o.id, who: "everyone" })}>Show all {hidden} of them</button>}
          {o.own.others.map((x) => (
            <div key={x.username} className="row">
              <span className="ellipsis"><b>{x.name}</b> <span className="muted">@{x.username}</span></span>
              <button type="button" className={`btn sm ${x.shown ? "" : "primary"}`} disabled={busy} onClick={() => run({ action: "show_spot", optionId: o.id, who: x.username, on: !x.shown })}>{x.shown ? "Hide address" : "Show address"}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The stops of a night out: vote on spots, then the settled night with a map. */
export default function NightStops({ p, setP, isOwner }: { p: GroupPlan; setP: (p: GroupPlan) => void; isOwner: boolean }) {
  const [adding, setAdding] = useState<NightStop | null>(null);
  const [changing, setChanging] = useState<NightStop | null>(null);
  const [spot, setSpot] = useState<StopOption | null>(null);
  const [newStop, setNewStop] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const { stops, nights, settled, custom } = p.night;
  const member = !!p.myStatus;
  const canVote = member && p.myStatus !== "out" && !settled;
  const live = member && !settled && stops.length > 0;

  // Votes from friends show up while everyone is looking at the page together.
  useEffect(() => {
    if (!live || busy || adding || changing || spot) return;
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const r = await fetch(`/api/plans/${p.id}`).catch(() => null);
      if (r?.ok) setP(await r.json());
    }, 12000);
    return () => clearInterval(t);
  }, [live, busy, adding, changing, spot, p.id, setP]);

  const send = async (data: Record<string, unknown>) => setP(await call<GroupPlan>(`/api/plans/${p.id}/night`, data));
  async function run(key: string, data: Record<string, unknown>) {
    setBusy(key);
    setErr("");
    try {
      await send(data);
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  }

  const addStop = isOwner && !settled && stops.length < MAX_STOPS && (newStop ? (
    <div className="night-kinds">
      {STOP_KINDS.map((k: StopKind) => <button type="button" key={k} className="pill" disabled={!!busy} onClick={async () => { if (await run("stop", { action: "add_stop", kind: k })) setNewStop(false); }}>{STOP_LABELS[k]}</button>)}
      <button type="button" className="linkish small" onClick={() => setNewStop(false)}>Cancel</button>
    </div>
  ) : (
    <button type="button" className="btn block" onClick={() => setNewStop(true)}><Icon name="plus" size={16} /> {stops.length ? "Add another stop" : "Add dinner, drinks or something to do"}</button>
  ));

  if (!stops.length) {
    if (!isOwner) return null;
    return (
      <div className="panel stack">
        <h2>Make it a night</h2>
        <p className="muted small" style={{ margin: 0 }}>Add a stop before or after. We suggest spots close by, and everyone votes.</p>
        {addStop}
        {err && <p className="error" role="alert">{err}</p>}
      </div>
    );
  }

  const canEditSpot = (o: StopOption) => (custom && member && p.myStatus !== "out" && o.kind === "custom" && o.addedBy === "you" ? () => setSpot(o) : undefined);
  const sheets = (
    <>
      {adding && <SpotSheet planId={p.id} stop={adding} custom={custom} onClose={() => setAdding(null)} onAdd={(a) => send({ action: "add_spot", stopId: adding.id, ...a })} />}
      {changing && <StopSheet stop={changing} custom={custom} settled={settled} first={stops[0].id === changing.id} last={stops.at(-1)!.id === changing.id} send={send} onClose={() => setChanging(null)} />}
      {spot && <OwnSpotSheet title="Change this spot" cta="Save" addressOn initial={{ title: spot.title, address: spot.own?.address ?? "", unit: spot.own?.unit ?? "", detail: spot.own?.detail ?? "", home: spot.own?.home ?? looksLikeHome(spot.title) }} onClose={() => setSpot(null)} onSave={async (s) => { await send({ action: "edit_spot", optionId: spot.id, ...s }); setSpot(null); }} />}
    </>
  );
  const route = leads(p.night);
  const pins = route.flatMap((x, i) => (x.option?.lat != null ? [{ n: i + 1, title: x.option.title, lat: x.option.lat, lng: x.option.lng! }] : []));

  if (settled) {
    return (
      <div className="panel stack">
        <h2>The night</h2>
        <ol className="night-route">
          {route.filter((x) => x.option).map(({ stop, option: o }, i, all) => {
            const walk = i > 0 ? between(all[i - 1].option, o) : "";
            const body = (
              <>
                <span className="night-photo">{o!.media ? <Img media={o!.media} /> : <span className="night-blank"><Icon name="pin" size={20} /></span>}</span>
                <span><span className="plan-date">{[stop.timeText, stop.timeText && stop.label === STOP_LABELS[stop.kind] ? "" : stop.label].filter(Boolean).join(" · ")}</span><b className="ellipsis">{o!.title}</b>{o!.kind !== "custom" && <span className="muted small ellipsis">{o!.address ?? o!.sub}</span>}</span>
              </>
            );
            return (
              <li key={stop.id}>
                {walk && <span className="night-walk muted small">{walk}</span>}
                {o!.href ? <Link href={o!.href} className="night-row">{body}</Link> : <span className="night-row">{body}</span>}
                <div className="route-more">
                  <Address o={o!} busy={!!busy} run={(d) => run(o!.id, d)} onEdit={canEditSpot(o!)} />
                  {stop.note && <p className="small">{stop.note}</p>}
                  {isOwner && custom && <button type="button" className="linkish small" onClick={() => setChanging(stop)}>{stop.note ? "Change the note" : "Add a note"}</button>}
                </div>
              </li>
            );
          })}
        </ol>
        {pins.length > 1 && <RouteMap points={pins} />}
        <p className="muted small" style={{ margin: 0 }}>Check hours and book ahead if you can.{stops.some((s) => s.kind === "drinks" || s.kind === "dance") ? " Bars are 19+, so bring ID, and sort out your ride home." : ""}</p>
        {err && <p className="error" role="alert">{err}</p>}
        {member && (
          <div className="row">
            {p.planDate && <a className="btn" href="#calendar" download="night-out.ics" onClick={(e) => { e.currentTarget.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(nightCalendar(p.title, p.planDate!, p.night, `${window.location.origin}/plan/${p.id}`))}`; }}><Icon name="calendar" size={16} /> Add to calendar</a>}
            {isOwner && <button type="button" className="btn" disabled={!!busy} onClick={() => run("reopen", { action: "reopen" })}>Change the spots</button>}
          </div>
        )}
        {sheets}
      </div>
    );
  }

  const quiet = stops.filter((s) => s.options.length && !s.options.some((o) => o.votes) && !s.picked).length;
  return (
    <>
      {nights.length > 0 && (
        <div className="panel stack">
          <h2>Which night?</h2>
          <p className="muted small" style={{ margin: 0 }}>Tap every night you can make.</p>
          {nights.map((n) => (
            <button type="button" key={n.optionId} className={`night-day ${n.mine ? "on" : ""}`} aria-pressed={n.mine} disabled={!canVote || !!busy} onClick={() => run(n.optionId, { action: "vote", optionId: n.optionId, on: !n.mine })}>
              <b>{day(n.date)}</b><Voters people={n.voters} votes={n.votes} /><span className="night-tick">{n.mine && <Icon name="check" size={16} />}</span>
            </button>
          ))}
        </div>
      )}
      <div className="panel night-panel">
        <h2>Where to?</h2>
        <p className="muted small" style={{ margin: 0 }}>{canVote ? "Tap every spot you'd be happy with. The most votes wins." : member ? "Change your answer above to vote." : "Say you're in to vote on these."}</p>
        {err && <p className="error" role="alert">{err}</p>}
        {stops.map((s, i) => {
          const walk = i > 0 ? between(route[i - 1].option, route[i].option) : "";
          return (
            <section key={s.id} className="night-stop" aria-label={s.label}>
              <div className="night-head">
                <span className="night-num">{i + 1}</span>
                <h3>{s.label}</h3>
                {s.timeText && <span className="small">{s.timeText}</span>}
                {isOwner && <button type="button" className="btn sm" aria-label={`Change ${s.label}`} disabled={!!busy} onClick={() => setChanging(s)}>Edit</button>}
              </div>
              {s.note && <p className="small">{s.note}</p>}
              {walk && <p className="muted small night-from">{walk} from the stop before</p>}
              {s.options.length === 0 && <p className="muted small">No spots yet. Add the first one.</p>}
              {s.options.map((o) => {
                const lead = o.id === s.leadId && (s.picked || o.votes > 0);
                const info = <><b className="night-title">{o.title}</b><span className="muted small ellipsis">{o.sub || (o.addedBy ? "" : "Our own spot")}{o.addedBy ? `${o.sub ? " · " : ""}Added by ${o.addedBy}` : ""}</span></>;
                return (
                  <div key={o.id} className={`night-opt ${lead ? "lead" : ""}`}>
                    <span className="night-photo">{o.media ? <Img media={o.media} /> : <span className="night-blank"><Icon name="pin" size={20} /></span>}</span>
                    <span className="night-info">
                      {o.href ? <Link href={o.href}>{info}</Link> : info}
                      <span className="night-meta">
                        {lead && <span className="night-flag">{s.picked ? "Picked" : "In front"}</span>}
                        <Voters people={o.voters} votes={o.votes} />
                        {isOwner && s.options.length > 1 && (o.votes === 0 || !lead || s.picked) && <button type="button" className="linkish small" disabled={!!busy} onClick={() => run(o.id, { action: "pick", optionId: o.id })}>{s.picked && lead ? "Back to the vote" : "Pick this"}</button>}
                        {o.canRemove && o.addedBy && s.options.length > 1 && <button type="button" className="linkish small" disabled={!!busy} onClick={() => run(o.id, { action: "remove_spot", optionId: o.id })}>Take off</button>}
                      </span>
                    </span>
                    {canVote && <button type="button" className={`night-vote ${o.mine ? "on" : ""}`} aria-pressed={o.mine} aria-label={`${o.mine ? "Take back your vote for" : "Vote for"} ${o.title}`} disabled={!!busy} onClick={() => run(o.id, { action: "vote", optionId: o.id, on: !o.mine })}><Icon name={o.mine ? "check" : "plus"} size={18} /></button>}
                    <Address o={o} busy={!!busy} run={(d) => run(o.id, d)} onEdit={canEditSpot(o)} />
                  </div>
                );
              })}
              {canVote && (
                <div className="row night-more">
                  <button type="button" className="btn sm" onClick={() => setAdding(s)}><Icon name="plus" size={14} /> Add a spot</button>
                  {hasIdeas(s.kind) && <button type="button" className="btn sm" disabled={!!busy} onClick={() => run(s.id, { action: "swap", stopId: s.id })}>{busy === s.id ? "One moment..." : "Show me others"}</button>}
                </div>
              )}
            </section>
          );
        })}
        {addStop}
        {isOwner && (
          <div className="night-lock">
            <button type="button" className="btn primary block" disabled={!!busy || !route.some((x) => x.option)} onClick={() => {
              if (quiet && !window.confirm(`${quiet === 1 ? "One stop has" : `${quiet} stops have`} no votes yet, so we'd go with the first spot listed. Lock it in anyway?`)) return;
              run("settle", { action: "settle" });
            }}><Icon name="lock" size={16} /> Lock in the night</button>
            <p className="muted small center" style={{ margin: "8px 0 0" }}>Everyone invited hears the final plan. You can still change it after.</p>
          </div>
        )}
      </div>
      {sheets}
    </>
  );
}
