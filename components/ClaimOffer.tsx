"use client";
import { useState } from "react";
import { call } from "@/lib/client";

/** "Claim" on a first-timer offer. Shows the code to show at the counter. */
export default function ClaimOffer({ dealId, initialCode }: { dealId: string; initialCode?: string }) {
  const [code, setCode] = useState(initialCode ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (code) {
    return (
      <span className="offer-code small" style={{ display: "block", marginTop: 6 }}>
        Your code: <b style={{ letterSpacing: 2 }}>{code}</b>. Show it when you go. One per person.
      </span>
    );
  }
  return (
    <span style={{ display: "block", marginTop: 6 }}>
      <button className="btn sm primary" disabled={busy} onClick={async () => {
        setBusy(true); setErr("");
        try { setCode((await call<{ code: string }>("/api/offers/claim", { dealId })).code); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
      }}>{busy ? "Claiming..." : "Claim first-timer offer"}</button>
      {err && <span className="error small" style={{ marginLeft: 8 }}>{err}</span>}
    </span>
  );
}
