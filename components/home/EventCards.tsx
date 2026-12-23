import Link from "next/link";
import type { HomeEvent } from "@/lib/homeMix";
import { dateLabel } from "../events/format";

/** A sideways row of events, for Home. `from`: anything that started before this day is "Now on". */
export default function EventCards({ events, from }: { events: HomeEvent[]; from: string }) {
  return (
    <div className="shelf">
      {events.map((e) => (
        <Link prefetch={false} key={e.id} href={`/events/${e.id}`} className="shelf-card wk-card">
          <div className="wk-photo">
            <img src={e.photo} alt="" loading="lazy" referrerPolicy="no-referrer" />
            {e.startsOn < from
              ? <span className="wk-date">Now on</span>
              : <span className="wk-date"><b>{new Date(`${e.startsOn}T12:00:00`).getDate()}</b>{new Date(`${e.startsOn}T12:00:00`).toLocaleDateString("en-CA", { month: "short" })}</span>}
          </div>
          <div className="pin-title">{e.title}</div>
          <div className="pin-why">{[dateLabel(e.startsOn, e.endsOn), e.venue, e.priceText].filter(Boolean).join(" · ")}</div>
        </Link>
      ))}
    </div>
  );
}
