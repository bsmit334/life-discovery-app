"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import type { AdminEvents } from "@/lib/cityEvents";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/types";

const KIND_HELP: Record<string, string> = {
  ics: "Calendar feed (.ics or webcal link) an organization publishes",
  rss: "News or deals feed (RSS/Atom); items show as promotions for 30 days",
  eventbrite: "An organizer's Eventbrite events (put the organizer ID in the address box; needs EVENTBRITE_TOKEN)",
  jsonld: "An organization's own events page that publishes schema.org event data (only read if its robots.txt allows)",
  ticketmaster: "Ticketmaster events near London (needs TICKETMASTER_API_KEY)",
};

export default function EventsAdmin({ initial }: { initial: AdminEvents | null }) {
  const [d, setD] = useState(initial);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [src, setSrc] = useState({ name: "", kind: "ics", url: "", category: "", city: "london" });
  if (!d) return <div className="panel"><h2>What's on</h2><p className="muted">The What's on tables aren't in the database yet. Run supabase/006_city_events.sql in Supabase.</p></div>;

  async function run(label: string, payload: Record<string, unknown>) {
    setBusy(label); setMsg("");
    try {
      const out = await call<AdminEvents & { results?: { name: string; status: string; added: number; updated: number }[] }>("/api/admin/city-events", payload);
      setD(out);
      if (out.results) setMsg(out.results.map((r) => `${r.name}: ${r.status}, ${r.added} new, ${r.updated} updated`).join(" · ") || "No enabled sources.");
    } catch (e) { setMsg((e as Error).message); }
    setBusy("");
  }

  return (
    <div className="panel stack">
      <h2>What's on</h2>
      <p className="muted small">{d.counts.upcoming} upcoming listings · {d.counts.from_feeds} from feeds · {d.counts.from_members} posted by members. Feeds refresh every morning at about 6 a.m.</p>

      <h3>Reports ({d.reports.length})</h3>
      {d.reports.length === 0 && <p className="muted small">Nothing reported.</p>}
      {d.reports.map((r) => (
        <div key={r.id} className="ev-note">
          <b><Link href={`/events/${r.eventId}`}>{r.title}</Link></b>{r.noteText && <span className="muted small"> · note: "{r.noteText}"</span>}
          <p className="small" style={{ margin: "4px 0" }}>Reason: {r.reason || "(none given)"}</p>
          <div className="row">
            <button className="btn sm danger" onClick={() => run(r.id, { action: "report", reportId: r.id, hide: true })}>Hide {r.noteId ? "note" : "event"}</button>
            <button className="btn sm" onClick={() => run(r.id, { action: "report", reportId: r.id, hide: false })}>Keep it</button>
          </div>
        </div>
      ))}

      <h3>Latest member posts</h3>
      {d.recentMember.length === 0 && <p className="muted small">No member posts yet.</p>}
      {d.recentMember.map((e) => (
        <div key={e.id} className="row" style={{ justifyContent: "space-between" }}>
          <span className="small"><Link href={`/events/${e.id}`}>{e.title}</Link> · {e.startsOn} · @{e.author?.username ?? "?"}{e.status === "hidden" ? " · hidden" : ""}</span>
          <button className="btn sm" onClick={() => run(e.id, { action: "status", eventId: e.id, status: e.status === "hidden" ? "published" : "hidden" })}>{e.status === "hidden" ? "Unhide" : "Hide"}</button>
        </div>
      ))}

      <h3>Automatic sources</h3>
      <div className="row"><button className="btn sm primary" disabled={!!busy} onClick={() => run("all", { action: "refresh" })}>{busy === "all" ? "Refreshing…" : "Refresh all now"}</button></div>
      {msg && <p className="small">{msg}</p>}
      {d.sources.map((s) => (
        <div key={s.id} className="ev-note">
          <b>{s.name}</b> <span className="muted small">({s.id.startsWith("src_tor_") ? "Toronto, " : ""}{s.kind}{s.url ? `: ${s.url}` : ""})</span>
          <div className="muted small">{s.lastRunAt ? `Last run ${new Date(s.lastRunAt).toLocaleString("en-CA")}: ${s.lastStatus}, ${s.lastCount} new` : "Not run yet"}</div>
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn sm" disabled={!!busy} onClick={() => run(s.id, { action: "refresh", sourceId: s.id })}>{busy === s.id ? "Running…" : "Run"}</button>
            <button className="btn sm" onClick={() => run(s.id + "t", { action: "source", id: s.id, enabled: !s.enabled })}>{s.enabled ? "Turn off" : "Turn on"}</button>
            <button className="btn sm" onClick={() => window.confirm("Remove this source? Events it already added stay.") && run(s.id + "r", { action: "source", id: s.id, remove: true })}>Remove</button>
          </div>
        </div>
      ))}
      <form className="stack" onSubmit={(e) => { e.preventDefault(); run("add", { action: "source", ...src }).then(() => setSrc({ name: "", kind: "ics", url: "", category: "", city: src.city })); }}>
        <b className="small">Add a source</b>
        <p className="muted small" style={{ margin: 0 }}>Only add feeds an organization publishes for others to use. No social media, nothing behind a login.</p>
        <input value={src.name} onChange={(e) => setSrc({ ...src, name: e.target.value })} placeholder="Name, e.g. Museum London events" />
        <select value={src.city} onChange={(e) => setSrc({ ...src, city: e.target.value })} aria-label="City"><option value="london">London events</option><option value="toronto">Toronto events</option></select>
        <select value={src.kind} onChange={(e) => setSrc({ ...src, kind: e.target.value })} aria-label="Kind of source">{Object.entries(KIND_HELP).map(([k, h]) => <option key={k} value={k}>{h}</option>)}</select>
        {src.kind !== "ticketmaster" && <input value={src.url} onChange={(e) => setSrc({ ...src, url: e.target.value })} placeholder={src.kind === "eventbrite" ? "Organizer ID" : "https://..."} />}
        <select value={src.category} onChange={(e) => setSrc({ ...src, category: e.target.value })} aria-label="Type of event"><option value="">Guess the type from each event</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select>
        <button className="btn sm" disabled={!!busy || !src.name}>Add source</button>
      </form>
    </div>
  );
}
