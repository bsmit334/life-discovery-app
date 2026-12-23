"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call } from "@/lib/client";
import { cityToday } from "@/lib/dates";
import { smallPhoto } from "@/lib/photoSize";
import { LIMITS } from "@/lib/tripPlan";
import RangePick from "../RangePick";
import Stepper from "./Stepper";

export const BUDGETS = [{ v: "", l: "No budget yet" }, { v: "0-300", l: "Under $300" }, { v: "300-1000", l: "$300 to $1,000" }, { v: "1000-2000", l: "$1,000 to $2,000" }, { v: "2000+", l: "$2,000 or more" }] as const;

/** A few choices before a trip starts. Everything here can be skipped and changed later. */
export default function TripStart({ from }: { from: { id: string; title: string; place: string; days: number; /** Whether we have a plan for each day, or only ideas. */ planned: boolean; photo?: string; costText: string } | null }) {
  const router = useRouter();
  const [place, setPlace] = useState("");
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [days, setDays] = useState(from?.days ?? 3);
  const [people, setPeople] = useState(1);
  const [budget, setBudget] = useState("");
  const [blank, setBlank] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // Until the page is ready, a tap would reload it and lose which trip this is.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const t = await call<{ id: string }>("/api/trips", { ...(from ? { activityId: from.id, blank } : { place, title }), startDate, days, people, budget });
      router.replace(`/trip/${t.id}`);
    } catch (x) {
      setErr((x as Error).message);
      setBusy(false);
    }
  }
  return (
    <form className="tp-start" onSubmit={start}>
      {from?.photo && <div className="tp-cover small" style={{ backgroundImage: `url("${smallPhoto(from.photo, 900)}")` }} />}
      <h1>{from ? from.title : "Plan your own trip"}</h1>
      <p className="muted" style={{ marginTop: 0 }}>{from ? [from.place, from.costText].filter(Boolean).join(" · ") + "." : "A cottage weekend, a road trip, a visit to a friend. Anywhere at all."} You can change all of this later.</p>
      {!from && (
        <>
          <div className="field"><label htmlFor="tp-place">Where are you going?</label><input id="tp-place" value={place} maxLength={100} required={!title.trim()} placeholder="Montreal, Quebec" onChange={(e) => setPlace(e.target.value)} /></div>
          <div className="field"><label htmlFor="tp-title">Name it (optional)</label><input id="tp-title" value={title} maxLength={100} placeholder="Reading week escape" onChange={(e) => setTitle(e.target.value)} /></div>
        </>
      )}
      <div className="field"><label htmlFor="tp-date">First day (optional)</label><input id="tp-date" type="date" value={startDate} min={cityToday()} onChange={(e) => setStartDate(e.target.value)} /></div>
      <Stepper label="Days" value={days} min={1} max={LIMITS.days} onChange={setDays} />
      <Stepper label="People" value={people} min={1} max={LIMITS.people} onChange={setPeople} />
      <RangePick label="Budget for each person" unit="$" presets={BUDGETS} value={budget} onChange={setBudget} />
      {from && (
        <div className="tp-choice" role="group" aria-label="How to start">
          <button type="button" className={!blank ? "on" : ""} aria-pressed={!blank} onClick={() => setBlank(false)}><b>{from.planned ? "Start with our plan" : "Start with our ideas"}</b><span className="small">{from.planned ? "Then move, swap or remove anything" : "Put them on any day you like"}</span></button>
          <button type="button" className={blank ? "on" : ""} aria-pressed={blank} onClick={() => setBlank(true)}><b>Start empty</b><span className="small">Build every day yourself</span></button>
        </div>
      )}
      {from?.planned && !blank && days < from.days && <p className="muted small">Our plan is {from.days} days. What doesn't fit in {days} goes to your ideas, so you can pick what to keep.</p>}
      {from && <p className="muted small" style={{ margin: "12px 0" }}>This also saves it to your Life Board{startDate ? ", with your first day" : ""}.</p>}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="btn primary block" disabled={busy || !ready}>{busy ? "Setting it up..." : "Start planning"}</button>
    </form>
  );
}
