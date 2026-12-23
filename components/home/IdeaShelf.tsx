"use client";
import Link from "next/link";
import type { CardRec } from "@/lib/recommend";
import Img from "../Img";
import { useImpressions } from "../track";

/** A sideways row of ideas on Home. Counts what was really on screen, so those step back next time. */
export default function IdeaShelf({ title, recs }: { title: string; recs: CardRec[] }) {
  const seen = useImpressions();
  if (!recs.length) return null;
  return (
    <>
      <h2 className="section-title">{title}</h2>
      <div className="shelf">
        {recs.map((r) => (
          <Link prefetch={false} key={r.activity.id} href={`/activity/${r.activity.id}`} className="shelf-card" ref={seen} data-activity={r.activity.id} data-slot={r.slot}>
            <Img media={r.activity.media} alt={r.activity.title} />
            <div className="pin-title">{r.activity.title}</div>
            <div className="pin-why">{r.activity.costText}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
