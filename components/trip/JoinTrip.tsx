"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { niceDay } from "./words";

export default function JoinTrip({ id, code, trip }: { id: string; code: string; trip: { title: string; place: string; startDate?: string; days: number; from: string } }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function join() {
    setBusy(true);
    try {
      await call(`/api/trips/${id}`, { do: "join", code }, "PATCH");
      window.location.assign(`/trip/${id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="panel center stack" style={{ marginTop: 16 }}>
      <p className="muted" style={{ margin: 0 }}>{trip.from} wants to plan a trip with you</p>
      <h1 style={{ margin: 0 }}>{trip.title}</h1>
      <p className="muted">{[trip.place, trip.startDate ? `Starts ${niceDay(trip.startDate)}` : "No dates yet", `${trip.days} day${trip.days === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</p>
      <button className="btn primary" disabled={busy} onClick={join}>{busy ? "Joining..." : "Join the trip"}</button>
      <p className="muted small">You'll be able to see and change the plan. The others on the trip will see your name.</p>
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
