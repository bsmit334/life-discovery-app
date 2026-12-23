"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import { COMMUNITIES } from "@/lib/communities";

/** School or community (optional). Only used for campus pages and totals; nobody else sees it. */
/** Their school or group isn't on our list, so they type it. Saved as the note with no community. */
const OTHER = "other";

export default function CommunitySettings({ initial }: { initial: { community: string | null; note: string } }) {
  const [v, setV] = useState({ community: initial.community ?? (initial.note ? OTHER : ""), note: initial.note });
  const [state, setState] = useState<"" | "saving" | "saved">("");
  const [err, setErr] = useState("");
  async function save() {
    setErr("");
    setState("saving");
    try {
      await call("/api/me/community", { community: v.community === OTHER ? null : v.community || null, note: v.community ? v.note : "" }, "PUT");
      setState("saved");
    } catch (e) {
      setErr((e as Error).message);
      setState("");
    }
  }
  return (
    <div className="panel stack">
      <h2 style={{ margin: 0 }}>School or community</h2>
      <p className="muted small" style={{ margin: 0 }}>Optional. Helps show what&apos;s popular with people like you. Nobody else sees it.</p>
      <select aria-label="School or community" value={v.community} onChange={(e) => { setV({ ...v, community: e.target.value }); setState(""); }}>
        <option value="">None or prefer not to say</option>
        {(["london", "toronto"] as const).map((city) => (
          <optgroup key={city} label={city === "london" ? "London" : "Toronto"}>
            {COMMUNITIES.filter((c) => c.city === city).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </optgroup>
        ))}
        <option value={OTHER}>Mine isn&apos;t listed</option>
      </select>
      {v.community && <input aria-label={v.community === OTHER ? "Your school or community" : "Club, team or program"} placeholder={v.community === OTHER ? "Type your school, club or community" : "Club, team or program (optional)"} maxLength={60} value={v.note} onChange={(e) => { setV({ ...v, note: e.target.value }); setState(""); }} />}
      <div className="row">
        <button type="button" className="btn primary sm" onClick={save} disabled={state === "saving"}>{state === "saved" ? "Saved" : "Save"}</button>
        {v.community && v.community !== OTHER && <Link href={`/c/${v.community}`} className="btn sm">Open your community page</Link>}
      </div>
      {err && <p className="error small" style={{ margin: 0 }}>{err}</p>}
    </div>
  );
}
