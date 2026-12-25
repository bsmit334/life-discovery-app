import { smallPhoto } from "@/lib/photoSize";
import VideoStill from "@/components/VideoStill";
import { slidesOf } from "@/lib/postMedia";
import type { Metadata } from "next";
import Link from "next/link";
import CitySwitcher from "@/components/CitySwitcher";
import Img from "@/components/Img";
import Nav from "@/components/Nav";
import { PlaceList } from "@/components/PlaceRows";
import { RatingBadge } from "@/components/Stars";
import { currentCity } from "@/lib/city";
import { listEvents } from "@/lib/cityEvents";
import { topRated } from "@/lib/community";
import { cityToday, addDays, goingNights, goingOut, nightLabel } from "@/lib/going";
import { MIN_HIDDEN } from "@/lib/nameRules";
import { isBar, placeRows } from "@/lib/saved";
import { activitiesByIds, allPublished } from "@/lib/services";
import { pageViewer } from "@/lib/session";
import { mapPosts } from "@/lib/social";
import type { Activity } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New here? Where people go · Lively", description: "New to the city? See where people go, what members rate highest, and good places to start." };

const h2 = { margin: 0 };

/** For someone new to a city: what members actually do there, then our own picks, clearly told apart. */
export default async function Page() {
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCity();
  const today = cityToday();
  const nights = goingNights(today);
  const [out, rated, posts, all, events] = await Promise.all([
    goingOut(viewer, [today, addDays(today, 13)], city.id),
    topRated(city.id, 8),
    mapPosts(viewer, city.id),
    allPublished(city.id),
    listEvents(viewer, { city: city.id, from: today, to: addDays(today, 13), limit: 30 }).catch(() => []),
  ]);
  const popular = out.spots.filter((s) => s.count >= MIN_HIDDEN).sort((x, y) => y.count - x.count || x.title.localeCompare(y.title)).slice(0, 8);
  // Ratings come back as stored: these are the same listings with their real photos.
  const ratedAs = await activitiesByIds(rated.map((r) => r.activity.id));
  const strip = posts.filter((p) => !p.isDemo && !p.author.isDemo).slice(0, 12); // our own sample posts aren't what people are doing
  const used = new Set([...popular.map((p) => p.id), ...rated.map((r) => r.activity.id)]);
  // Real places with a photo of the place itself come first, then our own quality score.
  const best = (test: (a: Activity) => boolean) =>
    all.filter((a) => !used.has(a.id) && a.lat != null && !!a.address && test(a)).sort((x, y) => Number(!!y.media.site) - Number(!!x.media.site) || y.quality - x.quality).slice(0, 4);
  const groups = await Promise.all([
    { title: "For a night out", href: "/map?filter=nightlife", test: isBar },
    { title: "To eat", href: "/map?filter=food", test: (a: Activity) => a.category === "food" && !isBar(a) },
    { title: "To see and learn", href: "/map?filter=learning", test: (a: Activity) => a.category === "learning" || a.category === "creative" },
    { title: "To get outside and moving", href: "/map?filter=active", test: (a: Activity) => a.category === "movement" },
  ].map(async (g) => ({ ...g, rows: await placeRows(best(g.test), viewer) })));
  const soon = events.filter((e) => e.kind !== "promotion").slice(0, 6);
  const quiet = !popular.length && !rated.length && !strip.length;

  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid stack">
        <div className="center" style={{ margin: "8px 0 2px" }}>
          <h1>New to {city.name}?</h1>
          <p className="muted" style={{ margin: 0 }}>Where people go, what they rate highest, and good places to start.</p>
        </div>
        <div className="row" style={{ justifyContent: "center" }}><CitySwitcher /></div>

        {popular.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={h2}>Where people are going</h2>
            <p className="muted small" style={{ margin: 0 }}>People on Lively who said they&apos;ll be there in the next two weeks.</p>
            <div className="out-list">
              {popular.map((s, i) => (
                <Link prefetch={false} key={s.id} href={s.href} className="out-card">
                  <div className="out-photo">{s.activity ? <Img media={s.activity.media} alt={s.title} /> : s.image && <img src={smallPhoto(s.image, 480)} alt="" loading="lazy" />}<b className="out-rank">{i + 1}</b></div>
                  <div className="out-body"><b className="ellipsis">{s.title}</b><span className="muted small ellipsis">{s.sub}</span><span className="out-count">{s.count} going · {s.nights.slice(0, 3).map((n) => nightLabel(n, today)).join(", ")}</span></div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {rated.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={h2}>Rated highest by members</h2>
            <div className="out-list">
              {rated.map((r) => { const a = ratedAs.get(r.activity.id) ?? r.activity; return (
                <Link prefetch={false} key={a.id} href={`/activity/${a.id}`} className="out-card">
                  <div className="out-photo"><Img media={a.media} alt={a.title} /></div>
                  <div className="out-body"><b className="ellipsis">{a.title}</b><span className="muted small ellipsis">{a.address ?? a.location ?? a.costText}</span><RatingBadge avg={r.avg} count={r.count} /></div>
                </Link>
              ); })}
            </div>
          </section>
        )}

        {strip.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={h2}>What people are doing</h2>
            <div className="post-strip">
              {strip.map((p) => (
                <Link prefetch={false} key={p.id} href={`/p/${p.id}`} className="tile" aria-label={`Post by ${p.author.username}`}>
                  {p.mediaKind === "video" ? <VideoStill s={slidesOf(p)[0]} /> : <img src={p.mediaUrl.replace(/w=\d+/, "w=300")} alt="" loading="lazy" />}
                </Link>
              ))}
            </div>
          </section>
        )}

        {quiet && <p className="muted" style={{ margin: 0 }}>Not many members have shared what they do in {city.name} yet, so here&apos;s where we&apos;d start.</p>}
        <h2 className="section-title" style={{ ...h2, marginTop: 14 }}>Good places to start</h2>
        <p className="muted small" style={{ margin: 0 }}>Picked by Lively, not ranked by how many people go.</p>
        {groups.filter((g) => g.rows.length).map((g) => (
          <section key={g.title} className="stack" style={{ gap: 10 }}>
            <div className="usual-head"><b>{g.title}</b><Link href={g.href} className="linkish small">More on the map</Link></div>
            <PlaceList places={g.rows} nights={nights} signedIn={!!u} />
          </section>
        ))}

        {soon.length > 0 && (
          <section className="stack" style={{ gap: 8 }}>
            <div className="usual-head"><h2 className="section-title" style={h2}>Happening soon</h2><Link href="/events" className="linkish small">See all</Link></div>
            {soon.map((e) => <Link prefetch={false} key={e.id} href={`/events/${e.id}`} className="out-mine"><b>{e.title}</b><span className="muted small">{nightLabel(e.startsOn < today ? today : e.startsOn, today)}</span></Link>)}
          </section>
        )}
        <div className="row" style={{ justifyContent: "center" }}><Link href="/going" className="btn sm">Going out tonight</Link><Link href="/travel" className="btn sm">Day trips</Link></div>
      </div>
    </main>
  );
}
