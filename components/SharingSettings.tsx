"use client";
import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Profile } from "@/lib/types";
import Avatar from "./Avatar";

type Vis = "private" | "friends" | "public";
const OPTIONS: { id: Vis; label: string; hint: string }[] = [
  { id: "private", label: "Only me", hint: "Your board stays private, and its share link is turned off." },
  { id: "friends", label: "Friends", hint: "People you follow who follow you back see it on your profile." },
  { id: "public", label: "Everyone", hint: "Any member sees it on your profile." },
];

/** Who can see your Life Board, and the accounts you've blocked. */
export default function SharingSettings({ initial, available, blocked: initialBlocked, username, findable: initialFindable }: { /** Shown in search and suggestions. */ findable: boolean; initial: Vis; available: boolean; blocked: Profile[]; username: string }) {
  const [vis, setVis] = useState(initial);
  const [blocked, setBlocked] = useState(initialBlocked);
  const [msg, setMsg] = useState("");
  const [findable, setFindable] = useState(initialFindable);
  const [findMsg, setFindMsg] = useState("");
  async function pickFindable(on: boolean) {
    setFindable(on);
    setFindMsg("");
    try {
      await call("/api/me/findable", { findable: on });
      setFindMsg("Saved");
    } catch (e) {
      setFindable(!on);
      setFindMsg((e as Error).message);
    }
  }
  async function pick(v: Vis) {
    const before = vis;
    setVis(v);
    setMsg("");
    try {
      await call("/api/me/board-visibility", { visibility: v });
      setMsg("Saved");
    } catch (e) {
      setVis(before);
      setMsg((e as Error).message);
    }
  }
  async function unblock(p: Profile) {
    try {
      await call(`/api/users/${p.username}/block`, { block: false });
      setBlocked((b) => b.filter((x) => x.id !== p.id));
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  return (
    <div className="panel stack" id="sharing">
      <h2>Sharing and safety</h2>
      {!available && <p className="notice">Sharing switches on after a quick database update.</p>}
      <div>
        <label>Who can see your Life Board</label>
        <div className="vis-options">
          {OPTIONS.map((o) => (
            <button key={o.id} className={`vis-option ${vis === o.id ? "on" : ""}`} disabled={!available} onClick={() => pick(o.id)}>
              <b>{o.label}</b><span className="muted small">{o.hint}</span>
            </button>
          ))}
        </div>
        <p className="muted small" style={{ margin: "6px 0 0" }}>
          A shared board shows titles and photos only. Your notes, goals and Journey always stay private.{" "}
          {vis !== "private" && <Link href={`/u/${username}?tab=board`} className="linkish">See how it looks</Link>}
        </p>
        {msg && <p className="small" style={{ margin: "6px 0 0" }}>{msg}</p>}
      </div>
      <div>
        <label>Finding you</label>
        <label className="check-row">
          <input type="checkbox" checked={findable} onChange={(e) => pickFindable(e.target.checked)} />
          <span>Show me in search and friend suggestions</span>
        </label>
        <p className="muted small" style={{ margin: "6px 0 0" }}>
          People find you by your name or username, never by your email, school or location. If you turn this off, only people you follow can find you. Your profile link still works.
        </p>
        {findMsg && <p className="small" style={{ margin: "6px 0 0" }} role="status">{findMsg}</p>}
      </div>
      <div>
        <label>Going out</label>
        <p className="muted small" style={{ margin: 0 }}>
          When you tap I'm going, you choose who sees it each time: friends (the default), everyone, or only you. Everyone else only sees a number.
          Nobody sees a plan after the night. Your usual spots are a private count of your own plans, and you can remove any of them on Saved places. Lively never tracks your location.
        </p>
      </div>
      <div>
        <label>Blocked accounts</label>
        {blocked.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>Nobody. To block someone, open their profile and tap the three dots.</p>
        ) : (
          blocked.map((p) => (
            <div key={p.id} className="list-row" style={{ justifyContent: "space-between" }}>
              <span className="row" style={{ gap: 10 }}><Avatar p={p} size={32} /><b>{p.username}</b></span>
              <button className="btn sm" onClick={() => unblock(p)}>Unblock</button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
