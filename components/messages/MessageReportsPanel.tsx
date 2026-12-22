"use client";
import { useState } from "react";
import Link from "next/link";
import { call } from "@/lib/client";
import type { MessageReport } from "@/lib/messages";

/** Curators: reported messages. Only the reported message is shown, never the rest of the chat. */
export default function MessageReportsPanel({ initial }: { initial: MessageReport[] }) {
  const [list, setList] = useState(initial);
  async function resolve(id: string, remove: boolean) {
    await call("/api/admin/message-report", { reportId: id, remove });
    setList((l) => l.filter((r) => r.id !== id));
  }
  return (
    <div className="panel">
      <h2>Reported messages ({list.length})</h2>
      {list.length === 0 && <p className="muted">No reported messages.</p>}
      {list.map((r) => (
        <div key={r.id} className="row between" style={{ padding: "8px 0", borderBottom: "1px solid var(--line)", flexWrap: "nowrap" }}>
          <div style={{ minWidth: 0 }}>
            <div className="small"><Link href={`/u/${r.sender}`}><b>@{r.sender}</b></Link> {r.inGroup ? "in a group chat, reported by" : "to"} <Link href={`/u/${r.reporter}`}>@{r.reporter}</Link> · {new Date(r.createdAt).toLocaleDateString()}</div>
            <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.body || (r.share ? `Shared: ${r.share.title}` : "(empty)")}</div>
            <div className="muted small">Reason: {r.reason || "(none given)"}</div>
          </div>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <button className="btn danger sm" onClick={() => resolve(r.id, true)}>Remove message</button>
            <button className="btn sm" onClick={() => resolve(r.id, false)}>Dismiss</button>
          </div>
        </div>
      ))}
    </div>
  );
}
