import type { CSSProperties } from "react";
import type { Slide } from "@/lib/postMedia";

/** A video as a tile: its still picture if it has one (much quicker), or its first frame. */
export default function VideoStill({ s, style }: { s: Slide; style?: CSSProperties }) {
  return s.poster
    ? <img src={s.poster} alt="" loading="lazy" draggable={false} style={style} />
    : <video src={`${s.url}#t=${s.start ?? 0.1}`} muted playsInline preload="metadata" style={style} />;
}
