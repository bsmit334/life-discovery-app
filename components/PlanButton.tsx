"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { BoardItem } from "@/lib/types";

const daysUntil = (date: string) => Math.ceil((new Date(date + "T12:00:00").getTime() - Date.now()) / 86400000);

/** "Plan it": pick a date, the idea goes on your board as Planning, and we count it down. */
export default function PlanButton({ activityId, planDate: initial, label = "📅 Plan a date" }: { activityId: string; planDate?: string; label?: string }) {
  const [planDate, setPlanDate] = useState(initial);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [err, setErr] = useState("");
  async function save() {
    if (!date) return setErr("Pick a date");
    try {
      const item = await call<BoardItem>("/api/board", { activityId, state: "planning" });
      await call(`/api/board/${item.id}`, { planDate: date }, "PATCH");
      setPlanDate(date);
      setOpen(false);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  if (planDate && !open) {
    const n = daysUntil(planDate);
    return (
      <div className="plan-countdown">
        <b>{n > 0 ? `${n} day${n === 1 ? "" : "s"} to go` : n === 0 ? "It's today!" : "Did you do it?"}</b>
        <span className="muted small">Planned for {new Date(planDate + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span>
        <button className="linkish small" onClick={() => setOpen(true)}>Change</button>
      </div>
    );
  }
  return open ? (
    <div className="plan-box">
      <input type="date" value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => { setDate(e.target.value); setErr(""); }} aria-label="Date" />
      <button className="btn primary sm" onClick={save}>Set date</button>
      <button className="btn sm" onClick={() => setOpen(false)}>Cancel</button>
      {err && <span className="small" style={{ color: "var(--accent)" }}>{err}</span>}
    </div>
  ) : (
    <button className="btn" onClick={() => setOpen(true)}>{label}</button>
  );
}
