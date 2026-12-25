import { smallPhoto } from "@/lib/photoSize";
import Link from "next/link";
import type { CityEventView } from "@/lib/cityEvents";
import { dateLabel } from "./format";

/** What's on, the few that fit this person best. Each one says why it's here. */
export default function ForYouEvents({ items }: { items: { e: CityEventView; why?: string; photo: string }[] }) {
  return (
    <section style={{ marginBottom: 18 }}>
      <h2 className="section-title">Picked for you</h2>
      <div className="shelf">
        {items.map(({ e, why, photo }) => (
          <Link prefetch={false} key={e.id} href={`/events/${e.id}`} className="shelf-card wk-card">
            <div className="wk-photo"><img src={smallPhoto(photo, 480)} alt="" loading="lazy" referrerPolicy="no-referrer" /></div>
            <div className="pin-title">{e.title}</div>
            <div className="pin-why">{[dateLabel(e.startsOn, e.endsOn), e.venue].filter(Boolean).join(" · ")}</div>
            {why && <div className="pin-why">{why}</div>}
          </Link>
        ))}
      </div>
    </section>
  );
}
