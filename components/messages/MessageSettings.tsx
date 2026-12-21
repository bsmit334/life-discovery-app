"use client";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import type { Profile } from "@/lib/types";
import Avatar from "../Avatar";

/** Settings: who can send you message requests, and the accounts you've blocked. */
export default function MessageSettings({ initial }: { initial: { available: boolean; allowRequests: boolean; blocked: Profile[] } }) {
  const [allow, setAllow] = useState(initial.allowRequests);
  const [blocked, setBlocked] = useState(initial.blocked);
  const [msg, setMsg] = useState("");
  if (!initial.available) return null;
  return (
    <div className="panel stack" id="messages">
      <h2 style={{ margin: 0 }}>Messages</h2>
      <label className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", gap: 10 }}>
        <input type="checkbox" checked={allow} style={{ width: "auto", marginTop: 3 }} onChange={async (e) => {
          const v = e.target.checked;
          setAllow(v);
          try {
            await call("/api/messages/settings", { allowRequests: v });
            setMsg("Saved");
          } catch (err) {
            setAllow(!v);
            setMsg((err as Error).message);
          }
        }} />
        <span><b>Allow message requests</b><span className="muted small" style={{ display: "block" }}>People you don't follow can send you a request (up to 3 messages until you accept). Turn off to only get messages from people you follow.</span></span>
      </label>
      <div>
        <b className="small">Blocked accounts</b>
        {blocked.length === 0 && <p className="muted small" style={{ margin: "4px 0 0" }}>Nobody. Block someone from the menu in your chat with them.</p>}
        {blocked.map((p) => (
          <div key={p.username} className="row between" style={{ flexWrap: "nowrap", padding: "6px 0" }}>
            <Link href={`/u/${p.username}`} className="row" style={{ flexWrap: "nowrap", minWidth: 0 }}><Avatar p={p} size={32} /><span className="ellipsis">{p.username}</span></Link>
            <button className="btn sm" onClick={async () => {
              await call(`/api/messages/t/${p.username}`, { action: "unblock" }).then(() => setBlocked((b) => b.filter((x) => x.username !== p.username)), (err) => setMsg(err.message));
            }}>Unblock</button>
          </div>
        ))}
      </div>
      {msg && <p className="muted small" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
