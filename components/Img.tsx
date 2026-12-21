"use client";
import { useState } from "react";
import type { Media } from "@/lib/types";

/** Photo with a graceful fallback (offline, or no photo yet). */
export default function Img({ media, large, className, alt = "" }: { media: Media; large?: boolean; className?: string; alt?: string }) {
  const [failed, setFailed] = useState(false);
  const [siteFailed, setSiteFailed] = useState(false);
  const usual = large ? media.large || media.url : media.url;
  if (media.site && !siteFailed) {
    return <img src={media.site.image} alt={alt} className={`${className ?? ""} site-photo`} loading={large ? "eager" : "lazy"} referrerPolicy="no-referrer" onError={() => setSiteFailed(true)} />;
  }
  const src = usual;
  if (!src || failed) {
    // No photo that matches yet: a plain colour tile with the name, never an unrelated picture.
    return <div className={`fallback tile-text ${className ?? ""}`} style={{ background: media.gradient }} role="img" aria-label={alt}>{alt && <span>{alt}</span>}</div>;
  }
  return <img src={src} alt={alt} className={className} loading={large ? "eager" : "lazy"} onError={() => setFailed(true)} />;
}
