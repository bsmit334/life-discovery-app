"use client";
import { useState } from "react";
import { call } from "@/lib/client";

/** Settings: who can send you message requests. */
export default function MessageSettings({ initial }: { initial: { available: boolean; allowRequests: boolean } }) {
  const [allow, setAllow] = useState(initial.allowRequests);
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
      <p className="muted small" style={{ margin: 0 }}>Blocked accounts are listed under Sharing and safety above. Block someone from their profile or the menu in your chat.</p>
      {msg && <p className="muted small" style={{ margin: 0 }}>{msg}</p>}
    </div>
  );
}
