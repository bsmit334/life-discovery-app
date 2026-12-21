"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { CityEventView, EventNote, NoteKind } from "@/lib/cityEvents";
import { CATEGORY_LABELS } from "@/lib/types";
import { dateLabel, KIND_LABEL, SOURCE_LABEL } from "./format";

const NOTE_KINDS: { id: NoteKind; label: string; hint: string }[] = [
  { id: "tip", label: "Tip", hint: "Parking, best seats, what to bring..." },
  { id: "meetup", label: "Go together", hint: "Going solo? Say when and where to meet up." },
  { id: "deal", label: "Deal", hint: "A discount code, happy hour or student price." },
  { id: "link", label: "Link", hint: "Tickets, a playlist, the lineup..." },
];

export default function EventDetail({ initial, notes: initialNotes, isMine, isAdmin }: { initial: CityEventView; notes: EventNote[]; isMine: boolean; isAdmin: boolean }) {
  const cityFull = initial.id.startsWith("tor_") ? "Toronto, ON" : "London, ON";
  const router = useRouter();
  const [e, setE] = useState(initial);
  const [notes, setNotes] = useState(initialNotes);
  const [kind, setKind] = useState<NoteKind>("tip");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);

  async function rsvp(state: "going" | "interested") {
    setErr("");
    try { setE(await call<CityEventView>(`/api/city-events/${e.id}/rsvp`, { state: e.myRsvp === state ? null : state })); } catch (x) { setErr((x as Error).message); }
  }
  async function addNote(ev: React.FormEvent) {
    ev.preventDefault();
    setBusy(true); setErr("");
    try { setNotes(await call<EventNote[]>(`/api/city-events/${e.id}/notes`, { kind, text, url: kind === "link" || kind === "deal" ? url : undefined })); setText(""); setUrl(""); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  }
  async function removeNote(id: string) {
    setNotes(await call<EventNote[]>(`/api/city-events/${e.id}/notes`, { delete: id }));
  }
  async function report(noteId?: string) {
    const reason = window.prompt(noteId ? "What's wrong with this note?" : "What's wrong with this listing? (wrong date, spam, unsafe...)");
    if (reason === null) return;
    await call(`/api/city-events/${e.id}/report`, { reason, noteId });
    setReported(true);
  }
  async function remove() {
    if (!window.confirm("Delete your event? This can't be undone.")) return;
    await call(`/api/city-events/${e.id}`, undefined, "DELETE");
    router.push("/events");
  }
  async function hide() {
    await call("/api/admin/city-events", { action: "status", eventId: e.id, status: e.status === "hidden" ? "published" : "hidden" });
    setE({ ...e, status: e.status === "hidden" ? "published" : "hidden" });
  }
  const mapUrl = e.address || e.venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.address ?? e.venue}, ${cityFull}`)}` : undefined;

  return (
    <article className="panel stack">
      <span className="muted small">
        {CATEGORY_LABELS[e.category]} · {KIND_LABEL[e.kind]} · {SOURCE_LABEL[e.source]}
        {e.author && <> by <Link href={`/u/${e.author.username}`}>@{e.author.username}</Link></>}
        {e.status === "hidden" && " · Hidden"}
      </span>
      <h1 style={{ fontSize: 30, margin: 0 }}>{e.title}</h1>
      <div className="facts">
        <span className="fact">{dateLabel(e.startsOn, e.endsOn)}</span>
        {e.timeText && <span className="fact">{e.timeText}</span>}
        {e.venue && <span className="fact">{e.venue}</span>}
        {e.priceText && <span className="fact">{e.priceText}</span>}
      </div>
      {e.imageUrl && <img src={e.imageUrl} alt="" style={{ width: "100%", borderRadius: 16, maxHeight: 360, objectFit: "cover" }} />}
      {e.summary && <p style={{ whiteSpace: "pre-wrap" }}>{e.summary}</p>}
      {e.address && <p className="muted small" style={{ margin: 0 }}>{e.address}</p>}
      <div className="row">
        <button className={`btn ${e.myRsvp === "going" ? "dark" : "primary"}`} onClick={() => rsvp("going")}>{e.myRsvp === "going" ? "You're going" : "I'm going"}</button>
        <button className={`btn ${e.myRsvp === "interested" ? "dark" : ""}`} onClick={() => rsvp("interested")}>{e.myRsvp === "interested" ? "Interested" : "Maybe"}</button>
        {e.url && <a className="btn" href={e.url} target="_blank" rel="noopener noreferrer">Tickets & info</a>}
        {mapUrl && <a className="btn" href={mapUrl} target="_blank" rel="noopener noreferrer">Directions</a>}
        {e.activityId && <Link className="btn" href={`/activity/${e.activityId}`}>About the place</Link>}
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        {e.going} going · {e.interested} interested.{" "}
        {e.source !== "member" ? `${e.verification}. Dates and lineups can change, so check the official page before you go.` : "Posted by a member: check the details with the organizer."}
      </p>
      {err && <p className="error">{err}</p>}

      <h2 className="section-title" style={{ margin: "18px 0 4px" }}>From members</h2>
      {notes.length === 0 && <p className="muted small">No tips yet. Add a tip, a deal, or find people to go with.</p>}
      {notes.map((n) => (
        <div key={n.id} className="ev-note">
          <div className="ev-note-kind">{NOTE_KINDS.find((k) => k.id === n.kind)?.label} · <Link href={`/u/${n.author.username}`}>@{n.author.username}</Link></div>
          <p style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>{n.text}</p>
          {n.url && <a className="small" href={n.url} target="_blank" rel="noopener noreferrer nofollow">{n.url}</a>}
          <div className="row" style={{ marginTop: 6 }}>
            {(n.mine || isAdmin) && <button className="btn sm" onClick={() => removeNote(n.id)}>Delete</button>}
            {!n.mine && <button className="btn sm" onClick={() => report(n.id)}>Report</button>}
          </div>
        </div>
      ))}
      <form onSubmit={addNote} className="stack" style={{ marginTop: 8 }}>
        <div className="row">{NOTE_KINDS.map((k) => <button type="button" key={k.id} className={`chip ${kind === k.id ? "on" : ""}`} onClick={() => setKind(k.id)}>{k.label}</button>)}</div>
        <textarea value={text} onChange={(x) => setText(x.target.value)} placeholder={NOTE_KINDS.find((k) => k.id === kind)?.hint} maxLength={500} aria-label="Your note" />
        {(kind === "link" || kind === "deal") && <input value={url} onChange={(x) => setUrl(x.target.value)} placeholder="https://... (optional)" aria-label="Link" />}
        <button className="btn primary" disabled={busy || text.trim().length < 2}>{busy ? "Adding…" : "Add to this event"}</button>
      </form>

      <div className="row" style={{ marginTop: 12 }}>
        {isMine && <button className="btn sm danger" onClick={remove}>Delete my event</button>}
        {isAdmin && <button className="btn sm" onClick={hide}>{e.status === "hidden" ? "Unhide" : "Hide (admin)"}</button>}
        {!isMine && <button className="btn sm" onClick={() => report()} disabled={reported}>{reported ? "Reported. Thanks" : "Report this listing"}</button>}
      </div>
    </article>
  );
}
