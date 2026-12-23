"use client";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Changed } from "@/lib/deviceAccounts";
import { changedAccount, logOut } from "./accounts";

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
      <button className="btn block" onClick={() => logOut().catch((e) => setMsg((e as Error).message))}>Log out</button>
      {!confirmDelete ? (
        <button className="btn block" style={{ color: "var(--bad)", background: "transparent" }} onClick={() => setConfirmDelete(true)}>Delete my account</button>
      ) : (
        <div className="notice stack" style={{ background: "#fdecee" }}>
          <b>Delete your account and everything in it?</b> This can't be undone. Trips you made go for everyone on them.
          <div className="row">
            <button className="btn danger sm" onClick={async () => { const c = await call<Changed>("/api/me/delete"); await changedAccount(c, undefined, c.to ? `Account deleted. Now using ${c.username}` : "", true); }}>Yes, delete everything</button>
            <button className="btn sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className="small" style={{ color: "var(--good)" }}>{msg}</p>}
    </div>
  );
}
