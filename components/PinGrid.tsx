"use client";
import Link from "next/link";
import { useState } from "react";
import Icon from "./Icon";
import Img from "./Img";
import { useFeedback } from "./useFeedback";
import { useImpressions } from "./track";
import type { Recommendation } from "@/lib/recommend";

/**
 * Photo-first cards, Instagram style: the photo, the title, one line of facts and one Save button.
 * Save puts the idea on the Life Board ("Want to try"). "Not for me" lives in the small menu.
 */
export default function PinGrid({ recs, empty, onSaved }: { recs: Recommendation[]; empty?: React.ReactNode; onSaved?: (id: string) => void }) {
  const { done, hidden, act, Toast } = useFeedback();
  const [menu, setMenu] = useState<string | null>(null);
  const seen = useImpressions();
  const shown = recs.filter((r) => !hidden.has(r.activity.id));
  if (!shown.length) return <>{empty}</>;
  return (
    <>
      <div className="masonry">
        {shown.map((r) => {
          const a = r.activity;
          const saved = done[a.id] === "want_to_try";
          // Skip placeholder text like "Check hours before you go": only real facts earn the line.
          const facts = [a.costText, a.timeText].filter((t) => t && !/^check /i.test(t)).join(" · ");
          return (
            <div className="pin" key={a.id} ref={seen} data-activity={a.id} data-slot={r.slot}>
              <div className="pin-media">
                <Link href={`/activity/${a.id}`} aria-label={a.title}><Img media={a.media} alt={a.title} /></Link>
                {r.slot === "surprise" && <span className="badge">Something different</span>}
                <button
                  className={`pin-save ${saved ? "on" : ""}`}
                  aria-label={saved ? "Saved to your Life Board" : "Save to your Life Board"}
                  aria-pressed={saved}
                  disabled={saved}
                  onClick={async () => { await act(a.id, "want_to_try"); onSaved?.(a.id); }}
                >
                  <Icon name={saved ? "bookmarked" : "bookmark"} size={20} />
                </button>
              </div>
              <div className="pin-meta">
                <div className="pin-head">
                  <Link href={`/activity/${a.id}`} className="pin-title">{a.title}</Link>
                  <button className="pin-more" aria-label="More options" aria-expanded={menu === a.id} onClick={() => setMenu(menu === a.id ? null : a.id)}><Icon name="dots" size={18} /></button>
                </div>
                {facts && <div className="pin-why">{facts}</div>}
                {menu === a.id && (
                  <div className="pin-menu" role="menu">
                    <button role="menuitem" onClick={() => { setMenu(null); act(a.id, "not_for_me"); }}>Not for me</button>
                    <button role="menuitem" onClick={() => { setMenu(null); act(a.id, "interested"); }}>More like this</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <Toast />
    </>
  );
}
