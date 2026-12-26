"use client";
import { useEffect, useRef, useState } from "react";
import type { SwipeCard } from "@/lib/swipeKinds";
import Icon from "../Icon";

/**
 * An official video in YouTube's own player. Only a picture until someone presses play.
 * YouTube's rules for this player: nothing drawn on top of it, one playing at a time, only while it's visible,
 * and it must be told which site it's on (so no "noreferrer" here). Fills its parent, which sets the shape.
 */
export default function OfficialPlayer({ v, active }: { v: NonNullable<SwipeCard["video"]>; active: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => { if (!active) setOn(false); }, [active]);
  const title = `${v.title}: ${v.what}`;
  return on
    ? <iframe src={`https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&playsinline=1&rel=0&loop=1&playlist=${v.yt}`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
    : <button onClick={() => setOn(true)} aria-label={`Play ${title}`}><Still yt={v.yt} /><span className="hf-play"><Icon name="play" size={24} /></span></button>;
}

/** YouTube's own still. The big one doesn't exist for every video; then a tiny grey one comes back instead. */
function Still({ yt }: { yt: string }) {
  const [small, setSmall] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const check = () => { const n = img.current?.naturalWidth; if (n && n <= 120) setSmall(true); };
  useEffect(() => { if (img.current?.complete) (img.current.naturalWidth ? check : () => setSmall(true))(); }, []);
  return <img ref={img} src={`https://i.ytimg.com/vi/${yt}/${small ? "hqdefault" : "maxresdefault"}.jpg`} alt="" loading="lazy" onLoad={check} onError={() => setSmall(true)} />;
}
