"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call, timeAgo } from "@/lib/client";
import type { HomePost } from "@/lib/homeMix";
import type { VideoCard } from "@/lib/officialVideos";
import { slidesOf } from "@/lib/postMedia";
import type { PostView } from "@/lib/types";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { announceSaved, chooseBoards, useSaveChanged } from "../SaveSheet";
import PostMedia, { TrimmedVideo } from "../PostMedia";

/** Long enough on screen that someone is looking, not scrolling past. The player is heavy, so it waits for that. */
const SETTLE_MS = 600;

/**
 * An official video in YouTube's own player. Until it's the one on screen it's only a picture.
 * YouTube's rules for this player: nothing drawn on top of it, one playing at a time, only while it's visible,
 * and it must be told which site it's on (so no "noreferrer" here). Fills its parent, which sets the shape.
 */
export function OfficialPlayer({ v, active, auto, first }: { v: Pick<VideoCard, "yt" | "title" | "what">; active: boolean; auto: boolean; first?: boolean }) {
  const [on, setOn] = useState(false);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (!active) { setOn(false); setAsked(false); return; }
    if (!auto) return;
    const t = setTimeout(() => setOn(true), SETTLE_MS);
    return () => clearTimeout(t);
  }, [active, auto]);
  const title = `${v.title}: ${v.what}`;
  // Started by itself: no sound. Started by a tap: with sound.
  const src = `https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&mute=${asked ? 0 : 1}&playsinline=1&rel=0&loop=1&playlist=${v.yt}`;
  return on || asked
    ? <iframe src={src} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    : <button onClick={() => setAsked(true)} aria-label={`Play ${title}`}><Still yt={v.yt} first={!!first} /><span className="hf-play"><Icon name="play" size={24} /></span></button>;
}

export function OfficialCard({ v, active, auto, first }: { v: VideoCard; active: boolean; auto: boolean; first: boolean }) {
  return (
    <article className={`hf-card ${v.tall ? "tall" : ""}`} data-media={v.yt} aria-label={`${v.title}: ${v.what}`}>
      <div className="hf-frame">{v.tall && <img className="hf-glow" src={`https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg`} alt="" aria-hidden loading={first ? "eager" : "lazy"} />}<OfficialPlayer v={v} active={active} auto={auto} first={first} /></div>
      <div className="hf-do">
        <Link prefetch={false} href={v.href}><b>{v.title}</b><span>{v.facts}</span></Link>
        <Link prefetch={false} href={v.href} className="btn primary sm">{v.go}</Link>
      </div>
      <p className="hf-from">{v.what} from <a href={`https://www.youtube.com/watch?v=${v.yt}`} target="_blank" rel="noopener">{v.by} on YouTube</a></p>
    </article>
  );
}

/** YouTube's own still. The big one doesn't exist for every video; then a tiny grey one comes back instead. */
function Still({ yt, first }: { yt: string; first: boolean }) {
  const [small, setSmall] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const check = () => { const n = img.current?.naturalWidth; if (n && n <= 120) setSmall(true); };
  useEffect(() => { if (img.current?.complete) (img.current.naturalWidth ? check : () => setSmall(true))(); }, []);
  return <img ref={img} src={`https://i.ytimg.com/vi/${yt}/${small ? "hqdefault" : "maxresdefault"}.jpg`} alt="" loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} onLoad={check} onError={() => setSmall(true)} />;
}

/** A member's post, with what you could do about it underneath. */
export function PostedCard({ item, active, near, auto, first, muted, mine, more, onMore, onMute, onMenu, onSend, flash }: {
  item: HomePost; active: boolean; near: boolean; auto: boolean; first: boolean; muted: boolean; mine: boolean;
  /** What's under "See more", if anything. */ more?: string; onMore: () => void; onMute: () => void; onMenu: (p: PostView) => void; onSend: (p: PostView) => void; flash: (m: string) => void;
}) {
  const p = item.post;
  const [like, setLike] = useState({ on: p.liked, n: p.likes });
  const [saved, setSaved] = useState(item.saved);
  const [paused, setPaused] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const isVideo = p.mediaKind === "video";
  /** Wide and square videos keep their shape. Tall ones take the usual one, so the page isn't all one video. */
  const shape = isVideo && (p.aspect === "16:9" || p.aspect === "1:1") ? p.aspect.replace(":", " / ") : undefined;
  const play = active && !paused;
  const tapped = useRef(false);

  useEffect(() => {
    const el = box.current?.querySelector("video");
    if (!el) return;
    if (play && (auto || tapped.current)) el.play().catch(() => {});
    else el.pause();
  }, [play, auto, near]);
  // The same count Reels keeps: two seconds on screen is a view, for the creator's totals.
  const viewed = useRef(false);
  useEffect(() => {
    if (!active || mine || viewed.current) return;
    const t = setTimeout(() => { viewed.current = true; fetch(`/api/posts/${p.id}/view`, { method: "POST" }).catch(() => {}); }, 2000);
    return () => clearTimeout(t);
  }, [active, mine, p.id]);

  function tap() {
    const el = box.current?.querySelector("video");
    if (!el) return;
    if (el.paused) { tapped.current = true; setPaused(false); el.play().catch(() => {}); } else { setPaused(true); el.pause(); }
  }
  async function toggleLike() {
    const was = like;
    setLike({ on: !was.on, n: was.n + (was.on ? -1 : 1) });
    try {
      const r = await call<{ liked: boolean; likes: number }>(`/api/posts/${p.id}/like`, { like: !was.on });
      setLike({ on: r.liked, n: r.likes });
    } catch (e) { setLike(was); flash((e as Error).message); }
  }
  useSaveChanged((t, on) => { if (t.postId === p.id) setSaved(on); });
  async function save() {
    if (saved) return chooseBoards({ postId: p.id });
    setSaved(true);
    try { await call(`/api/posts/${p.id}/save`); announceSaved({ postId: p.id }); }
    catch (e) { setSaved(false); flash((e as Error).message); }
  }

  const idea = item.idea;
  return (
    <article className="hf-card posted" aria-label={`Post by ${p.author.username}`}>
      <header className="hf-who">
        <Link prefetch={false} href={`/u/${p.author.username}`}><Avatar p={p.author} size={34} /><span><b>{p.author.username}</b>{p.sponsored && <small>Paid partnership</small>}</span></Link>
        <button className="icon-btn" onClick={() => onMenu(p)} aria-label="More"><Icon name="dots" size={20} /></button>
      </header>
      <div className={`hf-media ${isVideo ? "video" : ""} ${shape ? "shaped" : ""}`} style={shape ? { aspectRatio: shape } : undefined} data-media={p.id} ref={box}>
        {isVideo ? (
          <>
            {near && <TrimmedVideo s={slidesOf(p)[0]} muted={muted} loop playsInline preload={active || first ? "auto" : "metadata"} onClick={tap} />}
            {near && !(play && (auto || tapped.current)) && <button className="hf-play" onClick={tap} aria-label="Play"><Icon name="play" size={24} /></button>}
            <button className="hf-mute" onClick={onMute} aria-label={muted ? "Turn sound on" : "Turn sound off"}><Icon name={muted ? "muted" : "sound"} size={16} /></button>
          </>
        ) : <PostMedia post={{ ...p, aspect: p.aspect ?? "4:5" }} fit="cover" imgProps={{ loading: first ? "eager" : "lazy" }} />}
      </div>
      <div className="hf-acts">
        <button className={`icon-btn hf-like ${like.on ? "liked" : ""}`} onClick={toggleLike} aria-pressed={like.on} aria-label={like.n > 0 ? `Like, ${like.n} so far` : "Like"}><Icon name={like.on ? "heart" : "heartline"} size={25} />{like.n > 0 && <span className="hf-n">{like.n}</span>}</button>
        <Link prefetch={false} className="icon-btn" href={`/p/${p.id}#comments`} aria-label="Comments"><Icon name="chat" size={24} /></Link>
        <button className="icon-btn" onClick={() => onSend(p)} aria-label="Send to a friend"><Icon name="share" size={23} /></button>
        <button className="icon-btn hf-save" onClick={save} aria-pressed={saved} aria-label={saved ? "Saved. Choose boards" : "Save to your Life Board"}><Icon name={saved ? "bookmarked" : "bookmark"} size={23} /></button>
      </div>
      {p.caption && <p className="hf-caption"><Link prefetch={false} href={`/u/${p.author.username}`}><b>{p.author.username}</b></Link> <Link prefetch={false} href={`/p/${p.id}`}>{p.caption}</Link></p>}
      {more && <button className="post-more hf-see" onClick={onMore}><Icon name="note" size={20} /><span><b>See more</b><span className="ellipsis">{more}</span></span><Icon name="right" size={16} /></button>}
      <span className="hf-ago">{timeAgo(p.createdAt)}</span>
      {idea && (
        <div className="hf-do boxed">
          <Link prefetch={false} href={idea.href}><b>{idea.title}</b><span>{[idea.cost, idea.time, idea.where].filter(Boolean).join(" · ") || "See details"}</span></Link>
          <Link prefetch={false} href={idea.href} className="btn primary sm">Try it too</Link>
        </div>
      )}
    </article>
  );
}
