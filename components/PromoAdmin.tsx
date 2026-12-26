"use client";
import { cityToday } from "@/lib/dates";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import type { AdminPromo } from "@/lib/eventPromo";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/types";

const today = () => cityToday();
const plus = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);

/** Admin: mark partner events (labelled "Lively partner") and add the odd event hosted by Lively. */
export default function PromoAdmin({ initial }: { initial: AdminPromo }) {
  const [d, setD] = useState(initial);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [p, setP] = useState({ eventId: "", partner: "", until: plus(30) });
  const [h, setH] = useState({ title: "", startsOn: plus(7), timeText: "", venue: "", address: "", summary: "", capacity: "", city: "london", category: "community", imageUrl: "", url: "" });
  const [open, setOpen] = useState<string | null>(null);

  async function run(data: Record<string, unknown>, done?: string) {
    setErr(""); setMsg("");
    try { setD(await call<AdminPromo>("/api/admin/promo", data)); if (done) setMsg(done); return true; } catch (e) { setErr((e as Error).message); return false; }
  }

  if (!d.available) {
    return (
      <section className="panel stack">
        <h2>Partner and hosted events</h2>
        <p className="muted">Needs a quick database update. Run <code>supabase/018_growth.sql</code> once in the Supabase SQL editor.</p>
      </section>
    );
  }
  return (
    <section className="panel stack">
      <h2 style={{ margin: 0 }}>Partner and hosted events</h2>
      <p className="muted small" style={{ margin: 0 }}>
        Partner events (card shows, games, markets) are labelled &quot;Lively partner&quot;, show in a small partner row at the top of What&apos;s on (3 at most) and, on Home, only to people whose interests match. Partners see totals only.
      </p>

      <h3>Promote a partner event</h3>
      <p className="muted small" style={{ margin: 0 }}>Find the event in <Link href="/events" className="linkish">What&apos;s on</Link> (or <Link href="/events/new" className="linkish">add it</Link>), then copy its id from the address: /events/<b>id</b>.</p>
      <form className="row" onSubmit={async (e) => { e.preventDefault(); if (await run({ action: "partner", ...p }, "Partner event saved.")) setP({ eventId: "", partner: "", until: plus(30) }); }}>
        <input placeholder="Event id" value={p.eventId} onChange={(e) => setP({ ...p, eventId: e.target.value })} style={{ flex: "1 1 160px" }} aria-label="Event id" />
        <input placeholder="Partner name (e.g. Forest City Cards)" value={p.partner} onChange={(e) => setP({ ...p, partner: e.target.value })} style={{ flex: "2 1 220px" }} aria-label="Partner name" />
        <label className="small" style={{ display: "flex", alignItems: "center", gap: 6 }}>Promote until <input type="date" min={today()} value={p.until} onChange={(e) => setP({ ...p, until: e.target.value })} style={{ width: "auto" }} /></label>
        <button className="btn primary" disabled={!p.eventId || !p.partner}>Save</button>
      </form>
      {d.partners.length > 0 && (
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Event</th><th>Partner</th><th>Date</th><th>Until</th><th>Opens</th><th>Going</th><th>Interested</th><th>Shares</th><th></th></tr></thead>
            <tbody>
              {d.partners.map((x) => (
                <tr key={x.id}>
                  <td><Link href={`/events/${x.id}`} className="linkish">{x.title}</Link></td><td>{x.partner}</td><td>{x.startsOn}</td><td>{x.until ?? "Event day"}</td>
                  <td>{x.views}</td><td>{x.going}</td><td>{x.interested}</td><td>{x.shares}</td>
                  <td><button className="btn sm" onClick={() => run({ action: "partner", eventId: x.id, partner: "" })}>Stop</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">Send partners these totals as their report. They never see who.</p>
        </div>
      )}

      <h3>Hosted by Lively</h3>
      <p className="muted small" style={{ margin: 0 }}>For the occasional event Lively runs itself. Leave spots empty for no limit.</p>
      <form className="stack" style={{ gap: 8 }} onSubmit={async (e) => {
        e.preventDefault();
        if (await run({ action: "host", ...h, capacity: h.capacity ? Number(h.capacity) : null }, "Hosted event added to What's on.")) setH({ ...h, title: "", summary: "", venue: "", address: "", imageUrl: "", url: "" });
      }}>
        <div className="row">
          <input placeholder="Title" value={h.title} onChange={(e) => setH({ ...h, title: e.target.value })} style={{ flex: "2 1 220px" }} aria-label="Title" />
          <input type="date" min={today()} value={h.startsOn} onChange={(e) => setH({ ...h, startsOn: e.target.value })} style={{ width: "auto" }} aria-label="Date" />
          <input placeholder="Time (7 pm)" value={h.timeText} onChange={(e) => setH({ ...h, timeText: e.target.value })} style={{ flex: "1 1 100px" }} aria-label="Time" />
        </div>
        <div className="row">
          <input placeholder="Venue" value={h.venue} onChange={(e) => setH({ ...h, venue: e.target.value })} style={{ flex: "1 1 180px" }} aria-label="Venue" />
          <input placeholder="Address" value={h.address} onChange={(e) => setH({ ...h, address: e.target.value })} style={{ flex: "1 1 180px" }} aria-label="Address" />
          <select value={h.city} onChange={(e) => setH({ ...h, city: e.target.value })} style={{ width: "auto" }} aria-label="City"><option value="london">London</option><option value="toronto">Toronto</option></select>
          <select value={h.category} onChange={(e) => setH({ ...h, category: e.target.value })} style={{ width: "auto" }} aria-label="Category">{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select>
          <input placeholder="Spots" inputMode="numeric" value={h.capacity} onChange={(e) => setH({ ...h, capacity: e.target.value.replace(/\D/g, "") })} style={{ width: 90 }} aria-label="Spots" />
        </div>
        <textarea placeholder="What it is, who it's for, what to bring" value={h.summary} onChange={(e) => setH({ ...h, summary: e.target.value })} aria-label="Description" />
        <div className="row">
          <input placeholder="Photo link (https://...)" value={h.imageUrl} onChange={(e) => setH({ ...h, imageUrl: e.target.value })} style={{ flex: "1 1 200px" }} aria-label="Photo link" />
          <input placeholder="Info or tickets link (optional)" value={h.url} onChange={(e) => setH({ ...h, url: e.target.value })} style={{ flex: "1 1 200px" }} aria-label="Info link" />
          <button className="btn primary" disabled={!h.title || !h.venue}>Add hosted event</button>
        </div>
      </form>
      {d.hosted.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          {d.hosted.map((x) => (
            <div key={x.id} className="promo-row">
              <div className="row between">
                <span><Link href={`/events/${x.id}`} className="linkish">{x.title}</Link> <span className="muted small">· {x.startsOn}{x.timeText ? `, ${x.timeText}` : ""} · {x.venue}{x.hidden ? " · Hidden" : ""}</span></span>
                <span className="small"><b>{x.going}</b>{x.capacity ? ` / ${x.capacity}` : ""} going · {x.interested} interested</span>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn sm" onClick={() => setOpen(open === x.id ? null : x.id)}>{open === x.id ? "Hide list" : "Who's coming"}</button>
                <button className="btn sm" onClick={() => run({ action: "repeat", eventId: x.id }, "Repeated a week later.")}>Repeat next week</button>
                <button className="btn sm" onClick={() => run({ action: "hosted", eventId: x.id, hidden: !x.hidden })}>{x.hidden ? "Show" : "Hide"}</button>
              </div>
              {open === x.id && (x.people.length === 0 ? <p className="muted small">Nobody yet.</p> : (
                <ul className="plain-list">{x.people.map((m) => <li key={m.username + m.state}>{m.name} {m.username && <span className="muted small">@{m.username}</span>} <span className="muted small">· {m.state}</span></li>)}</ul>
              ))}
            </div>
          ))}
        </div>
      )}
      {msg && <p className="notice small" style={{ margin: 0 }}>{msg}</p>}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
    </section>
  );
}
