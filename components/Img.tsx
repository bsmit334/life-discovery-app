"use client";
import { useState } from "react";
import type { Media } from "@/lib/types";

/** Photo with a graceful fallback (offline, or no photo yet). */
export default function Img({ media, large, className, alt = "" }: { media: Media; large?: boolean; className?: string; alt?: string }) {
  const [failed, setFailed] = useState(false);
  const src = large ? media.large || media.url : media.url;
  if (!src || failed) {
    return <div className={`fallback ${className ?? ""}`} style={{ background: media.gradient }}><span aria-hidden>{media.emoji}</span></div>;
  }
  return <img src={src} alt={alt} className={className} loading={large ? "eager" : "lazy"} onError={() => setFailed(true)} />;
}
