"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { CityEvent } from "@/lib/cityEvents";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/types";

export default function EventForm({ today, places }: { today: string; places: { id: string; title: string }[] }) {
  const router = useRouter();
  const [f, setF] = useState({ kind: "event", title: "", summary: "", category: "", startsOn: today, endsOn: "", timeText: "", venue: "", address: "", url: "", priceText: "", activityId: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const ev = await call<CityEvent>("/api/city-events", { ...f, endsOn: f.endsOn || undefined, category: f.category || undefined, activityId: f.activityId || undefined });
      router.push(`/events/${ev.id}`);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="panel stack">
      <h1 style={{ fontSize: 28, margin: 0 }}>Post to What's on</h1>
      <p className="muted small" style={{ margin: 0 }}>Your post goes live right away and shows your username. Anyone can report a post, and posts that break the rules are removed.</p>
      <div className="tabs">
        {[["event", "Event"], ["promotion", "Promotion or deal"], ["class", "Class or workshop"]].map(([k, l]) => (
          <button type="button" key={k} className={f.kind === k ? "on" : ""} onClick={() => setF({ ...f, kind: k })}>{l}</button>
        ))}
      </div>
      <div className="field"><label htmlFor="t">Title</label><input id="t" value={f.title} onChange={set("title")} maxLength={120} required placeholder={f.kind === "promotion" ? "e.g. 2-for-1 wings every Tuesday" : "e.g. Beginner pottery night"} /></div>
      <div className="field"><label htmlFor="s">Details</label><textarea id="s" value={f.summary} onChange={set("summary")} maxLength={2000} placeholder="What is it, who is it for, what should people bring?" /></div>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="field" style={{ flex: 1, minWidth: 150 }}><label htmlFor="d1">{f.kind === "promotion" ? "Starts" : "Date"}</label><input id="d1" type="date" min={today} value={f.startsOn} onChange={set("startsOn")} required /></div>
        <div className="field" style={{ flex: 1, minWidth: 150, marginTop: 0 }}><label htmlFor="d2">Ends (optional)</label><input id="d2" type="date" min={f.startsOn} value={f.endsOn} onChange={set("endsOn")} /></div>
        <div className="field" style={{ flex: 1, minWidth: 150, marginTop: 0 }}><label htmlFor="tm">Time (optional)</label><input id="tm" value={f.timeText} onChange={set("timeText")} placeholder="7 p.m." maxLength={80} /></div>
      </div>
      <div className="field"><label htmlFor="v">Venue</label><input id="v" value={f.venue} onChange={set("venue")} required maxLength={120} placeholder="Venue name, or Online" /></div>
      <div className="field"><label htmlFor="a">Address (optional)</label><input id="a" value={f.address} onChange={set("address")} maxLength={160} /></div>
      {places.length > 0 && (
        <div className="field"><label htmlFor="p">Link to a place in the app (optional)</label>
          <select id="p" value={f.activityId} onChange={set("activityId")}><option value="">None</option>{places.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
        </div>
      )}
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="field" style={{ flex: 2, minWidth: 200 }}><label htmlFor="u">Link for tickets or info (optional)</label><input id="u" value={f.url} onChange={set("url")} placeholder="https://" /></div>
        <div className="field" style={{ flex: 1, minWidth: 120, marginTop: 0 }}><label htmlFor="pr">Price (optional)</label><input id="pr" value={f.priceText} onChange={set("priceText")} placeholder="Free, $10..." maxLength={60} /></div>
      </div>
      <div className="field"><label htmlFor="c">Type</label>
        <select id="c" value={f.category} onChange={set("category")}><option value="">Pick for me</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select>
      </div>
      {err && <p className="error">{err}</p>}
      <button className="btn primary block" disabled={busy}>{busy ? "Posting…" : "Post it"}</button>
    </form>
  );
}
