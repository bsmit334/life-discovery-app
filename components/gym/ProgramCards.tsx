import Link from "next/link";
import { levelText, programHref, type Program } from "@/lib/programs";
import { unsplash } from "@/lib/photos";

/** Program cards: photo, how much it asks of you, and what it's for. */
export default function ProgramCards({ items }: { items: Program[] }) {
  return (
    <div className="trip-grid prog-grid">
      {items.map((p) => (
        <Link key={p.id} href={programHref(p)} className="trip-card">
          <span className="trip-photo" style={{ backgroundImage: `url(${unsplash(p.photo, 600, 0.75)})` }} />
          <span className="trip-body">
            <span className="muted small">{p.days} days a week · {p.weeks.length} weeks · {levelText(p)}</span>
            <h3>{p.title}</h3>
            <p className="small">{p.summary}</p>
          </span>
        </Link>
      ))}
    </div>
  );
}
