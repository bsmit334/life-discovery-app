"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { CityEvent } from "@/lib/cityEvents";
import OnePhoto from "../OnePhoto";
import PlaceField from "../PlaceField";
import { NO_PLACE, type OwnPlace } from "@/lib/place";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/types";

export default function EventForm({ today, uploads, editing }: { today: string; uploads: boolean; /** The event being changed, or nothing for a new one. */ editing?: CityEvent }) {
  const router = useRouter();
  const [f, setF] = useState({
    kind: (editing?.kind ?? "event") as string, title: editing?.title ?? "", summary: editing?.summary ?? "", category: (editing?.category ?? "") as string, startsOn: editing?.startsOn ?? today, endsOn: editing?.endsOn ?? "",
    timeText: editing?.timeText ?? "", url: editing?.url ?? "", priceText: editing?.priceText ?? "",
  });
  const [online, setOnline] = useState(/^online$/i.test(editing?.venue ?? ""));
  const [place, setPlace] = useState<OwnPlace>(editing && !/^online$/i.test(editing.venue) ? { name: editing.venue, address: editing.address ?? "", unit: "", activityId: editing.activityId } : NO_PLACE);
  const [photo, setPhoto] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const ev = await call<CityEvent>(editing ? `/api/city-events/${editing.id}` : "/api/city-events", {
        ...f, endsOn: f.endsOn || undefined, category: f.category || undefined, photoPath: photo,
        ...(online ? { venue: "Online" } : { venue: place.name, address: place.address, unit: place.unit, activityId: place.activityId }),
      }, editing ? "PATCH" : "POST");
      router.push(`/events/${ev.id}`);
      router.refresh();
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="panel stack">
      <h1 style={{ fontSize: 28, margin: 0 }}>{editing ? "Edit your event" : "Post to What's on"}</h1>
      <p className="muted small" style={{ margin: 0 }}>{editing ? "People who said they're going hear about a new day, time or place." : <>Your post goes live right away and shows your username. Anyone can report a post, and posts that break the rules are removed.</>}</p>
      <div className="tabs">
        {[["event", "Event"], ["promotion", "Promotion or deal"], ["class", "Class or workshop"]].map(([k, l]) => (
          <button type="button" key={k} className={f.kind === k ? "on" : ""} onClick={() => setF({ ...f, kind: k })}>{l}</button>
        ))}
      </div>
      <div className="field"><label htmlFor="t">Title</label><input id="t" value={f.title} onChange={set("title")} maxLength={120} required placeholder={f.kind === "promotion" ? "e.g. 2-for-1 wings every Tuesday" : "e.g. Beginner pottery night"} /></div>
      <div className="field"><label htmlFor="s">Details</label><textarea id="s" value={f.summary} onChange={set("summary")} maxLength={2000} placeholder="What is it, who is it for, what should people bring?" /></div>
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="field" style={{ flex: 1, minWidth: 150 }}><label htmlFor="d1">{f.kind === "promotion" ? "Starts" : "Date"}</label><input id="d1" type="date" min={editing && editing.startsOn < today ? editing.startsOn : today} value={f.startsOn} onChange={set("startsOn")} required /></div>
        <div className="field" style={{ flex: 1, minWidth: 150, marginTop: 0 }}><label htmlFor="d2">Ends (optional)</label><input id="d2" type="date" min={f.startsOn} value={f.endsOn} onChange={set("endsOn")} /></div>
        <div className="field" style={{ flex: 1, minWidth: 150, marginTop: 0 }}><label htmlFor="tm">Time (optional)</label><input id="tm" value={f.timeText} onChange={set("timeText")} placeholder="7 p.m." maxLength={80} /></div>
      </div>
      <label className="tick"><input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} /> It's online</label>
      {!online && <PlaceField label="Where" required unit={!editing} value={place} onChange={setPlace} placeholder="A venue, a park, anywhere" note="Everyone can see this. If it's at someone's home, put the area here and send the address to people who are coming." />}
      {uploads && <OnePhoto current={editing?.imageUrl} label="Photo (optional, one you're allowed to use)" onChange={setPhoto} onBusy={setUploading} onError={setErr} />}
      <div className="row" style={{ alignItems: "flex-start" }}>
        <div className="field" style={{ flex: 2, minWidth: 200 }}><label htmlFor="u">Link for tickets or info (optional)</label><input id="u" value={f.url} onChange={set("url")} placeholder="https://" /></div>
        <div className="field" style={{ flex: 1, minWidth: 120, marginTop: 0 }}><label htmlFor="pr">Price (optional)</label><input id="pr" value={f.priceText} onChange={set("priceText")} placeholder="Free, $10..." maxLength={60} /></div>
      </div>
      <div className="field"><label htmlFor="c">Type</label>
        <select id="c" value={f.category} onChange={set("category")}><option value="">Pick for me</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select>
      </div>
      {err && <p className="error">{err}</p>}
      <button className="btn primary block" disabled={busy || uploading}>{editing ? (busy ? "Saving…" : "Save changes") : busy ? "Posting…" : "Post it"}</button>
    </form>
  );
}
