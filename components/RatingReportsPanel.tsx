"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import Stars from "./Stars";

type Item = { id: string; reason: string; activityId: string; title: string; stars: number; text: string; username: string; createdAt: string };

/** Admin: star ratings and recommendations that members reported. */
export default function RatingReportsPanel({ initial }: { initial: Item[] }) {
  const [items, setItems] = useState(initial);
  const [err, setErr] = useState("");
  async function resolve(id: string, hide: boolean) {
    try {
      await call("/api/admin/ratings", { reportId: id, hide });
      const gone = items.find((x) => x.id === id);
      setItems(items.filter((x) => !(x.activityId === gone?.activityId && x.username === gone?.username)));
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="panel">
      <h2>Reported reviews ({items.length})</h2>
      {items.length === 0 && <p className="muted">No reported reviews.</p>}
      {err && <p className="error">{err}</p>}
      {items.map((r) => (
        <div key={r.id} className="row between" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
          <div>
            <b><Link href={`/activity/${r.activityId}#ratings`}>{r.title}</Link></b> · {r.username} <Stars value={r.stars} size={12} />
            {r.text && <div className="small">“{r.text}”</div>}
            <div className="muted small">Report: {r.reason || "(no reason given)"}</div>
          </div>
          <div className="row">
            <button className="btn danger sm" onClick={() => resolve(r.id, true)}>Hide review</button>
            <button className="btn sm" onClick={() => resolve(r.id, false)}>Dismiss</button>
          </div>
        </div>
      ))}
    </div>
  );
}
