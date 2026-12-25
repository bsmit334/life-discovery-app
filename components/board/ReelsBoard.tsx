"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon from "../Icon";
import { TileMedia, type Item } from "./media";

/** One tall reel tile: muted video plays only while it's on screen. */
function ReelTile({ i, photos, onOpen }: { i: Item; photos: Record<string, string>; onOpen: () => void }) {
  return (
    <button className="sr-tile" onClick={onOpen} aria-label={i.title}>
      <TileMedia i={i} photos={photos} />
      <span className="sr-shade" />
      {i.cover?.kind === "video" && <span className="sr-play"><Icon name="play" size={14} /></span>}
      <span className="sr-title">{i.title}</span>
    </button>
  );
}

/** Full-screen viewer: swipe or scroll up and down through your saved reels, like the Reels tab. */
function ReelViewer({ list, start, onClose }: { list: Item[]; start: number; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(start);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.scrollTo({ top: start * el.clientHeight });
    const vids = [...el.querySelectorAll("video")];
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target as HTMLVideoElement;
      if (e.isIntersecting) { v.play().catch(() => {}); setCur(Number(v.dataset.n)); } else v.pause();
    }), { root: el, threshold: 0.6 });
    vids.forEach((v) => io.observe(v));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    return () => { io.disconnect(); window.removeEventListener("keydown", onKey); };
  }, [start]);

  return (
    <div className="sr-viewer" role="dialog" aria-label="Saved reels">
      <button className="sr-close icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={20} /></button>
      <div className="sr-count">{cur + 1} of {list.length}</div>
      <div className="sr-scroll" ref={box}>
        {list.map((i, n) => (
          <section key={i.id} className="sr-page">
            {i.cover?.kind === "video"
              ? <video data-n={n} src={i.cover.url} loop playsInline muted={false} controls={false} preload="metadata" onClick={(e) => { const v = e.currentTarget; v.paused ? v.play() : v.pause(); }} />
              : i.cover ? <img src={i.cover.url} alt="" /> : null}
            <div className="sr-info">
              <b>{i.title}</b>
              <div className="row">
                {i.cover && i.cover.href !== "#" && <Link href={i.cover.href} className="btn white">Open the post</Link>}
                {i.activityId && <Link href={`/activity/${i.activityId}`} className="btn glass">Open the idea</Link>}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** A board made only of the reels and posts you've saved. */
export default function ReelsBoard({ items, photos }: { items: Item[]; photos: Record<string, string> }) {
  const reels = items.filter((i) => i.cover);
  const [open, setOpen] = useState<number | null>(null);
  if (!reels.length) {
    return (
      <div className="bempty">
        <h2>No saved reels yet</h2>
        <p>Tap the bookmark on any reel or post and it lands here, ready to watch again.</p>
        <Link href="/reels" className="btn primary">Watch Reels</Link>
      </div>
    );
  }
  return (
    <>
      <div className="sr-board">
        {reels.map((i, n) => <ReelTile key={i.id} i={i} photos={photos} onOpen={() => setOpen(n)} />)}
      </div>
      {open !== null && <ReelViewer list={reels} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}
