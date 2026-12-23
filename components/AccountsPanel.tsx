"use client";
import VideoStill from "./VideoStill";
import Link from "next/link";
import { useState } from "react";
import type { AccountToReview } from "@/lib/accountReview";
import { call } from "@/lib/client";
import { POST_TOPICS, isPostTopic } from "@/lib/postTopics";

const TYPE = { person: "Personal", creator: "Creator", business: "Business" };

/** Admin: one look at each new account before its posts reach Reels, the map and suggestions. */
export default function AccountsPanel({ initial }: { initial: AccountToReview[] }) {
  const [list, setList] = useState(initial);
  const [err, setErr] = useState("");
  async function decide(username: string, real: boolean) {
    setErr("");
    try {
      await call("/api/admin/accounts", { username, real });
      setList((l) => (real ? l.filter((a) => a.username !== username) : l.map((a) => (a.username === username ? { ...a, status: "limited" as const } : a))));
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  const fresh = list.filter((a) => a.status === "new");
  const out = list.filter((a) => a.status === "limited");
  const row = (a: AccountToReview) => (
    <div key={a.username} className="review-row">
      <div style={{ minWidth: 0 }}>
        <div><Link href={`/u/${a.username}`}><b>@{a.username}</b></Link> <span className="muted small">{a.name}, {TYPE[a.accountType]}, {a.postCount} post{a.postCount === 1 ? "" : "s"}, joined {new Date(a.joined).toLocaleDateString("en-CA")}</span></div>
        {a.bio && <div className="small">{a.bio}</div>}
        {a.website && <a className="small linkish" href={a.website} target="_blank" rel="noopener noreferrer">{a.website}</a>}
        {a.signals.length > 0 && <div className="small"><b style={{ color: "var(--bad)" }}>Worth a closer look: {a.signals.join(", ")}</b></div>}
        <div className="review-media">
          {a.posts.map((p) => (
            <Link key={p.id} href={`/p/${p.id}`} title={p.caption}>
              {p.slide.kind === "video" ? <VideoStill s={p.slide} /> : <img src={p.slide.url} alt={p.caption || "Post"} />}
              {isPostTopic(p.topic) && <span className="muted small">{POST_TOPICS[p.topic]}</span>}
            </Link>
          ))}
        </div>
      </div>
      <div className="row">
        <button className="btn primary sm" onClick={() => decide(a.username, true)}>{a.status === "new" ? "Real: show in Reels" : "Let them in"}</button>
        {a.status === "new" && <button className="btn sm" onClick={() => decide(a.username, false)}>Memes, clips or fake</button>}
      </div>
    </div>
  );
  return (
    <div className="panel" id="accounts">
      <h2>New accounts to check ({fresh.length})</h2>
      <p className="muted small">Their posts are already on their own page and in their followers&apos; feeds. They reach Reels, the map and suggestions once you say they&apos;re real. To skip this check, turn on &quot;Let new accounts into Reels&quot; in the switches.</p>
      {err && <p className="error">{err}</p>}
      {fresh.length === 0 && <p className="muted">Nobody waiting.</p>}
      {fresh.map(row)}
      {out.length > 0 && <details style={{ marginTop: 14 }}><summary>Kept out of Reels ({out.length})</summary>{out.map(row)}</details>}
    </div>
  );
}
