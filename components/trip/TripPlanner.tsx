"use client";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { call } from "@/lib/client";
import { addDays, daysUntil } from "@/lib/dates";
import { readRange, sayRange } from "@/lib/ownRange";
import { smallPhoto } from "@/lib/photoSize";
import { costOf, findStop, freshIdeas, LIMITS, MAYBE, mapSearch, money, newTripId, sayTime, stopFromIdea, STOP_ICONS, STOP_WORDS, type Trip, type TripDay, type TripIdea, type TripList, type TripOp, type TripStop } from "@/lib/tripPlan";
import Avatar from "../Avatar";
import FriendPicker from "../FriendPicker";
import AddToCalendar from "../calendar/AddToCalendar";
import Icon from "../Icon";
import InviteLink from "../InviteLink";
import RangePick from "../RangePick";
import Stepper from "./Stepper";
import StopSheet, { IdeaRow, Sheet, type Where } from "./StopSheet";
import { BUDGETS } from "./TripStart";
import { useTrip } from "./useTrip";
import { niceDay } from "./words";

type Tab = "days" | "ideas" | "lists" | "budget";
type Open = { is: "stop"; id: string | null; where: string } | { is: "day"; id: string } | { is: "trip" } | { is: "people" } | null;

export default function TripPlanner({ initial, ideas, me, photo }: { initial: Trip; ideas: TripIdea[]; me: string; photo?: string }) {
  const [toast, setToast] = useState<{ text: string; undo?: TripOp | TripOp[] } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tell = useCallback((text: string, undo?: TripOp | TripOp[]) => {
    setToast({ text, undo });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), undo ? 6000 : 3200);
  }, []);
  const say = useCallback((m: string) => tell(m), [tell]);
  const { trip, change, take } = useTrip(initial, say);
  const [tab, setTab] = useState<Tab>("days");
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const t = trip.data;
  const dateOf = (i: number) => (trip.startDate ? addDays(trip.startDate, i) : undefined);
  const where: Where[] = t.days.map((d, i) => ({ id: d.id, label: [`Day ${i + 1}`, dateOf(i) && niceDay(dateOf(i)!), d.title].filter(Boolean).join(" · ") }));
  const fresh = freshIdeas(t, ideas);
  const cost = costOf(t);
  const budget = readRange(t.budget);
  const away = trip.startDate ? daysUntil(trip.startDate) : null;
  const ends = dateOf(t.days.length - 1);
  const left = [...t.pack, ...t.todo].filter((l) => !l.done).length;

  function remove(s: TripStop) {
    const f = findStop(t, s.id);
    if (f && change({ op: "removeStop", stopId: s.id })) tell("Removed", { op: "addStop", to: f.in, stop: s, at: f.at });
  }
  const stopOpen = open?.is === "stop" ? (open.id ? findStop(t, open.id) : null) : null;

  return (
    <div className="tp">
      <header className={`tp-head ${photo ? "has-photo" : ""}`} style={photo ? { backgroundImage: `linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.72)),url("${smallPhoto(photo, 1000)}")` } : undefined}>
        <h1>{trip.title}</h1>
        <p>{[trip.startDate ? (ends && ends !== trip.startDate ? `${niceDay(trip.startDate)} to ${niceDay(ends)}` : niceDay(trip.startDate)) : "No dates yet", `${t.days.length} day${t.days.length === 1 ? "" : "s"}`, away !== null && away > 0 ? `${away} day${away === 1 ? "" : "s"} to go` : ""].filter(Boolean).join(" · ")}</p>
        <div className="row">
          <button className="btn sm" onClick={() => setOpen({ is: "trip" })}><Icon name="calendar" size={16} /> {trip.startDate ? "Dates and details" : "Set dates and details"}</button>
          <button className="btn sm" onClick={() => setOpen({ is: "people" })}><Icon name="adduser" size={16} /> {trip.people.length > 1 ? `${trip.people.length} planning` : "Plan it with friends"}</button>
          {trip.startDate && <AddToCalendar className="btn sm" entry={{ uid: `trip-${trip.id}`, title: trip.title, date: trip.startDate, lastDate: ends && ends !== trip.startDate ? ends : undefined, place: trip.place || undefined, path: `/trip/${trip.id}` }} />}
        </div>
      </header>

      <div className="pills tp-tabs" role="group" aria-label="Parts of your trip">
        {([["days", "Days"], ["ideas", `Ideas${t.maybe.length + fresh.length ? ` (${t.maybe.length + fresh.length})` : ""}`], ["lists", `Lists${left ? ` (${left})` : ""}`], ["budget", "Budget"]] as const).map(([k, l]) => (
          <button key={k} className={`pill ${tab === k ? "on" : ""}`} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === "days" && (
        <>
          {t.notes && <button className="tp-notes" onClick={() => setOpen({ is: "trip" })}><b>Notes</b><span>{t.notes}</span></button>}
          {t.days.map((d, i) => (
            <section key={d.id} className="tp-day">
              <div className="tp-day-top">
                <h2>Day {i + 1}{d.title && <span>{d.title}</span>}</h2>
                {dateOf(i) && <span className="muted small">{niceDay(dateOf(i)!)}</span>}
                <button className="icon-btn" aria-label={`Change day ${i + 1}`} onClick={() => setOpen({ is: "day", id: d.id })}><Icon name="dots" size={20} /></button>
              </div>
              {d.stops.length > 0 ? (
                <ol className="tp-stops">
                  {d.stops.map((s) => <li key={s.id}><StopRow s={s} onOpen={() => setOpen({ is: "stop", id: s.id, where: d.id })} /></li>)}
                </ol>
              ) : <p className="muted small" style={{ margin: "0 0 8px" }}>Nothing planned. Leave it free, or add something.</p>}
              <button className="btn sm" onClick={() => setOpen({ is: "stop", id: null, where: d.id })}><Icon name="plus" size={14} /> Add to day {i + 1}</button>
            </section>
          ))}
          {t.days.length < LIMITS.days && <button className="btn block" onClick={() => change({ op: "addDay", id: newTripId() })}><Icon name="plus" size={16} /> Add a day</button>}
        </>
      )}

      {tab === "ideas" && (
        <>
          <section className="tp-day">
            <div className="tp-day-top"><h2>Your ideas</h2><button className="btn sm" onClick={() => setOpen({ is: "stop", id: null, where: MAYBE })}><Icon name="plus" size={14} /> Add an idea</button></div>
            {t.maybe.length ? (
              <ul className="tp-ideas">
                {t.maybe.map((s) => (
                  <li key={s.id} className="tp-idea">
                    <button className="tp-idea-open" onClick={() => setOpen({ is: "stop", id: s.id, where: MAYBE })}><b>{s.title}</b>{s.note && <span className="muted small">{s.note}</span>}</button>
                    <PutOn days={where} name={s.title} onPick={(to) => { if (change({ op: "moveStop", stopId: s.id, to })) tell(`Added to ${dayName(where, to)}`); }} />
                  </li>
                ))}
              </ul>
            ) : <p className="muted small" style={{ margin: 0 }}>Things you might do. Keep them here until you know which day.</p>}
          </section>
          {fresh.length > 0 && (
            <section className="tp-day">
              <div className="tp-day-top"><h2>More options</h2></div>
              <ul className="tp-ideas">
                {fresh.map((i) => (
                  <IdeaRow key={i.key} title={i.title} about={i.about} link={i.link} photo={i.photo} activityId={i.activityId}>
                    <PutOn days={where} name={i.title} ideas onPick={(to) => { if (change({ op: "addStop", to, stop: stopFromIdea(i) })) tell(`Added to ${dayName(where, to)}`); }} />
                  </IdeaRow>
                ))}
              </ul>
              <p className="muted small" style={{ margin: "10px 0 0" }}>Check each website for hours and prices before you go.</p>
            </section>
          )}
          {trip.place && (
            <section className="tp-day">
              <div className="tp-day-top"><h2>Look on the map</h2></div>
              <div className="row">
                {[["Places to eat", "restaurants"], ["Places to stay", "hotels"], ["Things to do", "things to do"], ["Coffee", "coffee"]].map(([l, q]) => <a key={q} className="btn sm" href={mapSearch(q, trip.place)} target="_blank" rel="noopener noreferrer">{l} ↗︎</a>)}
              </div>
              <p className="muted small" style={{ margin: "10px 0 0" }}>Opens Google Maps for {trip.place}. Found something? Add it here.</p>
            </section>
          )}
        </>
      )}

      {tab === "lists" && <>
        <Lines title="Before you go" list="todo" trip={trip} change={change} tell={tell} hint="Book the train, renew a passport..." />
        <Lines title="Packing" list="pack" trip={trip} change={change} tell={tell} hint="Charger, swimsuit..." />
      </>}

      {tab === "budget" && (
        <section className="tp-day">
          <div className="tp-day-top"><h2>Budget</h2></div>
          <p className="tp-total"><b>{money(cost.each)}</b> each so far{t.people > 1 && cost.each > 0 && <span className="muted"> · {money(cost.each * t.people)} for {t.people} people</span>}</p>
          {budget && (
            <p className="small" style={{ margin: "0 0 10px" }}>
              {budget.max === null ? `Your budget is ${sayRange(budget, "$")} each.` : cost.each > budget.max ? `That's ${money(cost.each - budget.max)} over your budget of ${sayRange(budget, "$")} each.` : `${money(budget.max - cost.each)} left of your budget of ${sayRange(budget, "$")} each.`}
            </p>
          )}
          <p className="muted small">{cost.priced ? `Adds up the costs you typed in.${cost.blank ? ` ${cost.blank} thing${cost.blank === 1 ? " has" : "s have"} no cost yet.` : ""}` : "Open anything on your trip and type what it costs. We'll add it up."}</p>
          <RangePick label="Budget for each person" unit="$" presets={BUDGETS} value={t.budget} onChange={(v) => change({ op: "set", budget: v })} />
          <Stepper label="People" value={t.people} min={1} max={LIMITS.people} onChange={(people) => change({ op: "set", people })} />
        </section>
      )}

      {open?.is === "stop" && (open.id === null || stopOpen) && (
        <StopSheet key={open.id ?? "new"} stop={stopOpen?.stop ?? null} where={stopOpen?.in ?? open.where} days={where} data={t} ideas={fresh} place={trip.place} change={change} onClose={close} onRemove={remove} />
      )}
      {open?.is === "day" && <DaySheet key={open.id} day={t.days.find((d) => d.id === open.id)} at={t.days.findIndex((d) => d.id === open.id)} count={t.days.length} change={change} onClose={close} tell={tell} />}
      {open?.is === "trip" && <TripSheet trip={trip} change={change} take={take} onClose={close} />}
      {open?.is === "people" && <PeopleSheet trip={trip} me={me} take={take} onClose={close} />}
      {toast && (
        <div className="toast tp-toast" role="status">
          {toast.text}
          {toast.undo && <button onClick={() => { for (const o of [toast.undo!].flat()) change(o); setToast(null); }}>Undo</button>}
        </div>
      )}
    </div>
  );
}

const dayName = (days: Where[], id: string) => (id === MAYBE ? "your ideas" : `day ${days.findIndex((d) => d.id === id) + 1}`);

function StopRow({ s, onOpen }: { s: TripStop; onOpen: () => void }) {
  const small = [s.time && sayTime(s.time), s.cost !== null && (s.cost ? `${money(s.cost)} each` : "Free"), s.note].filter(Boolean).join(" · ");
  return (
    <button className="tp-stop" onClick={onOpen}>
      <span className={`tp-kind ${s.kind}`} title={STOP_WORDS[s.kind]}><Icon name={STOP_ICONS[s.kind]} size={16} /></span>
      <span><b>{s.title}</b>{small && <span className="muted small tp-clip">{small}</span>}</span>
      <Icon name="right" size={16} />
    </button>
  );
}

/** Pick a day straight from the list, with the phone's own picker. */
function PutOn({ days, name, ideas, onPick }: { days: Where[]; name: string; ideas?: boolean; onPick: (to: string) => void }) {
  return (
    <select className="tp-put" value="" aria-label={`Add ${name} to a day`} onChange={(e) => { if (e.target.value) onPick(e.target.value); }}>
      <option value="">Add</option>
      {days.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
      {ideas && <option value={MAYBE}>Keep in your ideas</option>}
    </select>
  );
}

function Lines({ title, list, trip, change, tell, hint }: { title: string; list: TripList; trip: Trip; change: (o: TripOp) => boolean; tell: (m: string, undo?: TripOp | TripOp[]) => void; hint: string }) {
  const [text, setText] = useState("");
  const rows = trip.data[list];
  return (
    <section className="tp-day">
      <div className="tp-day-top"><h2>{title}</h2>{rows.length > 0 && <span className="muted small">{rows.filter((r) => r.done).length} of {rows.length} done</span>}</div>
      <ul className="tp-lines">
        {rows.map((l) => (
          <li key={l.id}>
            <label><input type="checkbox" checked={l.done} onChange={(e) => change({ op: "editLine", list, id: l.id, done: e.target.checked })} /><span className={l.done ? "muted" : ""}>{l.text}</span></label>
            <button className="icon-btn" aria-label={`Remove ${l.text}`} onClick={() => { if (change({ op: "removeLine", list, id: l.id })) tell("Removed", [{ op: "addLine", list, id: l.id, text: l.text }, ...(l.done ? [{ op: "editLine", list, id: l.id, done: true } as const] : [])]); }}><Icon name="x" size={14} /></button>
          </li>
        ))}
      </ul>
      <form className="tp-addline" onSubmit={(e) => { e.preventDefault(); if (text.trim() && change({ op: "addLine", list, id: newTripId(), text })) setText(""); }}>
        <input value={text} maxLength={160} placeholder={hint} aria-label={`Add to ${title.toLowerCase()}`} onChange={(e) => setText(e.target.value)} />
        <button className="btn sm" disabled={!text.trim()}>Add</button>
      </form>
    </section>
  );
}

function DaySheet({ day, at, count, change, onClose, tell }: { day?: TripDay; at: number; count: number; change: (o: TripOp) => boolean; onClose: () => void; tell: (m: string) => void }) {
  const [title, setTitle] = useState(day?.title ?? "");
  if (!day) return null;
  return (
    <Sheet title={`Day ${at + 1}`} onClose={onClose}>
      <form className="tp-form" onSubmit={(e) => { e.preventDefault(); if (change({ op: "nameDay", dayId: day.id, title })) onClose(); }}>
        <div className="field"><label htmlFor="tp-dayname">Name this day (optional)</label><input id="tp-dayname" value={title} maxLength={60} placeholder="Beach day" onChange={(e) => setTitle(e.target.value)} /></div>
        <button className="btn primary block">Save</button>
      </form>
      <div className="row tp-acts">
        {at > 0 && <button className="btn sm" onClick={() => change({ op: "moveDay", dayId: day.id, by: -1 })}>Move earlier</button>}
        {at < count - 1 && <button className="btn sm" onClick={() => change({ op: "moveDay", dayId: day.id, by: 1 })}>Move later</button>}
        {count < LIMITS.days && <button className="btn sm" onClick={() => { if (change({ op: "addDay", id: newTripId(), after: day.id })) onClose(); }}>Add a day after</button>}
        {count > 1 && <button className="btn sm" onClick={() => { if (change({ op: "removeDay", dayId: day.id })) { tell(day.stops.length ? "Day removed. Its plans are in your ideas." : "Day removed"); onClose(); } }}>Remove this day</button>}
      </div>
    </Sheet>
  );
}

function TripSheet({ trip, change, take, onClose }: { trip: Trip; change: (o: TripOp) => boolean; take: (t: Trip) => void; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState({ title: trip.title, place: trip.place, startDate: trip.startDate ?? "", days: trip.data.days.length, notes: trip.data.notes });
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try { await fn(); } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (v.title !== trip.title || v.place !== trip.place || v.startDate !== (trip.startDate ?? "")) take(await call<Trip>(`/api/trips/${trip.id}`, { title: v.title, place: v.place, startDate: v.startDate }, "PATCH"));
      if (v.days !== trip.data.days.length) change({ op: "days", count: v.days, ids: Array.from({ length: v.days }, newTripId) });
      if (v.notes !== trip.data.notes) change({ op: "set", notes: v.notes });
      onClose();
    });
  };
  const cut = trip.data.days.slice(v.days).some((d) => d.stops.length);
  return (
    <Sheet title="Dates and details" onClose={onClose}>
      <form className="tp-form" onSubmit={save}>
        <div className="field"><label htmlFor="tp-e-title">Name</label><input id="tp-e-title" value={v.title} maxLength={100} required onChange={(e) => setV({ ...v, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="tp-e-place">Where</label><input id="tp-e-place" value={v.place} maxLength={100} placeholder="City or area" onChange={(e) => setV({ ...v, place: e.target.value })} /></div>
        <div className="field"><label htmlFor="tp-e-date">First day</label><input id="tp-e-date" type="date" value={v.startDate} onChange={(e) => setV({ ...v, startDate: e.target.value })} /></div>
        <Stepper label="Days" value={v.days} min={1} max={LIMITS.days} onChange={(days) => setV({ ...v, days })} />
        {cut && <p className="muted small">What's on the days you take off goes to your ideas.</p>}
        <div className="field"><label htmlFor="tp-e-notes">Notes for everyone on the trip</label><textarea id="tp-e-notes" rows={3} value={v.notes} maxLength={2000} placeholder="Flight numbers, who's driving, the door code" onChange={(e) => setV({ ...v, notes: e.target.value })} /></div>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn primary block" disabled={busy}>{busy ? "Saving..." : "Save"}</button>
      </form>
      {sure ? (
        <div className="notice">
          <p style={{ marginTop: 0 }}>{trip.owner ? `Delete ${trip.title}${trip.people.length > 1 ? " for everyone on it" : ""}? This can't be undone.` : `Leave ${trip.title}? To come back you'll need its link, or a friend on it to add you.`}</p>
          <div className="row">
            <button type="button" className="btn dark sm" disabled={busy} onClick={() => run(async () => { await (trip.owner ? call(`/api/trips/${trip.id}`, undefined, "DELETE") : call(`/api/trips/${trip.id}`, { do: "leave" }, "PATCH")); router.replace("/travel"); router.refresh(); })}>{trip.owner ? "Delete it" : "Leave"}</button>
            <button type="button" className="btn sm" onClick={() => setSure(false)}>Keep it</button>
          </div>
        </div>
      ) : <button type="button" className="linkish small" onClick={() => setSure(true)}>{trip.owner ? "Delete this trip" : "Leave this trip"}</button>}
    </Sheet>
  );
}

function PeopleSheet({ trip, me, take, onClose }: { trip: Trip; me: string; take: (t: Trip) => void; onClose: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
      take(await fetch(`/api/trips/${trip.id}`).then((r) => { if (!r.ok) throw new Error("Couldn't load the trip. Try again."); return r.json(); }));
      setPicked([]);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <Sheet title="Plan it with friends" onClose={onClose}>
      <p className="muted small">Everyone here can see and change the whole trip, addresses and notes included.{trip.owner && trip.people.length > 1 && " Taking someone off also changes the link below."}</p>
      <ul className="tp-people">
        {trip.people.map((p) => (
          <li key={p.id}>
            <Avatar p={p} size={32} /><b className="ellipsis">{p.id === me ? "You" : p.name}</b>
            {p.id === trip.ownerId ? <span className="muted small">Made this trip</span> : trip.owner && <button className="linkish small" disabled={busy} onClick={() => send(() => call(`/api/trips/${trip.id}`, { do: "leave", userId: p.id }, "PATCH"))}>Take off</button>}
          </li>
        ))}
      </ul>
      <FriendPicker value={picked} onChange={setPicked} exclude={trip.people.map((p) => p.username)} />
      {picked.length > 0 && <button className="btn primary block" disabled={busy} onClick={() => send(() => call(`/api/trips/${trip.id}`, { do: "invite", usernames: picked }, "PATCH"))}>{busy ? "Adding..." : `Add ${picked.length} friend${picked.length === 1 ? "" : "s"}`}</button>}
      {err && <p className="error" role="alert">{err}</p>}
      <InviteLink path={`/trip/${trip.id}?code=${encodeURIComponent(trip.inviteCode)}`} title={trip.title} />
    </Sheet>
  );
}
