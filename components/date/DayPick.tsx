"use client";
import { fromTimeInput, toTimeInput } from "@/lib/nightKinds";
import { MAX_DAYS_OFFERED } from "@/lib/dateKinds";
import Icon from "../Icon";

export const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });

/** The days and rough time you could do. */
export default function DayPick({ today, nights, days, setDays, time, setTime }: {
  today: string; nights: { date: string; label: string }[]; days: string[]; setDays: (d: string[]) => void; time: string; setTime: (t: string) => void;
}) {
  const toggle = (d: string) => setDays(days.includes(d) ? days.filter((x) => x !== d) : days.length >= MAX_DAYS_OFFERED ? days : [...days, d].sort());
  // "Tonight" suits a night out. A date can be a morning coffee.
  const name = (n: { date: string; label: string }) => (n.date === today ? "Today" : n.label);
  return (
    <>
      <div className="night-chips">
        {nights.map((n) => <button type="button" key={n.date} className={`pill ${days.includes(n.date) ? "on" : ""}`} aria-pressed={days.includes(n.date)} onClick={() => toggle(n.date)}>{name(n)}</button>)}
        {days.filter((d) => !nights.some((n) => n.date === d)).map((d) => <button type="button" key={d} className="pill on" aria-pressed onClick={() => toggle(d)}>{shortDay(d)}</button>)}
        <label className="pill night-date">
          <Icon name="calendar" size={16} /> Later
          <input type="date" min={today} value="" aria-label="Pick a later day" onChange={(e) => e.target.value && toggle(e.target.value)} />
        </label>
      </div>
      <div style={{ marginTop: 14, maxWidth: 220 }}>
        <label htmlFor="date-time">Around what time? (optional)</label>
        <input id="date-time" type="time" value={toTimeInput(time)} onChange={(e) => setTime(fromTimeInput(e.target.value))} />
      </div>
    </>
  );
}
