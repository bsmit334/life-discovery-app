import { smallPhoto } from "@/lib/photoSize";
import Link from "next/link";
import type { CityEventView } from "@/lib/cityEvents";
import { dateLabel } from "./format";

/** "From Lively partners": a few promoted events, always labelled. */
export default function PartnerShelf({ items, heading = "From Lively partners" }: { items: { e: CityEventView; photo: string }[]; heading?: string }) {
  if (!items.length) return null;
  return (
    <section style={{ marginBottom: 18 }}>
      <div className="row between">
        <h2 className="section-title">{heading}</h2>
        <span className="muted small">Promoted</span>
      </div>
      <div className="shelf">
        {items.map(({ e, photo }) => (
          <Link prefetch={false} key={e.id} href={`/events/${e.id}`} className="shelf-card wk-card">
            <div className="wk-photo">
              <img src={smallPhoto(photo, 480)} alt="" loading="lazy" referrerPolicy="no-referrer" />
              <span className="promo-tag on-photo">{e.partnerPaid ? "Sponsored" : "Lively partner"}</span>
            </div>
            <div className="pin-title">{e.title}</div>
            <div className="pin-why">{[dateLabel(e.startsOn, e.endsOn), e.venue, e.partner].filter(Boolean).join(" · ")}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}
