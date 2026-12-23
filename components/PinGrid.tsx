"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import Img from "./Img";
import { chooseBoards } from "./SaveSheet";
import { useFeedback } from "./useFeedback";
import { sendEvent, useImpressions } from "./track";
import { cardColumns } from "@/lib/cardColumns";
import type { CardRec } from "@/lib/recommend";

const PAGE = 36;
/** How many columns fit, widest screen first. The same steps are in app/globals.css (.masonry). */
const STEPS = [[1600, 6], [1280, 5], [960, 4], [640, 3], [0, 2]] as const;

/**
 * Photo-first cards, Instagram style: the photo, the title, one line of facts and one Save button.
 * Save puts the idea on the Life Board ("Want to try"). "Not for me" lives in the small menu.
 * The columns are real ones, filled here. CSS columns left big blank spaces on iPhones: Safari keeps the old height
 * when a card changes size after it was first drawn.
 */
export default function PinGrid({ recs, empty, onSaved, even }: { recs: CardRec[]; /** Two across, all the same shape, in straight rows. For short sets, where uneven columns would end far apart. */ even?: boolean; empty?: React.ReactNode; onSaved?: (id: string) => void }) {
  const { done, hidden, act, Toast } = useFeedback();
  const [menu, setMenu] = useState<string | null>(null);
  const seen = useImpressions();
  // Draw a screenful at a time: Home and Explore can hold hundreds of cards, and drawing them
  // all at once is slow on phones. More appear as you scroll near the end.
  const [limit, setLimit] = useState(PAGE);
  const more = useRef<HTMLDivElement>(null);
  // Not known until the page is in a browser. Until then CSS lays the cards out in rows, as many across as fit.
  const [fit, setFit] = useState<number | null>(null);
  useEffect(() => {
    if (even) return;
    const lists = STEPS.map(([w]) => matchMedia(`(min-width: ${w}px)`));
    const set = () => setFit(STEPS[lists.findIndex((l) => l.matches)]?.[1] ?? 2);
    set();
    lists.forEach((l) => l.addEventListener("change", set));
    return () => lists.forEach((l) => l.removeEventListener("change", set));
  }, [even]);
  const shown = recs.slice(0, limit).filter((r) => !hidden.has(r.activity.id));
  // Each card's place depends only on the ones before it, so loading more never moves what's on screen.
  const columns = cardColumns(shown, even ? 1 : fit ?? 2);
  const hasMore = recs.length > limit;
  useEffect(() => setLimit(PAGE), [recs]);
  useEffect(() => {
    const el = more.current;
    if (!el || !hasMore || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setLimit((l) => l + PAGE); }, { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, limit]);
  if (!hasMore && !shown.length) return <>{empty}</>;
  return (
    <>
      <div className={`masonry${even ? " even" : fit ? "" : " wait"}`} style={fit ? { gridTemplateColumns: `repeat(${fit}, minmax(0, 1fr))` } : undefined}>
        {columns.map((column, n) => <div className="pin-col" key={n}>{column.map(({ item: r, at }) => {
          const a = r.activity;
          const saved = done[a.id] === "want_to_try";
          // Skip placeholder text like "Check hours before you go": only real facts earn the line.
          const facts = [a.costText, a.timeText].filter((t) => t && !/^check /i.test(t)).join(" · ");
          return (
            <div className={`pin${r.featured ? " featured" : ""}`} key={a.id} ref={seen} style={fit || even ? undefined : { order: at }} data-activity={a.id} data-slot={r.slot} data-placement={r.featured?.placementId} data-surface={r.featured?.surface}>
              <div className="pin-media">
                <Link prefetch={false} href={`/activity/${a.id}`} aria-label={a.title} onClick={() => r.featured && sendEvent({ type: "featured_click", placementId: r.featured.placementId, surface: r.featured.surface })}><Img media={a.media} alt={a.title} /></Link>
                {r.featured ? <span className="badge featured-badge">{r.featured.label}</span> : r.pick ? <span className="badge pick-badge">Lively Pick</span> : r.slot === "surprise" && <span className="badge">Something different</span>}
                <button
                  className={`pin-save ${saved ? "on" : ""}`}
                  aria-label={saved ? "Saved. Choose boards" : "Save to your Life Board"}
                  aria-pressed={saved}
                  onClick={async () => { if (saved) return chooseBoards({ activityId: a.id }); await act(a.id, "want_to_try"); onSaved?.(a.id); }}
                >
                  <Icon name={saved ? "bookmarked" : "bookmark"} size={20} />
                </button>
              </div>
              <div className="pin-meta">
                <div className="pin-head">
                  <Link prefetch={false} href={`/activity/${a.id}`} className="pin-title" onClick={() => r.featured && sendEvent({ type: "featured_click", placementId: r.featured.placementId, surface: r.featured.surface })}>{a.title}</Link>
                  <button className="pin-more" aria-label="More options" aria-expanded={menu === a.id} onClick={() => setMenu(menu === a.id ? null : a.id)}><Icon name="dots" size={18} /></button>
                </div>
                {r.pick?.note ? <div className="pin-why">{r.pick.note}</div> : facts && <div className="pin-why">{facts}</div>}
                {menu === a.id && (
                  <div className="pin-menu" role="menu">
                    {r.reasons[0] && !r.featured && <p className="pin-reason"><b>Why this?</b> {r.reasons[0]}</p>}
                    <button role="menuitem" onClick={() => { setMenu(null); chooseBoards({ activityId: a.id }); }}>Choose boards</button>
                    <button role="menuitem" onClick={() => { setMenu(null); act(a.id, "not_for_me"); }}>Not for me</button>
                    <button role="menuitem" onClick={() => { setMenu(null); act(a.id, "interested"); }}>More like this</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}</div>)}
      </div>
      {hasMore && (
        <div ref={more} className="center" style={{ padding: "18px 0 28px" }}>
          <button className="btn" onClick={() => setLimit((l) => l + PAGE)}>Show more ideas</button>
        </div>
      )}
      <Toast />
    </>
  );
}
