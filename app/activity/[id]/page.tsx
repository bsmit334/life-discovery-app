import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import Img from "@/components/Img";
import Icon from "@/components/Icon";
import ActionBar from "@/components/ActionBar";
import OutLink from "@/components/OutLink";
import PinGrid from "@/components/PinGrid";
import { requirePageUser } from "@/lib/session";
import { getActivity, getFeed, listBoard, recordView } from "@/lib/services";
import { postsForActivity } from "@/lib/social";
import { CATEGORY_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";

const ENERGY = { low: "Low energy", medium: "Medium energy", high: "High energy" };
const SOCIAL = { solo: "Solo", social: "Social", either: "Solo or social" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePageUser();
  const { id } = await params;
  const a = await getActivity(id, u.id);
  if (!a) notFound();
  if (a.status === "published") await recordView(u.id, a.id);
  const feed = await getFeed(u.id);
  const rec = feed.find((r) => r.activity.id === a.id);
  const onBoard = (await listBoard(u.id)).some((b) => b.activityId === a.id);
  const posts = await postsForActivity(a.id, u.id);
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
              {a.isDemo ? " · Demo listing (fictional)" : a.permission === "listing" ? " · Real place in London" : ""}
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
              {a.location && !a.address && <span className="fact">{a.location}</span>}
            </div>
            <div>
              <h3>How to begin</h3>
              <ol className="steps">{a.howToBegin.map((s) => <li key={s}>{s}</li>)}</ol>
            </div>
            {a.accessibility && <p className="small"><b>Accessibility:</b> {a.accessibility}</p>}
            {a.address && (
              <div className="place-box">
                <div><b>📍 {a.address}</b></div>
                <div className="row">
                  {a.website && <OutLink activityId={a.id} className="btn dark sm" href={a.website}>Website ↗</OutLink>}
                  {a.lat != null && <OutLink activityId={a.id} className="btn sm" href={`https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}`}>Directions ↗</OutLink>}
                  {a.lat != null && <Link className="btn sm" href={`/map?place=${a.id}`}>See on map</Link>}
                </div>
                <p className="muted small" style={{ margin: 0 }}>Check the website for current hours and prices.</p>
              </div>
            )}
            {a.bookingUrl && !a.address && <OutLink activityId={a.id} className="btn" href={a.bookingUrl}>Booking & details ↗</OutLink>}
            {posts.length > 0 && (
              <div>
                <h3>Posts here</h3>
                <div className="post-strip">
                  {posts.map((p) => (
                    <Link key={p.id} href={`/p/${p.id}`} className="tile" aria-label={`Post by ${p.author.username}`}>
                      {p.mediaKind === "video" ? <video src={`${p.mediaUrl}#t=0.1`} muted playsInline preload="metadata" /> : <img src={p.mediaUrl.replace(/w=\d+/, "w=300")} alt="" loading="lazy" />}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            <div style={{ flex: 1 }} />
            <ActionBar activityId={a.id} onBoard={onBoard} />
            {a.isDemo && <p className="muted small" style={{ margin: 0 }}>Demo listing: prices, times and links are illustrative. Photo via Unsplash.</p>}
            {a.permission === "listing" && <p className="muted small" style={{ margin: 0 }}>Illustrative photo via Unsplash. Location © OpenStreetMap contributors.</p>}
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
