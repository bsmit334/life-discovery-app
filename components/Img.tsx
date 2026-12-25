"use client";
import { useState } from "react";
import { smallPhoto } from "@/lib/photoSize";
import type { Media } from "@/lib/types";

/** Photo with a graceful fallback (offline, or no photo yet). */
export default function Img({ media, large, wait, className, alt = "" }: { media: Media; large?: boolean; /** Further down the page: fetch it when it's near. */ wait?: boolean; className?: string; alt?: string }) {
  const [failed, setFailed] = useState(false);
  const [siteFailed, setSiteFailed] = useState(false);
  // Cards ask for a small copy first, and fall back to the full photo if a site won't make one.
  const [full, setFull] = useState(false);
  const usual = large ? smallPhoto(media.large || media.url || "", 1000) || undefined : media.url && smallPhoto(media.url, 480);
  if (media.site && !siteFailed) {
    const small = full ? media.site.image : smallPhoto(media.site.image, large ? 960 : 500);
    return <img src={small} alt={alt} className={`${className ?? ""} site-photo`} loading={large && !wait ? "eager" : "lazy"} fetchPriority={large && !wait ? "high" : undefined} referrerPolicy="no-referrer" decoding="async" onError={() => (small !== media.site!.image ? setFull(true) : setSiteFailed(true))} />;
  }
  const src = usual;
  if (!src || failed) {
    // No photo that matches yet: a plain colour tile with the name, never an unrelated picture.
    return <div className={`fallback tile-text ${className ?? ""}`} style={{ background: media.gradient }} role="img" aria-label={alt}>{alt && <span>{alt}</span>}</div>;
  }
  return <img src={src} alt={alt} className={className} loading={large && !wait ? "eager" : "lazy"} fetchPriority={large && !wait ? "high" : undefined} decoding="async" onError={() => setFailed(true)} />;
}
