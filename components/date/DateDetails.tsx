import type { DateIdea } from "@/lib/dateKinds";
import Icon from "../Icon";
import Img from "../Img";
import { shortDay } from "./DayPick";

/** One idea: its photo, name, and what and where it is. */
export function IdeaRow({ idea: i }: { idea: DateIdea }) {
  const once = i.kind === "event" && i.days.length === 1 ? shortDay(i.days[0]) : "";
  const sub = [once, i.sub, i.kind === "event" && i.timeText].filter(Boolean).join(" · ");
  return (
    <span className="night-row">
      <span className="night-photo">{i.media ? <Img media={i.media} /> : <span className="night-blank"><Icon name="heartline" size={22} /></span>}</span>
      <span style={{ minWidth: 0 }}><b>{i.title}</b>{sub && <span className="muted small" style={{ display: "block" }}>{sub}</span>}</span>
    </span>
  );
}

/** Where and when, once there's a yes. */
export default function DateDetails({ idea, day, calendar }: { idea: DateIdea; day: string; calendar?: string }) {
  const when = new Date(`${day}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" });
  return (
    <div className="date-list">
      <b className="date-when">{[when, idea.timeText].filter(Boolean).join(", ")}</b>
      {idea.href ? <a href={idea.href} style={{ color: "inherit" }}><IdeaRow idea={idea} /></a> : <IdeaRow idea={idea} />}
      {idea.address && <p className="muted small" style={{ margin: 0 }}>{idea.address}</p>}
      <div className="invite-actions">
        {calendar && <a className="btn" href={calendar}>Add to calendar</a>}
        {idea.address && <a className="btn" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(idea.address)}`} target="_blank" rel="noopener noreferrer">Directions</a>}
      </div>
      {!idea.timeText && <p className="muted small" style={{ margin: 0 }}>No time yet, so agree on one together.</p>}
      {idea.kind === "place" && <p className="muted small" style={{ margin: 0 }}>Check the place&apos;s hours before you go.</p>}
    </div>
  );
}
