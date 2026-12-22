import Link from "next/link";
import { slidesOf } from "@/lib/postMedia";
import type { SkillVideo } from "@/lib/skillVideos";

/** One video as a tile, with who made it. */
export default function VideoTile({ v, href }: { v: SkillVideo; href: string }) {
  const s = slidesOf(v.post)[0];
  const title = v.post.caption.split("\n")[0].trim();
  return (
    <Link prefetch={false} href={href} className="skill-tile" aria-label={`${title || "Video"} by ${v.post.author.username}`}>
      <span className="tile"><video src={`${s.url}#t=${(s.start ?? 0) + 0.1}`} muted playsInline preload="metadata" /><span className="tile-play" aria-hidden>▶︎</span></span>
      {title && <span className="skill-cap">{title}</span>}
      <span className="muted small ellipsis">{v.post.author.username}</span>
    </Link>
  );
}
