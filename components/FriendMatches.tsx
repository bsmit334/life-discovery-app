"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { FriendMatch } from "@/lib/matches";
import Avatar from "./Avatar";
import Img from "./Img";

const names = (m: FriendMatch) => {
  const n = m.friends.map((f) => f.username);
  return n.length === 1 ? n[0] : n.length === 2 ? `${n[0]} and ${n[1]}` : `${n[0]}, ${n[1]} and ${n.length - 2} more`;
};

/** "You and Sam both want to try this": one tap invites them to a plan. */
export default function FriendMatches({ matches }: { matches: FriendMatch[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  async function plan(m: FriendMatch) {
    setBusy(m.activity.id);
    setErr("");
    try {
      const p = await call<{ id: string }>("/api/plans", { activityId: m.activity.id, invite: m.friends.map((f) => f.username) });
      router.push(`/plan/${p.id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy("");
    }
  }
  return (
    <section id="matches" className="stack" style={{ gap: 10 }}>
      <h2 className="section-title" style={{ margin: 0 }}>You and your friends both want to</h2>
      <div className="match-row">
        {matches.map((m) => (
          <div key={m.activity.id} className="match-card">
            <Link prefetch={false} href={`/activity/${m.activity.id}`} className="match-photo"><Img media={m.activity.media} alt={m.activity.title} /></Link>
            <div className="match-body">
              <b className="ellipsis">{m.activity.title}</b>
              <span className="row" style={{ gap: 6, flexWrap: "nowrap", minWidth: 0 }}>
                <span className="avatar-stack">{m.friends.slice(0, 3).map((f) => <Avatar key={f.id} p={f} size={22} />)}</span>
                <span className="small ellipsis">You and {names(m)}</span>
              </span>
              <button className="btn primary sm" disabled={!!busy} onClick={() => plan(m)}>{busy === m.activity.id ? "Making it..." : "Make it a plan"}</button>
            </div>
          </div>
        ))}
      </div>
      {err && <p className="error">{err}</p>}
    </section>
  );
}
