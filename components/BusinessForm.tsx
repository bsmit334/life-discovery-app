"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/types";

const EMPTY = { businessName: "", contactEmail: "", website: "", title: "", summary: "", category: "", costText: "", timeText: "", location: "", bookingUrl: "", mediaUrl: "", rightsConfirmed: false };

export default function BusinessForm() {
  const [f, setF] = useState(EMPTY);
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await call("/api/business", f);
      setOk(true);
      setF(EMPTY);
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const field = (k: keyof typeof EMPTY, label: string, ph = "", type = "text") => (
    <div className="field"><label htmlFor={k}>{label}</label><input id={k} type={type} placeholder={ph} value={f[k] as string} onChange={set(k)} /></div>
  );

  return (
    <form className="panel" onSubmit={submit}>
      {field("businessName", "Business or club name")}
      {field("contactEmail", "Contact email", "", "email")}
      {field("website", "Website", "https://")}
      <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "18px 0" }} />
      {field("title", "Activity title", "e.g. Beginner wheel-throwing night")}
      <div className="field"><label htmlFor="summary">What is it, and who is it for?</label><textarea id="summary" value={f.summary} onChange={set("summary")} /></div>
      <div className="field">
        <label htmlFor="category">Category</label>
        <select id="category" value={f.category} onChange={set("category")}>
          <option value="">Choose…</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
        </select>
      </div>
      {field("costText", "Price", "e.g. $35 per person")}
      {field("timeText", "Time commitment", "e.g. 2 hours, Thursday evenings")}
      {field("location", "Location", "Address or neighbourhood, and the city")}
      {field("bookingUrl", "Booking link", "https://")}
      {field("mediaUrl", "Photo URL you own (optional)", "https://")}
      <p className="muted small">Once your listing is live, you can add photos, short clips and deals from this page.</p>
      <label className="row" style={{ fontWeight: 400, marginTop: 14, flexWrap: "nowrap", alignItems: "flex-start" }}>
        <input type="checkbox" style={{ width: "auto" }} checked={f.rightsConfirmed} onChange={(e) => setF({ ...f, rightsConfirmed: e.target.checked })} />
        I own this content or have permission to share it, and the details are accurate.
      </label>
      {error && <p className="error">{error}</p>}
      {ok && <p style={{ color: "var(--good)" }}>Submitted. A curator will review it before it goes live.</p>}
      <button className="btn primary block" style={{ marginTop: 18 }}>Submit for review</button>
    </form>
  );
}
