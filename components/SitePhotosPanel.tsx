"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";

type Data = { left: number; none: number; photos: { activityId: string; title: string; image: string; hidden: boolean; site: string }[] };

/** Admin: website preview photos for real places. Fetch more, and hide any a business asks us to remove. */
export default function SitePhotosPanel({ initial }: { initial: Data | null }) {
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");

  async function refreshAll() {
    setBusy(true);
    setErr("");
    try {
      // A batch at a time until every place with a website has been checked.
      let d = await call<Data>("/api/admin/site-photos", { action: "refresh" });
      setData(d);
      for (let i = 0; i < 40 && d.left > 0; i++) {
        d = await call<Data>("/api/admin/site-photos", { action: "refresh" });
        setData(d);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }
  async function toggle(activityId: string, hide: boolean) {
    setData(await call<Data>("/api/admin/site-photos", { action: hide ? "hide" : "show", activityId }));
  }

  if (!data) {
    return (
      <div className="panel">
        <h2>Website photos</h2>
        <p className="muted">Not switched on in the database yet. Run <code>supabase/005_site_photos.sql</code> once, then reload.</p>
      </div>
    );
  }
  const shown = data.photos.filter((p) => !q || `${p.title} ${p.site}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="panel stack">
      <h2>Website photos</h2>
      <p className="muted small" style={{ margin: 0 }}>
        Real places with a website show that site&apos;s own link-preview photo, credited and linked back. Hide one when a business asks, or when it&apos;s a poor fit; the place goes back to its usual photo. To hide all of them at once, use the switch in the Revenue section above.
      </p>
      <div className="row" style={{ alignItems: "center" }}>
        <button className="btn primary sm" onClick={refreshAll} disabled={busy}>{busy ? "Checking websites…" : data.left ? `Check ${data.left} more websites` : "Check websites again"}</button>
        <span className="muted small">{data.photos.length} photos found · {data.photos.filter((p) => p.hidden).length} hidden · {data.none} sites had none</span>
      </div>
      {err && <p className="small" style={{ color: "var(--bad, #b91c1c)" }}>{err}</p>}
      <input placeholder="Search places" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="site-photo-grid">
        {shown.slice(0, 120).map((p) => (
          <div key={p.activityId} className={`site-photo-card ${p.hidden ? "off" : ""}`}>
            <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
            <Link href={`/activity/${p.activityId}`} className="small ellipsis"><b>{p.title}</b></Link>
            <span className="muted small ellipsis">{p.site}</span>
            <button className="btn sm" onClick={() => toggle(p.activityId, !p.hidden)}>{p.hidden ? "Show again" : "Hide"}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
