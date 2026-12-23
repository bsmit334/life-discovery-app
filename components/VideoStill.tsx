import type { CSSProperties } from "react";
import type { Slide } from "@/lib/postMedia";

/** A video as a tile: its still picture if it has one (much quicker), or its first frame. */
export default function VideoStill({ s, style, className }: { s: Slide; className?: string; style?: CSSProperties }) {
  return s.poster
    ? <img src={s.poster} alt="" loading="lazy" draggable={false} className={className} style={style} />
    : <video src={`${s.url}#t=${s.start ?? 0.1}`} muted playsInline preload="metadata" className={className} style={style} />;
}
