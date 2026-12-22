"use client";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import type { OfficialRow } from "@/lib/business";
import type { AdminClaim } from "@/lib/claimProof";

type State = { claims: AdminClaim[] | null; official: OfficialRow[] };
type Act = (id: string, action: "approve" | "reject" | "phone" | "revoke", note?: string) => Promise<boolean>;

const WHERE = {
  tag: "in the page's header code, which only someone who runs the site can change",
  file: "in a file on the site, which only someone who runs the site can add",
  text: "in the words on the page. Open the site and make sure it isn't in a comment or review",
};

function Check({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <li><b style={{ color: ok ? "var(--good)" : "var(--muted)" }}>{ok ? "Passed" : "Not yet"}</b> {children}</li>;
}

function ClaimRow({ c, act }: { c: AdminClaim; act: Act }) {
  const [asking, setAsking] = useState<"" | "approve" | "reject">("");
  const [note, setNote] = useState("");
  const { host, website, ownDetails } = c.options;
  return (
    <div className="dash-listing stack">
      <div><Link href={`/activity/${c.activityId}`} style={{ fontWeight: 600 }}>{c.activityTitle}</Link>{website && <> · <a href={website} target="_blank" rel="noopener noreferrer" className="linkish small">{host}</a></>}</div>
      <div className="small">
        <b>{c.businessName}</b>{c.roleTitle ? `, ${c.roleTitle}` : ""} · <Link href={`/u/${c.username}`} className="linkish">@{c.username}</Link> ({c.email})<br />
        Contact they gave: {c.contactEmail}{c.phone ? ` · ${c.phone}` : ""}
        {c.note && <><br /><span className="muted">&quot;{c.note}&quot;</span></>}
      </div>
      {ownDetails && <p className="notice">They wrote this listing themselves, so matching its website, email or phone proves nothing. Look the business up yourself.</p>}
      {c.memberAdded && <p className="notice">Another member added this listing. Make sure its website and phone are really the business&apos;s before trusting a check.</p>}
      {c.sameSite > 1 && <p className="notice">{c.sameSite} listings use {host}. Passing shows they&apos;re with the company, not which location they run.</p>}
      <ul className="claim-checks small">
        <Check ok={c.siteVerified}>Website code{c.siteVerified && c.siteMethod ? `: found ${WHERE[c.siteMethod]}.` : host ? ` on ${host}` : ": this listing has no website of its own"}</Check>
        <Check ok={c.emailVerified}>Work email code{c.emailVerified ? ` at ${host}` : c.emailMatches ? ": the address matches the website, but they haven't confirmed it" : ": the address isn't at the listing's website"}</Check>
        <Check ok={c.phoneVerified}>Phone call{!c.phoneVerified && <>: call {c.listingPhone ? <a className="linkish" href={`tel:${c.listingPhone.replace(/[^0-9+]/g, "")}`}>{c.listingPhone}</a> : "the number on their website or Google Maps"}, never the one they gave. Ask for the code on their dashboard. It should be <b>{c.phoneCode}</b>. <button className="linkish" onClick={() => act(c.id, "phone")}>They read it back</button></>}</Check>
      </ul>
      {asking ? (
        <div className="stack">
          <label htmlFor={`n-${c.id}`}>{asking === "approve" ? "How did you confirm it? (kept for your records)" : "Reason (optional, sent to them)"}</label>
          <textarea id={`n-${c.id}`} value={note} maxLength={400} onChange={(e) => setNote(e.target.value)} />
          <div className="row">
            <button className="btn primary sm" disabled={asking === "approve" && !note.trim()} onClick={() => act(c.id, asking, note)}>{asking === "approve" ? "Approve anyway" : "Turn down"}</button>
            <button className="btn sm" onClick={() => setAsking("")}>Back</button>
          </div>
        </div>
      ) : (
        <div className="row">
          {c.proven
            ? <button className="btn primary sm" onClick={() => act(c.id, "approve")}>Approve as official account</button>
            : <button className="btn sm" onClick={() => setAsking("approve")}>Approve without a check</button>}
          <button className="btn sm" onClick={() => setAsking("reject")}>Turn down</button>
        </div>
      )}
    </div>
  );
}

/** Admin: judge claims on their proof, and take an official account off a location when it's wrong. */
export default function ClaimsPanel({ initial }: { initial: State }) {
  const [s, setS] = useState(initial);
  const [err, setErr] = useState("");
  const [removing, setRemoving] = useState("");
  const [reason, setReason] = useState("");
  const { claims, official } = s;
  if (claims === null) return <div className="panel" id="claims"><h2>Business claims</h2><p className="notice">Switches on after running supabase/008 and 029 in Supabase.</p></div>;
  const act: Act = async (id, action, note) => {
    setErr("");
    try {
      setS(await call<State>("/api/admin/claims", { id, action, note }));
      return true;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    }
  };
  return (
    <div className="panel" id="claims">
      <h2>Business claims {claims.length > 0 && <span className="pill static">{claims.length}</span>}</h2>
      <p className="muted small">Approving puts their account and posts on the location as its official account, and gives them its dashboard. Claims with a passed check come first.</p>
      {err && <p className="error" role="alert">{err}</p>}
      {claims.length === 0 && <p className="muted">No claims waiting.</p>}
      {claims.map((c) => <ClaimRow key={c.id} c={c} act={act} />)}
      {official.length > 0 && (
        <details style={{ marginTop: 18 }}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Official accounts ({official.length})</summary>
          {official.map((o) => (
            <div key={o.claimId} style={{ padding: "8px 0" }}>
              <div className="row between">
                <span className="small"><Link href={`/activity/${o.activityId}`} style={{ fontWeight: 600 }}>{o.title}</Link> · <Link href={`/u/${o.username}`} className="linkish">@{o.username}</Link>{o.since && ` · since ${o.since.slice(0, 10)}`}</span>
                {removing !== o.claimId && <button className="btn sm" onClick={() => { setRemoving(o.claimId); setReason(""); }}>Remove</button>}
              </div>
              {removing === o.claimId && (
                <div className="stack" style={{ marginTop: 8 }}>
                  <input value={reason} maxLength={400} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional, sent to them)" aria-label="Reason" />
                  <div className="row">
                    <button className="btn sm danger" onClick={async () => { if (await act(o.claimId, "revoke", reason)) setRemoving(""); }}>Remove official account</button>
                    <button className="btn sm" onClick={() => setRemoving("")}>Back</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
