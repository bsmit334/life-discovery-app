"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { CONTACT_KINDS } from "@/lib/contactKinds";
import type { ContactRequest } from "@/lib/contact";

/** Admin: takedown requests, privacy requests, corrections and appeals from the public contact form. */
export default function ContactPanel({ initial }: { initial: ContactRequest[] }) {
  const [list, setList] = useState(initial);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  async function close(id: string) {
    setErr("");
    try {
      await call("/api/admin/contact", { id, resolution: notes[id] ?? "" });
      setList((l) => l.filter((r) => r.id !== id));
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  return (
    <div className="panel stack">
      <h2>Requests and complaints ({list.length})</h2>
      <p className="muted small" style={{ margin: 0 }}>For a copyright request, hide the item first and sort out the details after. Answer privacy requests within 30 days.</p>
      {list.length === 0 && <p className="muted">Nothing waiting.</p>}
      {err && <p className="error">{err}</p>}
      {list.map((r) => (
        <div key={r.id} className="stack" style={{ padding: "10px 0", borderBottom: "1px solid var(--line)", gap: 6 }}>
          <div className="small"><b>{CONTACT_KINDS[r.kind]}</b></div>
          <div className="muted small">{r.name || "No name"} · <a href={`mailto:${r.email}`}>{r.email}</a>{r.username && ` · @${r.username}`} · {new Date(r.createdAt).toLocaleDateString("en-CA")} · {r.id.slice(-6).toUpperCase()}</div>
          {r.link && <div className="small" style={{ overflowWrap: "anywhere" }}>About: {r.link}</div>}
          <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.message}</div>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <input aria-label="What you did" placeholder="What you did (kept as a record)" maxLength={1000} value={notes[r.id] ?? ""} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
            <button className="btn sm" onClick={() => close(r.id)}>Close</button>
          </div>
        </div>
      ))}
    </div>
  );
}
