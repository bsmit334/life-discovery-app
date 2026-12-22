"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { call } from "@/lib/client";
import { filterCss } from "@/lib/postMedia";
import { AUDIENCE_LABEL, PHOTO_MS, wordsOn } from "@/lib/storyStickers";
import type { Story, StoryInsights, StoryRing } from "@/lib/stories";
import AddToHighlight from "../AddToHighlight";
import Avatar from "../Avatar";
import Icon from "../Icon";
import SendTo from "../messages/SendTo";
import StickerLayer from "./StickerLayer";

const QUICK = ["Love this", "I'm in", "So jealous", "Have fun", "Where is this?", "Take me with you"];
const REACTION_WORDS: Record<string, string> = { love: "Liked", in: "I'm in", jealous: "So jealous", fun: "Have fun" };
type Answers = NonNullable<Story["answers"]>;

function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (m < 60) return `${m}m`;
  if (m < 24 * 60) return `${Math.floor(m / 60)}h`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}
export const firstUnseen = (r: StoryRing) => Math.max(0, r.stories.findIndex((s) => !s.seen));

/**
 * Full-screen stories. Tap the right side for the next one and the left for the one before, hold to pause,
 * swipe across for the next person, swipe down to close, swipe up to reply (or see who watched yours).
 */
export default function StoryViewer({ rings, start, archive, onClose, onChanged }: {
  rings: StoryRing[]; start: { ring: number; story: number }; /** Your own past stories: nobody to reply to. */ archive?: boolean; onClose: () => void; /** Something was deleted, muted or shared. */ onChanged?: () => void;
}) {
  const [at, setAt] = useState(start);
  const ring = rings[at.ring];
  const story = ring?.stories[at.story];
  const [pressed, setPressed] = useState(false);
  const [typing, setTyping] = useState(false);
  const [sheet, setSheet] = useState<null | "menu" | "seen" | "highlight" | "send">(null);
  const [asking, setAsking] = useState<{ id: string; prompt: string } | null>(null);
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);
  const [silent, setSilent] = useState(false);
  const [likes, setLikes] = useState<Record<string, string | null>>({});
  const [answers, setAnswers] = useState<Record<string, Answers>>({});
  const [stopped, setStopped] = useState(false);
  const [sure, setSure] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLDivElement>(null);
  const reply = useRef<HTMLInputElement>(null);
  const down = useRef<{ x: number; y: number; t: number } | null>(null);

  const paused = pressed || typing || !!sheet || !!asking || stopped || !ready;
  const flash = useCallback((m: string) => setMsg(m), []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 2400); return () => clearTimeout(t); }, [msg]);

  const goRing = useCallback((n: number) => (n < 0 ? setAt((a) => ({ ...a, story: 0 })) : n >= rings.length ? onClose() : setAt({ ring: n, story: firstUnseen(rings[n]) })), [rings, onClose]);
  const next = useCallback(() => (ring && at.story < ring.stories.length - 1 ? setAt({ ...at, story: at.story + 1 }) : goRing(at.ring + 1)), [ring, at, goRing]);
  const prev = useCallback(() => (at.story > 0 ? setAt({ ...at, story: at.story - 1 }) : at.ring > 0 ? setAt({ ring: at.ring - 1, story: rings[at.ring - 1].stories.length - 1 }) : restart()), [at, rings]); // eslint-disable-line react-hooks/exhaustive-deps
  const played = useRef(0);
  function restart() {
    played.current = 0;
    if (video.current) video.current.currentTime = story?.look.start ?? 0;
  }

  // A new story: start its clock, say you saw it, and fetch the next photo early.
  useEffect(() => {
    if (!story) return;
    played.current = 0;
    if (bar.current) bar.current.style.width = "0%";
    setReady(false); setBroken(false); setText(""); setSure(false); setStopped(false); setAsking(null); setSheet(null);
    if (!ring.isMe && !story.seen) { story.seen = true; ring.seen = ring.stories.every((s) => s.seen); call(`/api/stories/${story.id}/view`).catch(() => {}); }
    const soon = ring.stories[at.story + 1] ?? rings[at.ring + 1]?.stories[0];
    if (soon?.mediaKind === "image") new Image().src = soon.mediaUrl;
  }, [story?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // The clock. Photos last five seconds; videos follow their own time.
  useEffect(() => {
    const v = video.current;
    if (v) { if (paused && ready) v.pause(); else if (!paused) v.play().catch(() => { setSilent(true); v.muted = true; v.play().catch(() => {}); }); }
    if (paused || !story) return;
    let last = performance.now();
    const t = setInterval(() => {
      const nowMs = performance.now();
      const step = Math.min(200, nowMs - last);
      last = nowMs;
      if (document.hidden) return;
      let done: number;
      if (story.mediaKind === "video" && v && !broken) {
        const from = story.look.start ?? 0, to = Math.min(story.look.end ?? Infinity, v.duration || Infinity);
        done = Number.isFinite(to) ? (v.currentTime - from) / Math.max(0.1, to - from) : 0;
        if (v.ended) done = 1;
      } else { played.current += step; done = played.current / PHOTO_MS; }
      if (bar.current) bar.current.style.width = `${Math.min(100, done * 100)}%`;
      if (done >= 1) { clearInterval(t); next(); }
    }, 50);
    return () => clearInterval(t);
  }, [paused, story?.id, broken, ready, next]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (root.current?.querySelector(".modal-back")) return;
      const inField = /^(INPUT|TEXTAREA)$/.test((e.target as HTMLElement)?.tagName);
      if (e.key === "Escape") { if (sheet) setSheet(null); else if (asking) setAsking(null); else if (inField) (e.target as HTMLElement).blur(); else onClose(); }
      else if (inField || sheet || asking) return;
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === " " && (e.target as HTMLElement)?.tagName !== "BUTTON") { e.preventDefault(); setStopped((x) => !x); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    root.current?.focus({ preventScroll: true });
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = was; before?.focus?.({ preventScroll: true }); };
  }, []);
  // Keep the message box above the phone's keyboard.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => root.current?.style.setProperty("--kb", `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);

  if (!story) return null;
  const s = story;
  const mine = ring.isMe;
  const liked = (s.id in likes ? likes[s.id] : s.myReaction ?? null) === "love";
  const onStory = { ...s.answers, ...answers[s.id] };

  function up(e: React.PointerEvent) {
    const d = down.current;
    down.current = null;
    setPressed(false);
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? goRing(at.ring + 1) : goRing(at.ring - 1);
    if (dy > 80) return onClose();
    if (dy < -60) { if (mine) { if (!archive) setSheet("seen"); } else if (s.canReply) reply.current?.focus(); return; }
    if (Math.hypot(dx, dy) > 12 || performance.now() - d.t > 350) return; // that was a hold
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX - box.left < box.width * 0.3) prev(); else next();
  }
  async function like() {
    const on = !liked;
    setLikes({ ...likes, [s.id]: on ? "love" : null });
    try {
      await call("/api/reactions", { kind: "story", id: s.id, reaction: on ? "love" : null });
    } catch (e) {
      setLikes({ ...likes, [s.id]: on ? null : "love" });
      flash((e as Error).message);
    }
  }
  async function send(words: string) {
    if (!words.trim() || busy) return;
    setBusy(true);
    try {
      await call(`/api/stories/${s.id}/reply`, { text: words });
      setText("");
      reply.current?.blur();
      setTyping(false);
      flash(`Sent to ${ring.user.username}`);
    } catch (e) {
      flash((e as Error).message);
    }
    setBusy(false);
  }
  async function respond(stickerId: string, body: { choice?: number; text?: string }) {
    try {
      const r = await call<{ answer: Answers[string] }>(`/api/stories/${s.id}/answer`, { stickerId, ...body });
      setAnswers((a) => ({ ...a, [s.id]: { ...a[s.id], [stickerId]: r.answer } }));
      return true;
    } catch (e) {
      flash((e as Error).message);
      return false;
    }
  }
  const run = async (fn: () => Promise<unknown>, done: string, close?: boolean) => {
    try {
      await fn();
      setSheet(null);
      if (close) { onChanged?.(); onClose(); } else flash(done);
    } catch (e) {
      setSheet(null);
      flash((e as Error).message);
    }
  };
  const alt = [s.caption, ...wordsOn(s.stickers)].filter(Boolean).join(". ") || `Story by ${ring.user.username}`;
  const media = { className: `st-media ${s.look.fit === "cover" ? "cover" : ""}`, style: { filter: filterCss(s.look.filter) } };

  return createPortal(
    <div className="st-root" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Story by ${ring.user.username}`}>
      <button className="st-side left" onClick={prev} aria-label="Previous story"><Icon name="left" size={22} /></button>
      <div className="st-col">
        <div className={`st-stage ${pressed ? "held" : ""}`}>
          {s.mediaKind === "video"
            ? <video key={s.id} ref={video} src={s.mediaUrl} playsInline muted={silent} aria-label={alt} {...media}
                onLoadedMetadata={(e) => { if (s.look.start) e.currentTarget.currentTime = s.look.start; }} onCanPlay={() => setReady(true)} onError={() => { setBroken(true); setReady(true); }} />
            : <img key={s.id} src={s.mediaUrl} alt={alt} draggable={false} {...media} ref={(el) => { if (el?.complete && el.naturalWidth && !ready) setReady(true); }} onLoad={() => setReady(true)} onError={() => { setBroken(true); setReady(true); }} />}
          {!ready && <span className="st-wait" aria-label="Loading" />}
          {broken && <p className="st-broken">{s.mediaKind === "video" ? "This video can't play in this browser." : "This photo couldn't load."}</p>}
          <div className="st-tap" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down.current = { x: e.clientX, y: e.clientY, t: performance.now() }; if (typing) reply.current?.blur(); setPressed(true); }} onPointerUp={up} onPointerCancel={() => { down.current = null; setPressed(false); }} onContextMenu={(e) => e.preventDefault()} />
          <StickerLayer key={`k${s.id}`} stickers={s.stickers} answers={onStory} mine={mine} onVote={(id, choice) => respond(id, { choice }) as unknown as void} onAsk={(id, prompt) => { setAnswer(""); setAsking({ id, prompt }); }} />
          <div className="st-bars" aria-hidden>
            {ring.stories.map((x, i) => <span key={x.id}><i key={`${x.id}${i === at.story}`} ref={i === at.story ? bar : undefined} style={{ width: i < at.story ? "100%" : undefined }} /></span>)}
          </div>
          <div className="st-top">
            <Link href={`/u/${ring.user.username}`} className="st-who"><Avatar p={ring.user} size={34} /><b>{mine ? "Your story" : ring.user.username}</b><span>{ago(s.createdAt)}</span></Link>
            {s.audience !== "followers" && <span className={`st-aud ${s.audience}`}>{s.audience === "close" && <Icon name="star" size={12} />}{AUDIENCE_LABEL[s.audience]}</span>}
            <span className="st-top-end">
              {stopped && <button onClick={() => setStopped(false)} aria-label="Play"><Icon name="play" size={22} /></button>}
              {s.mediaKind === "video" && <button onClick={() => setSilent(!silent)} aria-label={silent ? "Sound on" : "Sound off"}><Icon name={silent ? "muted" : "sound"} size={22} /></button>}
              <button onClick={() => { setSure(false); setSheet("menu"); }} aria-label="More"><Icon name="dots" size={24} /></button>
              <button onClick={onClose} aria-label="Close"><Icon name="x" size={24} /></button>
            </span>
          </div>
          {!typing && (s.caption || (s.activityTitle && !s.stickers.some((k) => k.kind === "place")) || s.mentionsMe) && (
            <div className="st-foot">
              {s.caption && <p>{s.caption}</p>}
              {s.activityId && s.activityTitle && !s.stickers.some((k) => k.kind === "place") && <Link href={`/activity/${s.activityId}`} className="st-chip">{s.activityTitle}</Link>}
              {s.mentionsMe && <Link href={`/stories/new?story=${s.id}`} className="st-chip">Add to your story</Link>}
            </div>
          )}
          {msg && <p className="st-msg" role="status">{msg}</p>}
          {asking && (
            <form className="st-answer" onSubmit={async (e) => { e.preventDefault(); setBusy(true); if (await respond(asking.id, { text: answer })) { setAsking(null); flash("Answer sent. Only they can see it."); } setBusy(false); }}>
              <b>{asking.prompt}</b>
              <input autoFocus value={answer} maxLength={200} onChange={(e) => setAnswer(e.target.value)} placeholder="Type something..." aria-label="Your answer" />
              <div className="row"><button className="btn primary sm" disabled={busy || !answer.trim()}>Send</button><button type="button" className="btn sm" onClick={() => setAsking(null)}>Cancel</button></div>
            </form>
          )}
        </div>
        <div className="st-footer" ref={footer}>
          {typing && s.canReply && (
            <div className="st-quick" onPointerDown={(e) => e.preventDefault()}>{QUICK.map((q) => <button key={q} disabled={busy} onClick={() => send(q)}>{q}</button>)}</div>
          )}
          {mine ? (
            <div className="st-mine">
              {archive ? <span className="muted-w">Only you can see this</span>
                : <button className="st-seen" onClick={() => setSheet("seen")}><Icon name="user" size={18} />{s.views ? `Seen by ${s.views}` : "No views yet"}</button>}
              <button onClick={() => setSheet("highlight")}><Icon name="star" size={20} />Highlight</button>
              {!archive && <Link href="/stories/new"><Icon name="plus" size={20} />Add</Link>}
            </div>
          ) : (
            <form className="st-reply" onSubmit={(e) => { e.preventDefault(); send(text); }}>
              {s.canReply
                ? <input ref={reply} value={text} maxLength={1000} enterKeyHint="send" onChange={(e) => setText(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTimeout(() => setTyping(false), 120)} placeholder={`Reply to ${ring.user.username}...`} aria-label={`Reply to ${ring.user.username}`} />
                : <span className="muted-w">Replies are off</span>}
              {text.trim() ? <button className="st-send" disabled={busy}>Send</button> : (
                <>
                  <button type="button" className={liked ? "liked" : ""} onClick={like} aria-label={liked ? "Unlike" : "Like"} aria-pressed={liked}><Icon name={liked ? "heart" : "heartline"} size={28} /></button>
                  <button type="button" onClick={() => setSheet("send")} aria-label="Send to a friend"><Icon name="share" size={26} /></button>
                </>
              )}
            </form>
          )}
        </div>
        {sheet && sheet !== "send" && <button className="st-dim" aria-label="Close" onClick={() => setSheet(null)} />}
        {sheet === "menu" && (
          <div className="st-sheet sheet-list">
            {mine ? (
              <>
                {!archive && <button onClick={() => setSheet("highlight")}>Add to a highlight</button>}
                <Link href="/stories/settings">Story settings</Link>
                {!archive && <Link href="/stories/archive">Story archive</Link>}
                <button className="bad" onClick={() => (sure ? run(() => call(`/api/stories/${s.id}`, undefined, "DELETE"), "", true) : setSure(true))}>{sure ? "Tap again to delete for good" : "Delete"}</button>
              </>
            ) : (
              <>
                <button className="bad" onClick={() => run(() => call(`/api/stories/${s.id}`), "Reported. A curator will review it.")}>Report</button>
                <button onClick={() => run(() => call("/api/stories/settings", { username: ring.user.username, list: "muted", on: !ring.muted }), "", true)}>{ring.muted ? "Unmute" : "Mute"} {ring.user.username}&apos;s stories</button>
                <Link href={`/u/${ring.user.username}`}>Go to profile</Link>
              </>
            )}
            <button onClick={() => setSheet(null)}>Cancel</button>
          </div>
        )}
        {sheet === "seen" && <Seen story={s} onClose={() => setSheet(null)} />}
        {sheet === "highlight" && <AddToHighlight itemKey={`story:${s.id}`} friendsOnly={s.audience !== "followers"} close={s.audience === "close"} onClose={() => setSheet(null)} onDone={(m) => { setSheet(null); flash(m); }} />}
      </div>
      <button className="st-side right" onClick={next} aria-label="Next story"><Icon name="right" size={22} /></button>
      {sheet === "send" && <SendTo share={{ kind: "story", id: s.id }} onClose={() => setSheet(null)} onDone={flash} />}
    </div>,
    document.body,
  );
}

/** Who watched, who liked it, and what they voted or wrote. Only on your own story. */
function Seen({ story, onClose }: { story: Story; onClose: () => void }) {
  const [d, setD] = useState<StoryInsights | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { call<StoryInsights>(`/api/stories/${story.id}/viewers`, undefined, "GET").then(setD, (e) => setErr(e.message)); }, [story.id]);
  const asks = story.stickers.filter((k) => k.kind === "poll" || k.kind === "question");
  return (
    <div className="st-sheet stack">
      <div className="row between"><b>{d ? `Seen by ${d.viewers.length}${d.likes ? ` · ${d.likes} like${d.likes === 1 ? "" : "s"}` : ""}` : "Seen by"}</b><button className="linkish" onClick={onClose}>Close</button></div>
      {err && <p className="error">{err}</p>}
      {!d && !err && <p className="muted small">Loading...</p>}
      {d && asks.map((k) => {
        const got = d.answers.filter((a) => a.stickerId === k.id);
        if (k.kind === "poll") return <p key={k.id} className="small" style={{ margin: 0 }}><b>{k.question || "Poll"}</b><br />{k.options.map((o, i) => `${o}: ${got.filter((a) => a.choice === i).length}`).join(" · ")}</p>;
        return k.kind === "question" && got.length > 0 ? (
          <div key={k.id} className="st-replies">
            <b className="small">{k.prompt}</b>
            {got.map((a) => <div key={a.profile.id}><span>{a.text}</span><Link href={`/u/${a.profile.username}`} className="muted small">{a.profile.username}</Link><Link href={`/stories/new?text=${encodeURIComponent(`${k.prompt}\n\n${a.text ?? ""}`)}`} className="linkish small">Share answer</Link></div>)}
          </div>
        ) : null;
      })}
      {d?.viewers.length === 0 && <p className="muted small" style={{ margin: 0 }}>Nobody yet. You&apos;ll see who watched it here, and only you can.</p>}
      {d?.viewers.map((v) => {
        const poll = asks.find((k) => k.kind === "poll");
        const voted = poll?.kind === "poll" ? d.answers.find((a) => a.stickerId === poll.id && a.profile.id === v.profile.id) : undefined;
        return (
          <div key={v.profile.id} className="st-person">
            <Link href={`/u/${v.profile.username}`}><Avatar p={v.profile} size={40} /><span><b>{v.profile.username}</b><small className="muted">{voted?.choice !== undefined && poll?.kind === "poll" ? `Voted ${poll.options[voted.choice]}` : v.profile.name}</small></span></Link>
            {v.reaction === "love" ? <span className="st-liked" aria-label="Liked"><Icon name="heart" size={18} /></span> : v.reaction && <span className="muted small">{REACTION_WORDS[v.reaction]}</span>}
            <Link href={`/messages/${v.profile.username}`} className="icon-btn" aria-label={`Message ${v.profile.username}`}><Icon name="chat" size={20} /></Link>
          </div>
        );
      })}
    </div>
  );
}
