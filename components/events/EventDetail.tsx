"use client";
import PhotoCredit from "../PhotoCredit";
import SafetyNote from "../SafetyNote";
import { sourceLine } from "@/lib/eventSource";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { CityEventView, EventNote, NoteKind } from "@/lib/cityEvents";
import { CATEGORY_LABELS } from "@/lib/types";
import type { EventPhoto } from "@/lib/eventPhoto";
import { dateLabel, factualDescription, icsFor, KIND_LABEL, longDateLabel, SOURCE_LABEL } from "./format";
import { DISCLOSURE, outHref, outRel } from "@/lib/affiliate";
import type { Profile } from "@/lib/types";
import Avatar from "../Avatar";

type Going = { people: Profile[]; myVisibility: "friends" | "public" | "private" | null };

const NOTE_KINDS: { id: NoteKind; label: string; hint: string }[] = [
  { id: "tip", label: "Tip", hint: "Parking, best seats, what to bring..." },
  { id: "meetup", label: "Go together", hint: "Going solo? Say when and where to meet up." },
  { id: "deal", label: "Deal", hint: "A discount code, happy hour or student price." },
  { id: "link", label: "Link", hint: "Tickets, a playlist, the lineup..." },
];

type Related = { e: CityEventView; photo: EventPhoto };

export default function EventDetail({ initial, photo, related, sameVenue, notes: initialNotes, isMine, isAdmin, referral = false, going: initialGoing, extra }: { extra?: React.ReactNode; going?: Going; referral?: boolean; initial: CityEventView; photo: EventPhoto; related: Related[]; sameVenue: boolean; notes: EventNote[]; isMine: boolean; isAdmin: boolean }) {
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
  const [going, setGoing] = useState<Going>(initialGoing ?? { people: [], myVisibility: null });

  async function rsvp(state: "going" | "interested") {
    setErr("");
    try {
      setE(await call<CityEventView>(`/api/city-events/${e.id}/rsvp`, { state: e.myRsvp === state ? null : state }));
      setGoing(await fetch(`/api/city-events/${e.id}/going`).then((r) => r.json()));
    } catch (x) { setErr((x as Error).message); }
  }
  async function setVisibility(visibility: string) {
    try { setGoing(await call<Going>(`/api/city-events/${e.id}/going`, { visibility })); } catch (x) { setErr((x as Error).message); }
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
  async function removePhoto() {
    if (!window.confirm("Remove this photo for good? The event keeps a free one instead.")) return;
    await call("/api/admin/city-events", { action: "photo", eventId: e.id });
    setE({ ...e, imageUrl: undefined, imageCredit: undefined });
    router.refresh();
  }
  function addToCalendar() {
    const blob = new Blob([icsFor(e, cityFull)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${e.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "event"}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  const about = e.summary?.trim() || factualDescription(e, cityFull);
  const mapUrl = e.address || e.venue ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.address ?? e.venue}, ${cityFull}`)}` : undefined;

  return (
    <article className="panel stack ev-detail">
      <div className="ev-hero">
        <img src={photo.src} alt={e.title} />
        {photo.credit && <PhotoCredit {...photo.credit} page={`/events/${e.id}`} />}
      </div>
      <span className="muted small">
        {CATEGORY_LABELS[e.category]} · {KIND_LABEL[e.kind]}{e.source === "member" && ` · ${SOURCE_LABEL.member}`}
        {e.author && <> by <Link prefetch={false} href={`/u/${e.author.username}`}>@{e.author.username}</Link></>}
        {e.status === "hidden" && " · Hidden"}
      </span>
      {(e.partner || e.hosted) && (
        <div className="row" style={{ gap: 6 }}>
          {e.partner && (e.partnerPaid
            ? <span className="promo-tag" title="The organizer paid Lively to promote this event">Sponsored · {e.partner}</span>
            : <span className="promo-tag" title="Lively promotes this partner's event">Lively partner · {e.partner}</span>)}
          {e.hosted && <span className="promo-tag hosted">Hosted by Lively</span>}
        </div>
      )}
      <h1 className="ev-title">{e.title}</h1>
      <div className="ev-cta">
        <button className={`btn ${e.myRsvp === "going" ? "dark" : "primary"}`} aria-pressed={e.myRsvp === "going"} onClick={() => rsvp("going")}>{e.myRsvp === "going" ? "You're going" : "I'm going"}</button>
        <button className={`btn ${e.myRsvp === "interested" ? "dark" : ""}`} aria-pressed={e.myRsvp === "interested"} onClick={() => rsvp("interested")}>{e.myRsvp === "interested" ? "Interested" : "Maybe"}</button>
        {e.url && <a className="btn" href={outHref(e.url, { src: "event" })} target="_blank" rel={outRel(e.url)}>Tickets & info</a>}
      </div>
      {e.myRsvp === "going" && going.myVisibility && (
        <div className="going-mine">
          <b>You're going</b>
          <select aria-label="Who can see you're going" value={going.myVisibility} onChange={(x) => setVisibility(x.target.value)}>
            <option value="friends">Visible to: Friends</option>
            <option value="public">Visible to: Everyone</option>
            <option value="private">Visible to: Only me</option>
          </select>
        </div>
      )}
      {going.people.length > 0 && (
        <div className="going-people">
          {going.people.slice(0, 8).map((p) => (
            <Link prefetch={false} key={p.id} href={`/u/${p.username}`} className="going-person"><Avatar p={p} size={28} /><span className="small"><b>{p.username}</b></span></Link>
          ))}
          {going.people.length > 8 && <span className="muted small">and {going.people.length - 8} more you know</span>}
        </div>
      )}
      <dl className="ev-facts">
        <div><dt>When</dt><dd>{longDateLabel(e.startsOn, e.endsOn)}{e.timeText && <><br />{e.timeText}</>}</dd></div>
        {e.venue && <div><dt>Where</dt><dd>{e.venue}{e.address && <><br /><span className="muted">{e.address}, {cityFull}</span></>}</dd></div>}
        <div><dt>Price</dt><dd>{e.priceText || <span className="muted">{e.url ? (e.source === "member" ? "See the event link" : "See the official page") : e.source === "member" ? "Ask the organizer" : "Not listed yet. Check with the venue"}</span>}</dd></div>
      </dl>
      <p className="ev-about">{about}</p>

      <div className="row">
        {mapUrl && <a className="btn sm" href={outHref(mapUrl, { src: "event" })} target="_blank" rel={outRel(mapUrl)}>Directions</a>}
        <button className="btn sm" onClick={addToCalendar}>Add to calendar</button>
        {e.activityId && <Link prefetch={false} className="btn sm" href={`/activity/${e.activityId}`}>About the place</Link>}
      </div>
      {extra}
      {referral && <p className="muted small" style={{ margin: 0 }}>{DISCLOSURE}</p>}
      <p className="muted small" style={{ margin: 0 }}>
        {(e.going > 0 || e.interested > 0 || (e.hosted && e.capacity)) && <>{e.going} going{e.hosted && e.capacity ? ` of ${e.capacity} spots` : ""} · {e.interested} interested. </>}
        {e.source !== "member" ? `Dates and lineups can change, so check ${e.url ? "the official page" : "with the venue"} before you go.${e.verification ? ` ${sourceLine(e.verification)}` : ""}` : "Check the details with the organizer."}
      </p>
      <SafetyNote title={e.title} category={e.category === "movement" ? "other" : e.category} tags={e.tags} />
      {err && <p className="error">{err}</p>}

      {related.length > 0 && <>
        <h2 className="section-title" style={{ margin: "18px 0 4px" }}>{sameVenue ? `More at ${e.venue.split(/[(,]/)[0].trim()}` : "More like this"}</h2>
        <div className="ev-related">
          {related.map(({ e: r, photo: p }) => (
            <Link prefetch={false} key={r.id} href={`/events/${r.id}`} className="ev-rel">
              <img src={p.src} alt="" loading="lazy" />
              <b>{r.title}</b>
              <span className="muted small">{dateLabel(r.startsOn, r.endsOn)}{r.venue && ` · ${r.venue}`}</span>
            </Link>
          ))}
        </div>
      </>}

      <h2 className="section-title" style={{ margin: "18px 0 4px" }}>From members</h2>
      {notes.length === 0 && <p className="muted small">No tips yet. Add a tip, a deal, or find people to go with.</p>}
      {notes.map((n) => (
        <div key={n.id} className="ev-note">
          <div className="ev-note-kind">{NOTE_KINDS.find((k) => k.id === n.kind)?.label} · <Link prefetch={false} href={`/u/${n.author.username}`}>@{n.author.username}</Link></div>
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
        {isMine && <Link prefetch={false} className="btn sm" href={`/events/new?edit=${e.id}`}>Edit my event</Link>}
        {isMine && <button className="btn sm danger" onClick={remove}>Delete my event</button>}
        {isAdmin && <button className="btn sm" onClick={hide}>{e.status === "hidden" ? "Unhide" : "Hide (admin)"}</button>}
        {isAdmin && e.imageCredit && <button className="btn sm" onClick={removePhoto}>Remove photo (admin)</button>}
        {!isMine && <button className="btn sm" onClick={() => report()} disabled={reported}>{reported ? "Reported. Thanks" : "Report this listing"}</button>}
      </div>
    </article>
  );
}
