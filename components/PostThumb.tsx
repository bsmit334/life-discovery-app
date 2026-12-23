import { filterCss, objectPosition, slidesOf } from "@/lib/postMedia";
import type { PostView } from "@/lib/types";

/** A post's first photo or video, sized for the grid. */
export function PostThumb({ p }: { p: PostView }) {
  const s = slidesOf(p)[0];
  const look = { filter: filterCss(s.filter), objectPosition: objectPosition(s) };
  return p.mediaKind === "video"
    ? <video src={`${p.mediaUrl}#t=${s.start ?? 0.1}`} muted playsInline preload="metadata" style={look} />
    : <img src={p.mediaUrl.replace(/w=\d+/, "w=500").replace(/(\?|&)h=\d+/, "$1h=500")} alt="" loading="lazy" draggable={false} style={look} />;
}
