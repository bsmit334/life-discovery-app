import Link from "next/link";
import Nav from "@/components/Nav";
import StoryRow from "@/components/StoryRow";
import Img from "@/components/Img";
import Avatar from "@/components/Avatar";
import { currentCity } from "@/lib/city";
import { listEvents } from "@/lib/cityEvents";
import { eventPhoto } from "@/lib/eventPhoto";
import { cityToday, goingOut, nightLabel, nightOptions, type OutSpot, VISIBILITY_LABELS, weekendNights } from "@/lib/going";
import { MIN_HIDDEN } from "@/lib/nameRules";
import { isBar, savedPlaces } from "@/lib/saved";
import { SavedList, UsualSpots } from "@/components/PlaceRows";
import { allPublished } from "@/lib/services";
import { pageViewer } from "@/lib/session";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

const names = (people: Profile[]) =>
  people.length === 0 ? "" : people.length === 1 ? people[0].username : people.length === 2 ? `${people[0].username} and ${people[1].username}` : `${people[0].username}, ${people[1].username} and ${people.length - 2} more you know`;

/** Going out: where people are heading tonight or this weekend, with names only for friends. */
export default async function Page({ searchParams }: { searchParams: Promise<{ when?: string }> }) {
  const weekend = (await searchParams).when === "weekend";
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCity();
  const today = cityToday();
  const nights = weekend ? weekendNights(today) : [today];
  const [out, events, all, yours] = await Promise.all([
    goingOut(viewer, nights, city.id),
    listEvents(viewer, { city: city.id, from: nights[0], to: nights[nights.length - 1], limit: 120 }).catch(() => []),
    allPublished(city.id),
    u ? savedPlaces(u.id, city.id) : { usual: [], places: [], own: [] },
  ]);
  const used = new Set<string>();
  const evById = new Map(events.map((e) => [e.id, e]));
  const photoOf = (id: string) => { const e = evById.get(id); return e ? eventPhoto(e, all, used).src : undefined; };
  const spotIds = new Set(out.spots.map((s) => s.id));
  const happening = events.filter((e) => !spotIds.has(e.id) && e.kind !== "promotion").slice(0, 12);
  // A place counts as popular once enough people are going to say so. The rest are where friends said they'll be.
  const popular = out.spots.filter((s) => s.count >= MIN_HIDDEN).sort((x, y) => y.count - x.count || x.title.localeCompare(y.title)).slice(0, 10);
  const top = new Set(popular.map((s) => s.id));
  const named = out.spots.filter((s) => s.people.length > 0 && !top.has(s.id));
  const usual = new Set(yours.usual.map((p) => p.activityId));
  const saved = yours.places.filter((p) => !usual.has(p.activityId) && !p.city && !p.going.mine.length).sort((x, y) => Number(y.kind === "bars") - Number(x.kind === "bars")).slice(0, 4);
  const shown = new Set([...spotIds, ...usual, ...saved.map((p) => p.activityId)]);
  const bars = all.filter((a) => isBar(a) && !shown.has(a.id)).sort((x, y) => Number(y.category === "nightlife") - Number(x.category === "nightlife") || y.quality - x.quality).slice(0, 12);
  const when = weekend ? "this weekend" : "tonight";
  const Spot = ({ s, rank }: { s: OutSpot; rank?: number }) => (
    <Link prefetch={false} href={s.href} className="out-card">
      <div className="out-photo">
        {s.activity ? <Img media={s.activity.media} alt={s.title} /> : <img src={photoOf(s.id) ?? s.image} alt="" loading="lazy" />}
        {rank && <b className="out-rank">{rank}</b>}
      </div>
      <div className="out-body">
        <b className="ellipsis">{s.title}</b>
        {s.sub && <span className="muted small ellipsis">{s.sub}</span>}
        <span className="out-count">{s.count} going{weekend ? ` · ${s.nights.map((n) => nightLabel(n, today)).join(", ")}` : ""}</span>
        {s.people.length > 0 && (
          <span className="out-people">
            <span className="avatar-stack">{s.people.slice(0, 3).map((p) => <Avatar key={p.id} p={p} size={22} />)}</span>
            <span className="small">{names(s.people)}</span>
          </span>
        )}
      </div>
    </Link>
  );

  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/going" />
      <div className="mid stack">
        <div className="center" style={{ margin: "8px 0 2px" }}>
          <h1>Going out</h1>
          <p className="muted" style={{ margin: 0 }}>See where people in {city.name} are heading {when}. Say you're going and your friends can join you.</p>
        </div>
        <nav className="seg" aria-label="When">
          <Link href="/going" className={!weekend ? "on" : ""} replace>Tonight</Link>
          <Link href="/going?when=weekend" className={weekend ? "on" : ""} replace>This weekend</Link>
        </nav>
        <Link href="/plan/new" className="night-cta">
          <span><b>Plan a night out with friends</b><span className="small">Spots close together, everyone votes, one plan.</span></span>
          <span className="btn white sm">Start</span>
        </Link>
        {!out.available && <p className="notice">Going out switches on after a quick database update.</p>}

        {out.mine.length > 0 && (
          <section className="stack" style={{ gap: 8 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Your plans</h2>
            {out.mine.map((m) => (
              <Link key={m.href + m.night} href={m.href} className="out-mine">
                <b>{m.title}</b>
                <span className="muted small">{nightLabel(m.night, today)} · Visible to: {VISIBILITY_LABELS[m.visibility].label}</span>
              </Link>
            ))}
          </section>
        )}

        {u && <UsualSpots spots={yours.usual} nights={nightOptions(today)} />}

        {popular.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Most popular {when}</h2>
            <div className="out-list">{popular.map((s, i) => <Spot key={s.id} s={s} rank={i + 1} />)}</div>
          </section>
        )}
        {named.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Who&apos;s going where</h2>
            <div className="out-list">{named.map((s) => <Spot key={s.id} s={s} />)}</div>
          </section>
        )}
        {out.available && !named.length && !popular.length && (
          <div className="panel stack" style={{ gap: 8 }}>
            <b>Nobody has shared a plan for {when} yet</b>
            <p className="muted small" style={{ margin: 0 }}>Friends show up here when they tap I&apos;m going. The most popular places show once {MIN_HIDDEN} people are going to one.</p>
            <div className="row">{u ? <Link href="/people" className="btn sm">Find friends</Link> : <Link href="/signup?next=/going" className="btn primary sm">Join Lively</Link>}<Link href={`/map?mine=${weekend ? "weekend" : "tonight"}`} className="btn sm">Open the map</Link></div>
          </div>
        )}
        {(named.length > 0 || popular.length > 0) && <Link href={`/map?mine=${weekend ? "weekend" : "tonight"}`} className="linkish small">See them on the map</Link>}

        {u && saved.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <div className="usual-head"><h2 className="section-title" style={{ margin: 0 }}>Your saved places</h2><Link href="/saved" className="linkish small">See all</Link></div>
            <SavedList places={saved} nights={nightOptions(today)} chips={false} />
          </section>
        )}

        {happening.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Happening {when}</h2>
            <div className="out-list">
              {happening.map((e) => (
                <Link prefetch={false} key={e.id} href={`/events/${e.id}`} className="out-card">
                  <div className="out-photo"><img src={photoOf(e.id)} alt="" loading="lazy" /></div>
                  <div className="out-body">
                    <b className="ellipsis">{e.title}</b>
                    <span className="muted small ellipsis">{[weekend ? nightLabel(e.startsOn < today ? today : e.startsOn, today) : "", e.venue, e.timeText].filter(Boolean).join(" · ")}</span>
                    <span className="small">{e.going > 0 ? `${e.going} going` : "Tap to say you're going"}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {bars.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Bars and nights out</h2>
            <p className="muted small" style={{ margin: 0 }}>You must be 19 to drink in Ontario, and some places are 19+ to get in.</p>
            <div className="out-list">
              {bars.map((a) => (
                <Link prefetch={false} key={a.id} href={`/activity/${a.id}`} className="out-card">
                  <div className="out-photo"><Img media={a.media} alt={a.title} /></div>
                  <div className="out-body">
                    <b className="ellipsis">{a.title}</b>
                    <span className="muted small ellipsis">{a.address ?? a.location ?? a.costText}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="panel stack" style={{ gap: 6 }}>
          <b>Going somewhere that isn't here?</b>
          <p className="muted small" style={{ margin: 0 }}>Plan it with friends at any address, or add the place to Lively so you can say you're going.</p>
          <div className="row"><Link href="/plan/new" className="btn sm">Plan it</Link><Link href="/add?kind=place" className="btn sm">Add the place</Link></div>
        </div>

        <div className="panel stack" style={{ gap: 6 }}>
          <b>How names work</b>
          <p className="muted small" style={{ margin: 0 }}>
            Your friends (people you follow who follow you back) see your name. Everyone else only sees a number, and only once {MIN_HIDDEN} or
            more people are going, so it never points at one person. You can make a plan visible to everyone or keep it to yourself. Nobody sees a
            plan after the night, only you see your usual spots, and Lively never tracks your location.
            You can block or report anyone from their profile.
          </p>
        </div>
      </div>
    </main>
  );
}
