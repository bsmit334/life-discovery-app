import { filterCss, objectPosition, slidesOf } from "@/lib/postMedia";
import type { PostView } from "@/lib/types";

/** A post's first photo or video, sized for the grid (or larger, for the big places in a profile's own layout). */
export function PostThumb({ p, large }: { p: PostView; large?: boolean }) {
  const s = slidesOf(p)[0];
  const look = { filter: filterCss(s.filter), objectPosition: objectPosition(s) };
  return p.mediaKind === "video"
    ? <video src={`${p.mediaUrl}#t=${s.start ?? 0.1}`} muted playsInline preload="metadata" style={look} />
    : <img src={p.mediaUrl.replace(/w=\d+/, large ? "w=800" : "w=500").replace(/(\?|&)h=\d+/, large ? "$1h=1000" : "$1h=500")} alt="" loading="lazy" draggable={false} style={look} />;
}
