"use client";
import { useState } from "react";
import { smallPhoto } from "@/lib/photoSize";

/** A real photo of a place with its credit, or a plain tile with its name. Never a stock photo of somewhere else. */
export default function PlacePhoto({ src, by, name }: { src?: string; by?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className="place-tile"><span>{name}</span></span>;
  return (
    <>
      <img src={smallPhoto(src, 500)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      {by && <span className="eat-credit">Photo: {by}</span>}
    </>
  );
}
