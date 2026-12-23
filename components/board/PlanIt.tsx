"use client";
// From the board to real life: pick a night, invite friends, and it's a plan.
// The save gets the date (a countdown on the board), friends get an invite, and afterwards the
// board asks how it went and lets you swap in your own photo.
import { useState } from "react";
import Link from "next/link";
import Icon from "../Icon";
import { call } from "@/lib/client";
import { placeLine } from "@/lib/place";
import { clock } from "@/lib/nightKinds";
import type { GroupPlan } from "@/lib/friends";
import type { InviteResult } from "@/lib/planInvites";
import { forServer, type Invitees } from "@/lib/textInvite";
import { TextThem, told } from "../invite/InviteOutcome";
import WhoPicker, { NOBODY, whoCount, whoLabel } from "../invite/WhoPicker";
import type { Item } from "./media";

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function nextDay(dow: number, after = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  let add = (dow - d.getDay() + 7) % 7;
  if (after) add += 7;
  d.setDate(d.getDate() + add);
  return d;
}
export function quickNights(): { label: string; date: string }[] {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  const out = [
    { label: "Tonight", date: iso(today) },
    { label: "Tomorrow", date: iso(tomorrow) },
    { label: "Friday", date: iso(nextDay(5)) },
    { label: "Saturday", date: iso(nextDay(6)) },
    { label: "Next weekend", date: iso(nextDay(6, 1)) },
  ];
  const seen = new Set<string>();
  return out.filter((x) => (seen.has(x.date) ? false : (seen.add(x.date), true)));
}
export const niceDay = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\s*\n\s*/g, "\\n");

/** A calendar file for the plan, made in the browser. With a time it's a two-hour event; without, the whole day. */
export function calendarHref(title: string, date: string, o: { time?: string; place?: string } = {}) {
  const d = date.replace(/-/g, "");
  const end = iso(new Date(new Date(`${date}T12:00:00`).getTime() + 86400000)).replace(/-/g, "");
  const stamp = (x: Date) => `${iso(x).replace(/-/g, "")}T${String(x.getHours()).padStart(2, "0")}${String(x.getMinutes()).padStart(2, "0")}00`;
  const from = o.time ? new Date(`${date}T${o.time}:00`) : null;
  const when = from ? [`DTSTART:${stamp(from)}`, `DTEND:${stamp(new Date(from.getTime() + 2 * 3600000))}`] : [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${end}`];
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lively//EN", "BEGIN:VEVENT", `UID:${d}-${Math.random().toString(36).slice(2)}@lively`, ...when, `SUMMARY:${icsText(title)}`, ...(o.place ? [`LOCATION:${icsText(o.place)}`] : []), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
}

export default function PlanIt({ item, onPlanned, onClose, backLabel = "Back to my board" }: { item: Pick<Item, "title" | "activityId" | "planDate"> & Partial<Pick<Item, "place" | "activity">>; backLabel?: string; onPlanned: (date: string) => Promise<void>; onClose: () => void }) {
  const nights = quickNights();
  const [date, setDate] = useState(item.planDate ?? "");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [who, setWho] = useState<Invitees>(NOBODY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ date: string; planId?: string; result?: InviteResult; link?: string } | null>(null);

  const timeText = time ? clock(Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))) : undefined;
  const said = done?.result ? told(done.result) : [];

  async function go() {
    if (!date) return setError("Pick a night first.");
    setBusy(true);
    setError("");
    try {
      await onPlanned(date);
      if (!whoCount(who)) return setDone({ date });
      const p = await call<GroupPlan & { result?: InviteResult }>("/api/plans", { activityId: item.activityId, title: item.title, planDate: date, timeText, note: note.trim() || undefined, who: forServer(who) });
      const link = who.phones?.length ? new URL((await call<{ url: string }>("/api/share", { kind: "plan", id: p.id })).url, window.location.origin).toString() : undefined;
      setDone({ date, planId: p.id, result: p.result, link });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack planit" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>{done ? "It's a plan" : "Make it happen"}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {done ? (
          <>
            <div className="planit-done">
              <span className="planit-day">{niceDay(done.date)}{timeText ? `, ${timeText}` : ""}</span>
              <b>{item.title}</b>
              <span className="muted small">
                {said.length ? `${said.join(" ")} You'll see when they're in.` : "It's on your board with a countdown."}
                {" "}After, your board will ask how it went, and you can add your own photo.
              </span>
            </div>
            {done.result?.failed.map((f) => <p key={f} className="error" style={{ margin: 0 }}>{f}</p>)}
            {done.link && <TextThem phones={who.phones ?? []} plan={{ title: item.title, planDate: done.date, timeText }} url={done.link} />}
            <div className="row" style={{ flexWrap: "wrap" }}>
              {done.planId && <Link href={`/plan/${done.planId}`} className={`btn ${done.link ? "" : "primary"}`}><Icon name="people" size={16} /> Open the plan</Link>}
              <a className="btn" href={calendarHref(item.title, done.date, { time, place: item.place ? placeLine(item.place) : item.activity?.address })} download={`${item.title.slice(0, 40)}.ics`}><Icon name="calendar" size={16} /> Add to calendar</a>
              {item.activityId && <Link href={`/activity/${item.activityId}`} className="btn">Details and booking</Link>}
            </div>
            <button className="btn block" onClick={onClose}>{backLabel}</button>
          </>
        ) : (
          <>
            <p className="muted small" style={{ margin: 0 }}>{item.title}</p>
            <div className="field">
              <label>When</label>
              <div className="pills">
                {nights.map((n) => (
                  <button key={n.label} className={`pill ${date === n.date ? "on" : ""}`} aria-pressed={date === n.date} onClick={() => setDate(n.date)}>{n.label}</button>
                ))}
              </div>
              <input type="date" value={date} min={iso(new Date())} onChange={(e) => setDate(e.target.value)} style={{ marginTop: 8 }} aria-label="Or pick a date" />
              {date && <span className="small muted">{niceDay(date)}</span>}
            </div>
            <div className="field"><label htmlFor="pi-t">Time (optional)</label><input id="pi-t" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
            <div className="field">
              <label>Who's coming</label>
              <WhoPicker value={who} onChange={setWho} />
            </div>
            {whoCount(who) > 0 && (
              <div className="field">
                <label htmlFor="pi-n">Note for your friends (optional)</label>
                <input id="pi-n" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Where to meet, what to bring" />
                {item.place && <span className="small muted">Your saved place stays private. Hosting at home? Add the address on the plan after this, where only friends you invite see it.</span>}
              </div>
            )}
            {error && <p className="error" style={{ margin: 0 }}>{error}</p>}
            <button className="btn primary block" disabled={busy || !date} onClick={go}>
              {busy ? "Making it a plan..." : whoCount(who) ? `Invite ${whoLabel(who)} and make it a plan` : "Make it a plan"}
            </button>
            {item.planDate && <button className="btn block" disabled={busy} onClick={async () => { setBusy(true); try { await onPlanned(""); onClose(); } catch (e) { setError((e as Error).message); setBusy(false); } }}>Take the date off</button>}
          </>
        )}
      </div>
    </div>
  );
}
