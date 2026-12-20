"use client";
import { useState } from "react";
import { call } from "@/lib/client";

export default function AccountActions() {
  const [msg, setMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  return (
    <div className="panel stack">
      <h2>Your data</h2>
      <button className="btn block" onClick={async () => { await call("/api/preferences/reset"); setMsg("Recommendations reset. Your answers above are kept."); }}>
        Reset what the feed has learned
      </button>
      <a className="btn block" href="/api/me/export">Download my data (JSON)</a>
      <button className="btn block" onClick={async () => { const r = await call<{ next: string }>("/api/auth/logout"); window.location.href = r.next; }}>Log out</button>
      {!confirmDelete ? (
        <button className="btn block" style={{ color: "var(--bad)", background: "transparent" }} onClick={() => setConfirmDelete(true)}>Delete my account</button>
      ) : (
        <div className="notice stack" style={{ background: "#fdecee" }}>
          <b>Delete your account and everything in it?</b> This can't be undone.
          <div className="row">
            <button className="btn danger sm" onClick={async () => { const r = await call<{ next: string }>("/api/me/delete"); window.location.href = r.next; }}>Yes, delete everything</button>
            <button className="btn sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className="small" style={{ color: "var(--good)" }}>{msg}</p>}
    </div>
  );
}
