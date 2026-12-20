"use client";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import type { Claim } from "@/lib/business";

/** Admin: confirm that the person claiming a listing really runs that business before handing it over. */
export default function ClaimsPanel({ initial }: { initial: Claim[] | null }) {
  const [claims, setClaims] = useState(initial);
  const [err, setErr] = useState("");
  if (claims === null) return <div className="panel"><h2>Business claims</h2><p className="notice">Switches on after running supabase/008 in Supabase.</p></div>;
  async function review(id: string, approve: boolean) {
    setErr("");
    try {
      setClaims(await call<Claim[]>("/api/admin/claims", { id, approve }));
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  return (
    <div className="panel">
      <h2>Business claims {claims.length > 0 && <span className="pill static">{claims.length}</span>}</h2>
      <p className="muted small">Check before approving: does the email match the business's website domain, or can you confirm by calling the number on their website? Approving gives them the dashboard for that listing (deals, clips, totals).</p>
      {claims.length === 0 && <p className="muted">No claims waiting.</p>}
      {claims.map((c) => {
        let domain = "";
        try {
          domain = c.activityWebsite ? new URL(c.activityWebsite).hostname.replace(/^www\./, "") : "";
        } catch {}
        const matches = domain && c.contactEmail.toLowerCase().endsWith("@" + domain);
        return (
          <div key={c.id} className="dash-listing stack">
            <div><Link href={`/activity/${c.activityId}`} style={{ fontWeight: 600 }}>{c.activityTitle}</Link>{c.activityWebsite && <> · <a href={c.activityWebsite} target="_blank" rel="noopener noreferrer" className="linkish small">{domain}</a></>}</div>
            <div className="small">
              <b>{c.businessName}</b>{c.roleTitle ? `, ${c.roleTitle}` : ""} · @{c.username} ({c.email})<br />
              Contact: {c.contactEmail} {matches ? <span style={{ color: "var(--good)", fontWeight: 600 }}>matches website domain</span> : <span className="muted">does not match the website domain</span>}{c.phone ? ` · ${c.phone}` : ""}
              {c.note && <><br /><span className="muted">"{c.note}"</span></>}
            </div>
            <div className="row">
              <button className="btn primary sm" onClick={() => review(c.id, true)}>Approve</button>
              <button className="btn sm" onClick={() => review(c.id, false)}>Turn down</button>
            </div>
          </div>
        );
      })}
      {err && <p className="error">{err}</p>}
    </div>
  );
}
