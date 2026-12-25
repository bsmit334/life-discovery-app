"use client";
import { useRef, useState, type CSSProperties, type VideoHTMLAttributes } from "react";
import { filterCss, objectPosition, slidesOf, type Slide } from "@/lib/postMedia";
import { smallPhoto } from "@/lib/photoSize";
import Icon from "./Icon";

/** A video that plays only between its trim points, with its filter and framing. */
export function TrimmedVideo({ s, style, ...rest }: { s: Slide; style?: CSSProperties } & VideoHTMLAttributes<HTMLVideoElement>) {
  const start = s.start ?? 0;
  return (
    <video
      {...rest}
      poster={s.poster}
      src={s.url + (start ? `#t=${start}` : "")}
      style={{ filter: filterCss(s.filter), objectPosition: objectPosition(s), ...style }}
      onLoadedMetadata={(e) => { if (start) e.currentTarget.currentTime = start; }}
      onTimeUpdate={(e) => {
        const v = e.currentTarget;
        if ((s.end && v.currentTime >= s.end) || v.currentTime < start - 0.25) v.currentTime = start;
      }}
    />
  );
}

export function SlideMedia({ s, video, imgProps, style }: { s: Slide; video?: VideoHTMLAttributes<HTMLVideoElement>; imgProps?: React.ImgHTMLAttributes<HTMLImageElement>; style?: CSSProperties }) {
  if (s.kind === "video") return <TrimmedVideo s={s} style={style} {...video} />;
  return <img src={smallPhoto(s.url, 1000)} alt="" {...imgProps} style={{ filter: filterCss(s.filter), objectPosition: objectPosition(s), ...style }} />;
}

/** All of a post's photos/videos: one, or a swipeable carousel with dots like Instagram. */
export default function PostMedia({ post, video, imgProps, fit = "contain" }: {
  post: { mediaKind: "image" | "video"; mediaUrl: string; slides?: Slide[]; aspect?: string };
  video?: VideoHTMLAttributes<HTMLVideoElement>;
  imgProps?: React.ImgHTMLAttributes<HTMLImageElement>;
  fit?: "contain" | "cover";
}) {
  const slides = slidesOf(post);
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const go = (n: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };
  const ratio = post.aspect ? post.aspect.replace(":", " / ") : undefined;
  const [aw, ah] = (post.aspect ?? "4:5").split(":").map(Number);
  // Fit inside 82% of the screen height without losing the chosen shape.
  const boxStyle = { "--pm-shape": ratio ?? "4 / 5", aspectRatio: ratio ?? (slides.length > 1 ? "4 / 5" : undefined), width: ratio || slides.length > 1 ? `min(100%, calc(82vh * ${aw / ah}))` : undefined } as CSSProperties;
  const style: CSSProperties = { objectFit: post.aspect || fit === "cover" ? "cover" : "contain" };
  if (slides.length === 1) {
    return <div className="pm-one" style={boxStyle}><SlideMedia s={slides[0]} video={video} imgProps={imgProps} style={style} /></div>;
  }
  return (
    <div className="pm-carousel" style={boxStyle}>
      <div className="pm-track" ref={track} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {slides.map((s, n) => <div className="pm-slide" key={n}><SlideMedia s={s} video={video} imgProps={{ ...imgProps, loading: n ? "lazy" : undefined }} style={{ objectFit: "cover" }} /></div>)}
      </div>
      {i > 0 && <button type="button" className="pm-arrow left" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); go(i - 1); }}><Icon name="left" size={16} /></button>}
      {i < slides.length - 1 && <button type="button" className="pm-arrow right" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); go(i + 1); }}><Icon name="right" size={16} /></button>}
      <div className="pm-dots" aria-hidden>{slides.map((_, n) => <span key={n} className={n === i ? "on" : ""} />)}</div>
      <span className="pm-count">{i + 1}/{slides.length}</span>
    </div>
  );
}
