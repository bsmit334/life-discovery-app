"use client";
// The stack itself: drag a card right or left (finger or mouse), use the buttons, or the arrow keys.
// Scrolling down on a card shows more about it, so up and down is left to the browser (touch-action: pan-y).
import { useEffect, useRef, useState, type PointerEvent as Pointer } from "react";
import { KIND_LABELS, letGo, type SwipeCard } from "@/lib/swipeKinds";
import { OfficialPlayer } from "../home/MediaCard";
import Icon from "../Icon";
import SafetyNote from "../SafetyNote";
import "./swipe.css";

interface Props {
  cards: SwipeCard[];
  /** How many of the stack are answered, and how many there are. */
  at: number;
  total: number;
  onAnswer: (card: SwipeCard, yes: boolean) => void;
  onUndo?: () => void;
  yesLabel?: string;
  /** Home: one short card. A tap opens that card's own page, and the arrow keys are left alone unless it has focus. */
  onOpen?: (card: SwipeCard) => void;
  /** Home: the last button opens the full stack, starting with the card on top. */
  onFull?: (card: SwipeCard) => void;
  /** An extra button in the details, like "Choose boards". */
  extra?: (card: SwipeCard) => React.ReactNode;
}
type Going = { card: SwipeCard; way: 1 | -1; from: number };

export default function Stack({ cards, at, total, onAnswer, onUndo, yesLabel = "Save", onOpen, onFull, extra }: Props) {
  const [going, setGoing] = useState<Going[]>([]);
  const [said, setSaid] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const top = cards.find((c) => !going.some((g) => g.card.key === c.key));
  const next = cards.filter((c) => c !== top && !going.some((g) => g.card.key === c.key))[0];

  function go(card: SwipeCard, yes: boolean, from = 0) {
    setGoing((g) => [...g.filter((x) => x.card.key !== card.key), { card, way: yes ? 1 : -1, from }]);
    setSaid(`${yes ? (yesLabel === "Save" ? "Saved" : "Yes to") : "Skipped"} ${card.title}`);
    onAnswer(card, yes);
  }
  const undo = () => { setGoing([]); setSaid("Took the last one back"); onUndo?.(); };
  const scroller = () => box.current?.querySelector<HTMLElement>(".sw-card.top .sw-scroll");
  const more = () => { const s = scroller(); if (s) s.scrollTo({ top: s.scrollTop > 40 ? 0 : s.clientHeight * 0.8, behavior: "smooth" }); };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector(".modal-back, .sw-match") || (e.target as Element | null)?.closest?.("input, textarea, select, [role=menu]")) return;
      if (onOpen && !box.current?.contains(document.activeElement)) return;
      const s = scroller();
      if (e.key === "ArrowRight" && top) go(top, true);
      else if (e.key === "ArrowLeft" && top) go(top, false);
      else if (e.key === "ArrowDown" && s && !onOpen) s.scrollBy({ top: 220, behavior: "smooth" });
      else if (e.key === "ArrowUp" && s && !onOpen) s.scrollBy({ top: -220, behavior: "smooth" });
      else if ((e.key === "Backspace" || e.key === "z" || e.key === "u") && at > 0 && onUndo) undo();
      else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (!e.repeat || e.key === "ArrowDown" || e.key === "ArrowUp") keys.current(e); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  const shown = [...(next ? [{ card: next, role: "next" as const }] : []), ...(top ? [{ card: top, role: "top" as const }] : []), ...going.map((g) => ({ card: g.card, role: "going" as const, g }))];
  return (
    <div className={`sw ${onOpen ? "sw-home" : ""}`} ref={box} role="group" aria-label={`Card ${Math.min(at + 1, total)} of ${total}`}>
      <div className="sw-stack">
        {shown.map((x) => (
          <Card key={x.card.key} card={x.card} role={x.role} going={"g" in x ? x.g : undefined} yesLabel={yesLabel} short={!!onOpen} extra={extra} progress={x.role === "top" ? { at, total } : undefined}
            onGo={(yes, from) => go(x.card, yes, from)} onGone={() => setGoing((g) => g.filter((y) => y.card.key !== x.card.key))} onTap={() => (onOpen ? onOpen(x.card) : more())} />
        ))}
      </div>
      <div className="sw-buttons">
        {onUndo && <button type="button" className="sw-btn small" onClick={undo} disabled={at === 0} aria-label="Take the last one back"><Icon name="undo" size={20} /></button>}
        <button type="button" className="sw-btn no" onClick={() => top && go(top, false)} disabled={!top} aria-label={top ? `Skip ${top.title}` : "Skip"}><Icon name="x" size={28} /></button>
        <button type="button" className="sw-btn yes" onClick={() => top && go(top, true)} disabled={!top} aria-label={top ? `${yesLabel} ${top.title}` : yesLabel}><Icon name={yesLabel === "Save" ? "bookmarked" : "heart"} size={28} /></button>
        <button type="button" className="sw-btn small" onClick={() => (onFull ? top && onFull(top) : more())} disabled={!top} aria-label={onFull ? "Swipe full screen" : "More about this"}><Icon name={onFull ? "resize" : "down"} size={20} /></button>
      </div>
      {!onOpen && <p className="sw-keys muted small">Arrow keys work too: right to {yesLabel.toLowerCase()}, left to skip, down for more.</p>}
      <span className="sr-only" role="status">{said}</span>
    </div>
  );
}

function Card({ card: c, role, going, yesLabel, short, progress, extra, onGo, onGone, onTap }: {
  card: SwipeCard; role: "top" | "next" | "going"; going?: Going; yesLabel: string; short: boolean; progress?: { at: number; total: number };
  extra?: Props["extra"]; onGo: (yes: boolean, from: number) => void; onGone: () => void; onTap: () => void;
}) {
  const el = useRef<HTMLElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; on: boolean; dx: number; trail: { x: number; t: number }[] } | null>(null);
  const moved = useRef(false);
  const [broken, setBroken] = useState(false);
  const place = (dx: number) => {
    const s = el.current!.style;
    s.setProperty("--dx", `${dx}px`);
    s.setProperty("--yes", String(Math.max(0, Math.min(1, dx / 90))));
    s.setProperty("--no", String(Math.max(0, Math.min(1, -dx / 90))));
  };
  function down(e: Pointer) {
    if (role !== "top" || !e.isPrimary || e.button !== 0) return;
    moved.current = false;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, dx: 0, trail: [{ x: e.clientX, t: e.timeStamp }] };
  }
  function move(e: Pointer) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.on) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag.current = null; return; } // reading, not swiping
      if (Math.abs(dx) < 8) return;
      d.on = moved.current = true;
      el.current!.setPointerCapture(d.id);
      el.current!.classList.add("held");
    }
    d.dx = dx;
    d.trail = [...d.trail.filter((p) => e.timeStamp - p.t < 90), { x: e.clientX, t: e.timeStamp }];
    place(dx);
  }
  function up(e: Pointer, cancelled = false) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.on) return;
    el.current!.classList.remove("held");
    const first = d.trail[0];
    const speed = (e.clientX - first.x) / Math.max(1, e.timeStamp - first.t);
    const out = cancelled ? null : letGo(d.dx, speed, el.current!.clientWidth);
    if (out) onGo(out === "yes", d.dx);
    else place(0);
  }
  // Back in the stack after an undo or a failed send: no leftovers from the drag.
  useEffect(() => { if (role !== "going") place(0); }, [role]);
  const style = going ? ({ "--from": `${going.from}px`, "--way": going.way } as React.CSSProperties) : undefined;
  return (
    <article ref={el} className={`sw-card ${role}`} style={style} inert={role !== "top"} aria-hidden={role !== "top" || undefined}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => up(e, true)} onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false; } }}
      onAnimationEnd={(e) => { if (going && e.target === el.current) onGone(); }}>
      <div className="sw-scroll" tabIndex={-1}>
        <div className="sw-face" onClick={onTap}>
          {broken ? <div className="sw-plain" /> : <img src={c.photo} alt="" draggable={false} referrerPolicy="no-referrer" decoding="async" loading={short ? "lazy" : undefined} onError={() => setBroken(true)} />}
          {progress && <div className="sw-dots" aria-hidden>{Array.from({ length: progress.total }, (_, i) => <i key={i} className={i < progress.at ? "past" : i === progress.at ? "now" : ""} />)}</div>}
          <div className="sw-words">
            <span className="sw-kind">{KIND_LABELS[c.kind]}</span>
            <h2>{c.title}</h2>
            {c.line && <p>{c.line}</p>}
            {!short && <span className="sw-hint">Scroll for more <Icon name="down" size={12} /></span>}
          </div>
        </div>
        {!short && (
          <div className="sw-more">
            {c.about && <p>{c.about}</p>}
            {c.video && role !== "next" && (
              <div>
                <div className="sw-video"><OfficialPlayer v={c.video} active={role === "top"} auto={false} /></div>
                <p className="muted small" style={{ margin: 0 }}>{c.video.what} from <a href={`https://www.youtube.com/watch?v=${c.video.yt}`} target="_blank" rel="noopener" className="linkish">{c.video.by} on YouTube</a></p>
              </div>
            )}
            {c.facts.length > 0 && <dl>{c.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
            {c.steps.length > 0 && <><h3>How to begin</h3><ol className="steps">{c.steps.map((s) => <li key={s}>{s}</li>)}</ol></>}
            <SafetyNote title={c.title} category={c.category} tags={c.tags} />
            {c.why && <p className="muted small">{c.why}</p>}
            <div className="row">
              {extra?.(c)}
              <a className="btn sm" href={c.href} target="_blank" rel="noopener">Full page</a>
            </div>
            {c.credit && <p className="muted small" style={{ margin: 0 }}>Photo: <a href={c.credit.url} target="_blank" rel="noopener noreferrer" className="linkish">{c.credit.label}</a></p>}
          </div>
        )}
      </div>
      <span className="sw-stamp yes" aria-hidden>{yesLabel === "Save" ? "Save" : "Yes"}</span>
      <span className="sw-stamp no" aria-hidden>Skip</span>
    </article>
  );
}
