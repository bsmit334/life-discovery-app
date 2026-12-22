"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ShapeId } from "@/lib/boardTheme";
import { SHAPE_MIX, collageSpans, fillSections, scrapbookPages, type ProfileDesign, type ProfileSection } from "@/lib/profileDesign";
import type { PostView } from "@/lib/types";
import Icon from "../Icon";
import { SHAPE_CLIP } from "../board/Looks";
import { PostThumb } from "../ProfileView";

const EVEN = new Set<string>(["circle", "blob", "burst", "star", "heart"]);
const shapeAt = (s: ProfileSection, i: number, own?: ShapeId): ShapeId => (s.shape === "mix" ? own ?? SHAPE_MIX[i % SHAPE_MIX.length] : s.shape);

/** One post, cut into its shape. */
function Cut({ p, shape, style, tape }: { p: PostView; shape: ShapeId; style?: React.CSSProperties; tape?: boolean }) {
  const corners = shape === "rect" || shape === "round" || shape === "polaroid";
  return (
    <Link href={`/p/${p.id}`} prefetch={false} className="pf-cell" style={style} aria-label={p.caption.slice(0, 60) || "Post"}>
      <span className={`pf-cut sh-${shape} ${EVEN.has(shape) ? "even" : ""}`} style={SHAPE_CLIP[shape]}><PostThumb p={p} large /></span>
      {tape && corners && <span className="pf-tape" aria-hidden />}
      {p.pinned && corners && <span className="tile-pin" title="Pinned"><Icon name="tack" size={18} /></span>}
      {p.mediaKind === "video" && (corners ? <span className="tile-badge"><Icon name="reels" size={18} /></span> : <span className="pf-play"><Icon name="play" size={26} /></span>)}
      {corners && p.mediaKind !== "video" && (p.slides?.length ?? 0) > 1 && <span className="tile-badge"><Icon name="stack" size={18} /></span>}
      {p.status === "hidden" && <span className="tile-hidden">Hidden</span>}
    </Link>
  );
}

export function SectionPosts({ section: s, posts }: { section: ProfileSection; posts: PostView[] }) {
  const plain = s.shape === "rect" ? "plain" : "";
  if (s.layout === "collage") {
    const spans = collageSpans(posts.length);
    return <div className={`pf-collage ${plain}`}>{posts.map((p, i) => <Cut key={p.id} p={p} shape={shapeAt(s, i)} style={{ gridColumn: `span ${spans[i][0]}`, gridRow: `span ${spans[i][1]}` }} />)}</div>;
  }
  if (s.layout === "cutouts") {
    let at = 0;
    return (
      <div className="pf-pages">
        {scrapbookPages(posts.length).map((page, n) => {
          const here = posts.slice(at, (at += page.places.length));
          return (
            <div key={n} className="pf-page" style={{ aspectRatio: `100 / ${page.h}` }}>
              {here.map((p, i) => {
                const b = page.places[i];
                return <Cut key={p.id} p={p} shape={shapeAt(s, i, b.shape)} tape={b.tape} style={{ left: `${b.x}%`, top: `${(b.y / page.h) * 100}%`, width: `${b.w}%`, height: `${(b.h / page.h) * 100}%`, rotate: `${b.r}deg`, zIndex: b.z }} />;
              })}
            </div>
          );
        })}
      </div>
    );
  }
  return <div className={`pf-${s.layout} ${plain}`}>{posts.map((p, i) => <Cut key={p.id} p={p} shape={shapeAt(s, i)} />)}</div>;
}

/** Someone's posts the way they arranged them. `tools` adds the owner's controls while they're designing. */
export default function DesignedPosts({ design, posts, tools }: { design: ProfileDesign; posts: PostView[]; tools?: (s: ProfileSection, i: number, count: number) => ReactNode }) {
  return (
    <div className="pf-sections">
      {fillSections(design, posts).map(({ section, posts: own }, i) => (own.length || tools ? (
        <section key={section.id} className={`pf-section ${tools ? "editing" : ""}`} aria-label={section.title || (section.kind === "videos" ? "Videos" : "Posts")}>
          {tools?.(section, i, own.length)}
          {section.title && <h2 className="pf-title">{section.title}</h2>}
          {own.length > 0 && <SectionPosts section={section} posts={own} />}
        </section>
      ) : null))}
    </div>
  );
}
