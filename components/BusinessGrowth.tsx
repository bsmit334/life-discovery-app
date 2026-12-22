"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Entitlements, PlanDef } from "@/lib/bizPlans";
import type { Placement } from "@/lib/placements";

/**
 * Business dashboard: Featured placements and the Pro plan. Both show "coming soon" until an
 * admin switches them on; nothing here can charge anyone (no billing is connected).
 */
export default function BusinessGrowth({ featuredOn, plan, pro, placements: initial, listings }: { featuredOn: boolean; plan: Entitlements; pro: PlanDef; placements: Placement[]; listings: { id: string; title: string }[] }) {
  const [placements, setPlacements] = useState(initial);
  const [pick, setPick] = useState(listings[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  async function ask() {
    setErr("");
    try {
      const p = await call<Placement>("/api/business/growth", { activityId: pick, note });
      setPlacements([p, ...placements]);
      setNote("");
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  return (
    <>
      <div className="panel stack">
        <div className="row between"><h2 style={{ margin: 0, fontSize: 16 }}>Featured placements</h2>{!featuredOn && <span className="soon-tag">Coming soon</span>}</div>
        <p className="muted small" style={{ margin: 0 }}>
          A clearly labelled Sponsored spot for your listing in Home, Explore or Reels, shown only to people whose interests match what you do, for a flat monthly fee. You&apos;ll see how many people saw it and tapped it, never who.
        </p>
        {!featuredOn && <p className="small" style={{ margin: 0 }}>Not open yet. We&apos;ll let businesses on Lively know when it is.</p>}
        {featuredOn && (
          <>
            {placements.map((p) => <div key={p.id} className="small">{p.activityTitle} · <span className="pill static">{p.status}</span> {p.status !== "requested" && <span className="muted">{p.startsOn} to {p.endsOn} · {p.impressions ?? 0} seen, {p.clicks ?? 0} taps</span>}</div>)}
            {listings.length > 0 ? (
              <div className="row">
                <select value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Listing">{listings.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything we should know (dates, budget)" aria-label="Note" />
                <button className="btn sm primary" onClick={ask}>Ask about a Sponsored spot</button>
              </div>
            ) : <p className="muted small" style={{ margin: 0 }}>Claim your listing first, then ask here.</p>}
            {err && <p className="error">{err}</p>}
          </>
        )}
      </div>
      <div className="panel stack">
        <div className="row between"><h2 style={{ margin: 0, fontSize: 16 }}>Lively Pro</h2>{!plan.launched ? <span className="soon-tag">Coming soon</span> : <span className="pill static">Your plan: {plan.plan === "pro" ? "Pro" : "Free"}</span>}</div>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{pro.features.map((f) => <li key={f}>{f}</li>)}</ul>
        <p className="muted small" style={{ margin: 0 }}>{plan.launched ? (plan.plan === "pro" ? "Thanks for being on Pro." : "Contact us to join Pro.") : "The free dashboard stays free. Pro isn't available yet."}</p>
      </div>
    </>
  );
}
