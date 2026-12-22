"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import type { MyClaim } from "@/lib/claimProof";

/** A claim that's waiting: the ways to prove it, and what has passed so far. */
export function ClaimProof({ initial }: { initial: MyClaim }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState("");
  const { host, website, canEmail, ownDetails } = c.options;
  const url = `/api/business/claims/${c.id}`;
  const done = c.siteVerified || c.emailVerified || c.phoneVerified;
  const tag = `<meta name="lively-verify" content="${c.siteCode}">`;

  async function run(action: string, fn: () => Promise<void>) {
    setErr("");
    setBusy(action);
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy("");
  }
  const copy = (what: string, value: string) => navigator.clipboard?.writeText(value).then(() => setCopied(what)).catch(() => setErr("Copying didn't work. Select the code and copy it by hand."));

  return (
    <div className="dash-listing stack">
      <div className="row between">
        <h3 style={{ margin: 0 }}>{c.activityTitle}</h3>
        <span className="pill static">{done ? "Proof received" : "Needs proof"}</span>
      </div>
      {done && <p style={{ margin: 0 }}>Thanks, that check passed. We take a last look before your account goes on the location, and we&apos;ll let you know here.</p>}

      {!done && host && !ownDetails && (
        <div className="stack">
          <div>
            <b>Put a code on {host}</b>
            <p className="muted small" style={{ margin: "4px 0 0" }}>This is the quickest way. Add either one, publish, then tap Check my website. You can remove it once you&apos;re approved.</p>
          </div>
          <div className="proof-code">
            <span className="small">Anywhere on your home page, like the footer</span>
            <code>{c.siteCode}</code>
            <button className="btn sm" onClick={() => copy("code", c.siteCode)}>{copied === "code" ? "Copied" : "Copy"}</button>
          </div>
          <div className="proof-code">
            <span className="small">Or in your site&apos;s header code</span>
            <code>{tag}</code>
            <button className="btn sm" onClick={() => copy("tag", tag)}>{copied === "tag" ? "Copied" : "Copy"}</button>
          </div>
          <div className="row">
            <button className="btn primary" disabled={!!busy} onClick={() => run("website", async () => setC(await call<MyClaim>(url, { action: "website" })))}>{busy === "website" ? "Checking" : "Check my website"}</button>
            <a className="btn" href={website} target="_blank" rel="noopener noreferrer">Open website</a>
          </div>
        </div>
      )}

      {!done && canEmail && !ownDetails && (
        <div className="stack">
          <div>
            <b>Or use your work email</b>
            <p className="muted small" style={{ margin: "4px 0 0" }}>We&apos;ll send a code to {c.contactEmail}.</p>
          </div>
          <div className="row">
            <button className="btn" disabled={!!busy} onClick={() => run("send", async () => { await call(url, { action: "send-email" }); setSent(true); })}>{busy === "send" ? "Sending" : sent ? "Send a new code" : "Email me a code"}</button>
            {sent && (
              <>
                <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={8} aria-label="Code from the email" placeholder="6-digit code" style={{ width: 150 }} />
                <button className="btn primary" disabled={!!busy || code.trim().length < 6} onClick={() => run("email", async () => setC(await call<MyClaim>(url, { action: "check-email", code })))}>Confirm</button>
              </>
            )}
          </div>
        </div>
      )}

      {!done && (
        <div>
          <b>{host && !ownDetails ? "Can't do that? We can call you" : "We'll call to check"}</b>
          <p className="muted small" style={{ margin: "4px 0 0" }}>We call the business&apos;s public number, not one you give us. Whoever answers should read us this code: <b className="proof-phone">{c.phoneCode}</b>. Keep it with your front desk.</p>
        </div>
      )}
      {err && <p className="error" role="alert">{err}</p>}
      <button className="linkish small" style={{ alignSelf: "flex-start" }} disabled={!!busy} onClick={() => run("cancel", async () => { await call(url, undefined, "DELETE"); router.refresh(); })}>Cancel this claim</button>
    </div>
  );
}

/** Locations this account is official for, with a way to step down. */
export function OfficialPlaces({ places, username }: { places: { claimId: string; id: string; title: string }[]; username: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState("");
  const [err, setErr] = useState("");
  return (
    <div className="panel">
      <h2>Official account</h2>
      <p className="muted small">@{username} and its posts show on {places.length === 1 ? "this location" : "these locations"}.</p>
      {places.map((p) => (
        <div key={p.id} className="list-row" style={{ justifyContent: "space-between" }}>
          <a href={`/activity/${p.id}`} style={{ fontWeight: 600 }}>{p.title}</a>
          {asking === p.claimId ? (
            <span className="row">
              <button className="btn sm danger" onClick={async () => {
                try {
                  await call(`/api/business/claims/${p.claimId}`, undefined, "DELETE");
                  setAsking("");
                  router.refresh();
                } catch (e) { setErr((e as Error).message); }
              }}>Yes, step down</button>
              <button className="btn sm" onClick={() => setAsking("")}>Keep it</button>
            </span>
          ) : <button className="btn sm" onClick={() => setAsking(p.claimId)}>Step down</button>}
        </div>
      ))}
      {asking && <p className="muted small">You&apos;ll lose this listing&apos;s dashboard and its deals will come down. Your account and posts stay.</p>}
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
