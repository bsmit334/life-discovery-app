"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";

// Members who joined under older terms see this until they agree. Once we know there's nothing to
// show, we don't ask the server again for the rest of the visit.
const KEY = "lively-terms-checked";

export default function TermsNotice() {
  const [due, setDue] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    try { if (sessionStorage.getItem(KEY)) return; } catch { /* storage blocked: just ask */ }
    fetch("/api/terms").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!live || !j) return;
      if (j.due) setDue(true);
      else done();
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  function done() {
    setDue(false);
    try { sessionStorage.setItem(KEY, "1"); } catch { /* fine */ }
  }
  async function agree() {
    setErr("");
    try {
      await call("/api/terms");
      done();
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  if (!due) return null;
  return (
    <div className="terms-notice" role="region" aria-label="Updated terms">
      <span>
        <b>We&apos;ve updated our terms.</b> Please read the <Link href="/terms">Terms</Link>, <Link href="/privacy">Privacy Policy</Link> and <Link href="/guidelines">Guidelines</Link>. If you don&apos;t agree, you can delete your account in Settings.
        {err && <span className="error" style={{ display: "block" }}>{err}</span>}
      </span>
      <button className="btn primary sm" onClick={agree}>I agree</button>
    </div>
  );
}
