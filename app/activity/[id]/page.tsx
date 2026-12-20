import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import Img from "@/components/Img";
import Icon from "@/components/Icon";
import ActionBar from "@/components/ActionBar";
import PinGrid from "@/components/PinGrid";
import { requirePageUser } from "@/lib/session";
import { getActivity, getFeed, listBoard } from "@/lib/services";
import { CATEGORY_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";

const ENERGY = { low: "Low energy", medium: "Medium energy", high: "High energy" };
const SOCIAL = { solo: "Solo", social: "Social", either: "Solo or social" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePageUser();
  const { id } = await params;
  const a = await getActivity(id, u.id);
  if (!a) notFound();
  const feed = await getFeed(u.id);
  const rec = feed.find((r) => r.activity.id === a.id);
  const onBoard = (await listBoard(u.id)).some((b) => b.activityId === a.id);
  const more = feed.filter((r) => r.activity.id !== a.id && (r.activity.category === a.category || r.activity.tags.some((t) => a.tags.includes(t)))).slice(0, 15);

  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <Link href="/discover" className="icon-btn" aria-label="Back" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <article className="closeup">
          <div className="closeup-media"><Img media={a.media} large alt={a.title} /></div>
          <div className="closeup-body">
            <span className="muted small">
              {CATEGORY_LABELS[a.category]}
              {a.isDemo ? " · Demo listing (fictional)" : ""}
              {a.status !== "published" ? ` · ${a.status}` : ""}
            </span>
            <h1 style={{ fontSize: 32 }}>{a.title}</h1>
            <p style={{ fontSize: 16 }}>{a.summary}</p>
            {rec && <div className="why-box"><b>Why you're seeing this:</b> {rec.reasons.join(" · ")}</div>}
            <div className="facts">
              <span className="fact">{a.costText}</span>
              <span className="fact">{a.timeText}</span>
              <span className="fact">{ENERGY[a.energy]}</span>
              <span className="fact">{SOCIAL[a.social]}</span>
              <span className="fact">Skill: {a.skillLevel}</span>
              {a.location && <span className="fact">{a.location}</span>}
            </div>
            <div>
              <h3>How to begin</h3>
              <ol className="steps">{a.howToBegin.map((s) => <li key={s}>{s}</li>)}</ol>
            </div>
            {a.accessibility && <p className="small"><b>Accessibility:</b> {a.accessibility}</p>}
            {a.bookingUrl && <a className="btn" href={a.bookingUrl} target="_blank" rel="noopener noreferrer">Booking & details ↗</a>}
            <div style={{ flex: 1 }} />
            <ActionBar activityId={a.id} onBoard={onBoard} />
            {a.isDemo && <p className="muted small" style={{ margin: 0 }}>Demo listing: prices, times and links are illustrative. Photo via Unsplash.</p>}
          </div>
        </article>
      </div>
      {more.length > 0 && (
        <>
          <h2 className="section-title center">More like this</h2>
          <PinGrid recs={more} />
        </>
      )}
    </main>
  );
}
