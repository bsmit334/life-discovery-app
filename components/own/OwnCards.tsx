import Link from "next/link";
import { smallPhoto } from "@/lib/photoSize";
import { unsplash } from "@/lib/photos";
import { daysAWeek, ownHref, type OwnGuide } from "@/lib/ownKinds";

const PLAIN = { recipe: unsplash("1506368249639-73a05d6f6488", 600, 0.75), program: unsplash("1534438327276-14e5300c3a48", 600, 0.75) };

/** Cards for recipes and plans people wrote: yours, or ones members shared. */
export default function OwnCards({ items, by = false }: { items: OwnGuide[]; by?: boolean }) {
  return (
    <div className="trip-grid prog-grid">
      {items.map((g) => {
        const bits = "ingredients" in g.data
          ? [g.data.time, g.data.serves ? `Serves ${g.data.serves}` : ""]
          : [daysAWeek(g.data), `${g.data.weeks} ${g.data.weeks === 1 ? "week" : "weeks"}`];
        return (
          <Link prefetch={false} key={g.id} href={ownHref(g)} className="trip-card">
            <span className="trip-photo" style={{ backgroundImage: `url(${g.data.photo ? smallPhoto(g.data.photo) : PLAIN[g.kind]})` }} />
            <span className="trip-body">
              <span className="muted small">{[by ? `@${g.by.username}` : g.hidden ? "Hidden by a curator" : g.shared ? "Shared" : "Only you", ...bits].filter(Boolean).join(" · ")}</span>
              <h3>{g.title}</h3>
              {g.data.about && <p className="small">{g.data.about}</p>}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
