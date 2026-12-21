"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";

/** One tap to label the profile as a creator. Can be switched back in Settings. */
export default function MakeCreator() {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  if (done) return <p className="notice">You're a creator now: your page and posts are public, so you can put your page link in your bio. Switch back any time in Settings.</p>;
  return (
    <div className="panel row between">
      <span style={{ flex: 1, minWidth: 200 }}><b>Make content?</b><span className="muted small" style={{ display: "block" }}>Switch to a creator account for a public page you can put in your bio, a list of your links, and booking links that earn you money.</span></span>
      <button className="btn dark sm" onClick={async () => {
        try {
          await call("/api/me/profile", { accountType: "creator" }, "PATCH");
          setDone(true);
          router.refresh();
        } catch (e) {
          setErr((e as Error).message);
        }
      }}>Switch to creator</button>
      {err && <p className="error">{err}</p>}
    </div>
  );
}
