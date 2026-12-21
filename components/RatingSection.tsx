"use client";
import Link from "next/link";
import { useState } from "react";
import { call, timeAgo } from "@/lib/client";
import type { Ratings } from "@/lib/community";
import Avatar from "./Avatar";
import Icon from "./Icon";
import Stars from "./Stars";

const WORDS = ["", "Not for me", "It was okay", "Good", "Really good", "Loved it"];

/** Star ratings and short recommendations from members, on an activity or place page. */
export default function RatingSection({ activityId, initial, signedIn, isPlace }: { activityId: string; initial: Ratings; signedIn: boolean; isPlace: boolean }) {
  const [r, setR] = useState(initial);
  const [stars, setStars] = useState(initial.mine?.stars ?? 0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState(initial.mine?.text ?? "");
  const [editing, setEditing] = useState(!initial.mine);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [reporting, setReporting] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [reported, setReported] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);

  async function save() {
    if (!stars) return setMsg("Tap a star first.");
    setBusy(true); setMsg("");
    try {
      const next = await call<Ratings>("/api/ratings", { activityId, stars, text });
      setR(next); setEditing(false); setMsg("Thanks. Your rating is up.");
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }
  async function remove() {
    setBusy(true);
    try {
      const next = await call<Ratings>("/api/ratings", { activityId }, "DELETE");
      setR(next); setStars(0); setText(""); setEditing(true); setMsg("Removed.");
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }
  async function report(username: string) {
    try {
      await call("/api/ratings/report", { activityId, username, reason });
      setReported(new Set([...reported, username])); setReporting(null); setReason("");
    } catch (e) { setMsg((e as Error).message); }
  }

  const shown = all ? r.reviews : r.reviews.slice(0, 5);
  const others = r.reviews.filter((x) => !x.mine);

  return (
    <section className="detail-section rating-section" id="ratings">
      <h2 className="section-title">Ratings and recommendations</h2>
      {r.count > 0 ? (
        <div className="rating-summary">
          <div className="rating-big">
            <b>{r.avg.toFixed(1)}</b>
            <Stars value={r.avg} size={18} />
            <span className="muted small">{r.count} {r.count === 1 ? "rating" : "ratings"}</span>
          </div>
          <div className="rating-bars" aria-hidden>
            {[5, 4, 3, 2, 1].map((n) => (
              <div key={n} className="rating-bar"><span>{n}</span><i><em style={{ width: `${r.count ? (r.spread[n - 1] / r.count) * 100 : 0}%` }} /></i></div>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted" style={{ marginTop: 0 }}>No ratings yet. {isPlace ? "Been here?" : "Tried it?"} Be the first to tell people what it's like.</p>
      )}

      {!signedIn ? (
        <Link className="btn" href={`/signup?next=/activity/${activityId}`}><Icon name="star" size={16} /> Sign up to rate it</Link>
      ) : editing ? (
        <div className="rate-box">
          <b>{r.mine ? "Change your rating" : isPlace ? "Been here? Rate it" : "Tried it? Rate it"}</b>
          <div className="rate-stars" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
                className={(hover || stars) >= n ? "on" : ""} onMouseEnter={() => setHover(n)} onClick={() => setStars(n)}>
                <Icon name="star" size={30} />
              </button>
            ))}
            <span className="muted small">{WORDS[hover || stars]}</span>
          </div>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={600}
            placeholder={isPlace ? "Recommend it? What should people order, try or know before they go? (optional)" : "Would you recommend it? Any tips for a first-timer? (optional)"} />
          <div className="row">
            <button className="btn primary" disabled={busy || !stars} onClick={save}>{busy ? "Saving…" : r.mine ? "Update" : "Post rating"}</button>
            {r.mine && <button className="btn" onClick={() => { setEditing(false); setStars(r.mine!.stars); setText(r.mine!.text); }}>Cancel</button>}
          </div>
          <p className="muted small" style={{ margin: 0 }}>Shows with your username. Be honest and kind, and only rate places you've been to.</p>
        </div>
      ) : (
        <div className="row">
          <span className="small">You rated it <Stars value={r.mine?.stars ?? 0} size={14} /></span>
          <button className="linkish small" onClick={() => setEditing(true)}>Edit</button>
          <button className="linkish small" onClick={remove} disabled={busy}>Delete</button>
        </div>
      )}
      {msg && <p className="small" style={{ margin: "8px 0 0" }}>{msg}</p>}

      {(others.length > 0 || (r.mine && !editing)) && (
        <ul className="reviews">
          {shown.map((v) => (
            <li key={v.author.username} className="review">
              <Link href={`/u/${v.author.username}`} className="review-who"><Avatar p={v.author} size={32} /><b>{v.author.username}</b></Link>
              <div className="review-body">
                <div className="row" style={{ gap: 8 }}><Stars value={v.stars} size={14} /><span className="muted small">{timeAgo(v.updatedAt)}{v.mine ? " · you" : ""}</span></div>
                {v.text && <p>{v.text}</p>}
                {!v.mine && signedIn && (
                  reported.has(v.author.username)
                    ? <span className="muted small">Reported. Thanks.</span>
                    : reporting === v.author.username
                      ? (
                        <div className="row" style={{ marginTop: 6 }}>
                          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What's wrong with it?" style={{ flex: 1, minWidth: 160 }} />
                          <button className="btn sm dark" onClick={() => report(v.author.username)}>Send</button>
                          <button className="btn sm" onClick={() => setReporting(null)}>Cancel</button>
                        </div>
                      )
                      : <button className="linkish small muted" onClick={() => setReporting(v.author.username)}>Report</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {r.reviews.length > 5 && !all && <button className="linkish small" onClick={() => setAll(true)}>Show all {r.reviews.length}</button>}
    </section>
  );
}
