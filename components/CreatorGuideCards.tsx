import { smallPhoto } from "@/lib/photoSize";
import Link from "next/link";

export type GuideCard = { id: string; title: string; photo?: string; stops: number; kind: "list" | "day"; by?: string; draft?: boolean };

/** A row of a creator's guides (profile, place pages). */
export default function CreatorGuideCards({ guides, title = "Guides" }: { guides: GuideCard[]; title?: string }) {
  if (!guides.length) return null;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <span className="muted small" style={{ padding: "0 4px" }}>{title}</span>
      <div className="guide-cards">
        {guides.map((g) => (
          <Link key={g.id} href={`/g/${g.id}`} className="guide-card">
            <div className="gc-img" style={g.photo ? { backgroundImage: `url(${smallPhoto(g.photo)})` } : undefined} />
            <div className="gc-text">
              <b>{g.title}</b>
              <span className="muted small">{g.kind === "day" ? "Day plan" : "Guide"} · {g.stops} spot{g.stops === 1 ? "" : "s"}{g.by ? ` · @${g.by}` : ""}{g.draft ? " · Draft" : ""}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
