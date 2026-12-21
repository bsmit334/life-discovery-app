"use client";
import { useState } from "react";
import { call } from "@/lib/client";

/** One tap to label the profile as a creator. Can be switched back in Settings. */
export default function MakeCreator() {
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  if (done) return <p className="notice">Your profile now says Creator. Switch back any time in Settings.</p>;
  return (
    <div className="panel row between">
      <span style={{ flex: 1, minWidth: 200 }}><b>Make content?</b><span className="muted small" style={{ display: "block" }}>Mark your profile as a creator so people know to follow you for ideas.</span></span>
      <button className="btn dark sm" onClick={async () => {
        try {
          await call("/api/me/profile", { accountType: "creator" }, "PATCH");
          setDone(true);
        } catch (e) {
          setErr((e as Error).message);
        }
      }}>Switch to creator</button>
      {err && <p className="error">{err}</p>}
    </div>
  );
}
