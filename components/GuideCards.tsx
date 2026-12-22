import Link from "next/link";
import type { Activity } from "@/lib/types";

/** A clean grid of guide or place cards (server-rendered). */
export default function GuideCards({ items, meta }: { items: Activity[]; meta?: (a: Activity) => string }) {
  return (
    <div className="trip-grid">
      {items.map((a) => (
        <Link prefetch={false} key={a.id} href={`/activity/${a.id}`} className="trip-card">
          <span className="trip-photo" style={{ backgroundImage: `url(${a.media.url})` }} />
          <span className="trip-body">
            <span className="muted small">{meta ? meta(a) : a.timeText}</span>
            <h2>{a.title}</h2>
            <p className="small">{a.summary}</p>
          </span>
        </Link>
      ))}
    </div>
  );
}
