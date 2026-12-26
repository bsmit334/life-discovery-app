"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call, timeAgo } from "@/lib/client";
import type { HomePost } from "@/lib/homeMix";
import { slidesOf } from "@/lib/postMedia";
import type { PostView } from "@/lib/types";
import Avatar from "../Avatar";
import Icon from "../Icon";
import { announceSaved, chooseBoards, useSaveChanged } from "../SaveSheet";
import PostMedia, { TrimmedVideo } from "../PostMedia";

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
