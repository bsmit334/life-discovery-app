"use client";
import Link from "next/link";
import Icon from "./Icon";
import Img from "./Img";
import { useFeedback } from "./useFeedback";
import { useImpressions } from "./track";
import type { Recommendation } from "@/lib/recommend";

export default function PinGrid({ recs, empty }: { recs: Recommendation[]; empty?: React.ReactNode }) {
  const { done, hidden, act, save, Toast } = useFeedback();
  const seen = useImpressions();
  const shown = recs.filter((r) => !hidden.has(r.activity.id));
  if (!shown.length) return <>{empty}</>;
  return (
    <>
      <div className="masonry">
        {shown.map((r) => {
          const a = r.activity;
          const d = done[a.id];
          return (
            <div className="pin" key={a.id} ref={seen} data-activity={a.id} data-slot={r.slot}>
              <div className="pin-media">
                <Link href={`/activity/${a.id}`} aria-label={a.title}><Img media={a.media} alt={a.title} /></Link>
                {r.slot === "surprise" && <span className="badge">Something different</span>}
                {r.slot === "adjacent" && <span className="badge">Related to what you liked</span>}
                <div className="pin-overlay">
                  <div className="top">
                    <Link href={`/activity/${a.id}`} className="pin-label">{a.costText}</Link>
                    <button className={`btn ${d === "want_to_try" ? "dark" : "primary"}`} onClick={() => act(a.id, "want_to_try")}>
                      {d === "want_to_try" ? "Saved" : "Want to try"}
                    </button>
                  </div>
                  <Link href={`/activity/${a.id}`} style={{ flex: 1 }} aria-hidden tabIndex={-1} />
                  <div className="bottom">
                    <button className="icon-btn" title="Not for me" aria-label="Not for me" onClick={() => act(a.id, "not_for_me")}><Icon name="x" size={18} /></button>
                    <button className="icon-btn" title="Save to Curious" aria-label="Save" onClick={() => save(a.id)}><Icon name={d === "saved" ? "check" : "board"} size={18} /></button>
                    <button className="icon-btn" title="Interested" aria-label="Interested" onClick={() => act(a.id, "interested")} style={d === "interested" ? { color: "var(--accent)" } : undefined}><Icon name="heart" size={18} /></button>
                  </div>
                </div>
              </div>
              <div className="pin-meta">
                <Link href={`/activity/${a.id}`} className="pin-title">{a.title}</Link>
                <div className="pin-why">{r.reasons[0]}</div>
                <div className="pin-quick">
                  <button className={d === "not_for_me" ? "done" : ""} onClick={() => act(a.id, "not_for_me")} aria-label="Not for me">✕</button>
                  <button className={d === "interested" ? "done" : ""} onClick={() => act(a.id, "interested")} aria-label="Interested">♥</button>
                  <button className={`try ${d === "want_to_try" ? "done" : ""}`} onClick={() => act(a.id, "want_to_try")}>{d === "want_to_try" ? "Saved" : "Try"}</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Toast />
    </>
  );
}
