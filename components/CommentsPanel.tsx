"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import { COMMENT_REPORT_KINDS } from "@/lib/commentKinds";
import type { CommentReview, Strike } from "@/lib/comments";
import { HOLD_LABEL } from "@/lib/moderation";

const STATE = { waiting: "Hidden until you decide", showing: "Showing now", gone: "Already deleted" };
const REFUSED: Record<string, string> = { threat: "Threat", sexual_violence: "Sexual violence", self_harm_abuse: "Telling someone to hurt themselves", slur: "Slur", sexual: "Sexual harassment", minors: "Sexual, about a minor" };

/** Admin: comments waiting for a decision, and what was refused before anyone saw it. */
export default function CommentsPanel({ initial }: { initial: { queue: CommentReview[]; refused: Strike[] } }) {
  const [data, setData] = useState(initial);
  const [err, setErr] = useState("");
  const run = async (fn: () => Promise<void>) => {
    setErr("");
    await fn().catch((e) => setErr((e as Error).message));
  };
  const decide = (id: string, show: boolean) => run(async () => {
    await call("/api/admin/comments", { id, show });
    setData((d) => ({ ...d, queue: d.queue.filter((c) => c.id !== id) }));
  });
  const suspend = (username: string) => run(async () => {
    if (!confirm(`Suspend @${username}? They're signed out and everything they posted is hidden.`)) return;
    await call("/api/admin/user-report", { suspend: username });
    setData((d) => ({ queue: d.queue.filter((c) => c.username !== username), refused: d.refused.filter((c) => c.username !== username) }));
  });
  return (
    <div className="panel" id="comments">
      <h2>Comments to check ({data.queue.length})</h2>
      {err && <p className="error">{err}</p>}
      {data.queue.length === 0 && <p className="muted">Nothing waiting.</p>}
      {data.queue.map((c) => (
        <div key={c.id} className="review-row">
          <div style={{ minWidth: 0 }}>
            <div className="small"><Link href={`/u/${c.username}`}><b>@{c.username}</b></Link> on <Link href={`/p/${c.postId}`} className="linkish small">this post</Link> <span className="muted">{new Date(c.createdAt).toLocaleDateString("en-CA")}</span></div>
            <div style={{ overflowWrap: "anywhere" }}>{c.text}</div>
            <div className="small"><b style={{ color: c.reason === "crisis" ? "var(--bad)" : undefined }}>{c.reason ? HOLD_LABEL[c.reason] : "Reported"}</b>{c.reports.length > 0 && `: ${c.reports.map((k) => COMMENT_REPORT_KINDS[k] ?? k).join(", ")}`} <span className="muted">{STATE[c.state]}</span></div>
          </div>
          <div className="row">
            <button className="btn sm" onClick={() => decide(c.id, true)}>{c.state === "waiting" ? "Show" : c.state === "showing" ? "Keep" : "Done"}</button>
            {c.state !== "gone" && <button className="btn danger sm" onClick={() => decide(c.id, false)}>Remove</button>}
            <button className="btn sm" onClick={() => suspend(c.username)}>Suspend account</button>
          </div>
        </div>
      ))}
      {data.refused.length > 0 && (
        <details style={{ marginTop: 14 }}>
          <summary>Refused in the last 30 days ({data.refused.length}). Nobody saw these.</summary>
          {data.refused.map((s) => (
            <div key={s.id} className="review-row">
              <div style={{ minWidth: 0 }}>
                <div className="small"><Link href={`/u/${s.username}`}><b>@{s.username}</b></Link> <span className="muted">{s.place}, {new Date(s.createdAt).toLocaleDateString("en-CA")}</span></div>
                <div style={{ overflowWrap: "anywhere" }}>{s.text}</div>
                <div className="small"><b>{REFUSED[s.reason] ?? s.reason}</b></div>
              </div>
              <button className="btn danger sm" onClick={() => suspend(s.username)}>Suspend account</button>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
