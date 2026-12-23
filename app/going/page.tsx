import Link from "next/link";
import Nav from "@/components/Nav";
import StoryRow from "@/components/StoryRow";
import Img from "@/components/Img";
import Avatar from "@/components/Avatar";
import { currentCity } from "@/lib/city";
import { listEvents } from "@/lib/cityEvents";
import { eventPhoto } from "@/lib/eventPhoto";
import { cityToday, goingNights, goingOut, nightLabel, type OutSpot, VISIBILITY_LABELS, weekendNights } from "@/lib/going";
import { bigNights } from "@/lib/bigNights";
import { sportsBarsIn } from "@/lib/watch";
import { MIN_HIDDEN } from "@/lib/nameRules";
import { isBar, placeRows, savedPlaces } from "@/lib/saved";
import { PlaceList, SavedList, UsualSpots } from "@/components/PlaceRows";
import { allPublished } from "@/lib/services";
import { pageViewer } from "@/lib/session";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

const names = (people: Profile[]) =>
  people.length === 0 ? "" : people.length === 1 ? people[0].username : people.length === 2 ? `${people[0].username} and ${people[1].username}` : `${people[0].username}, ${people[1].username} and ${people.length - 2} more`;

/** Going out: where people are heading on a night, with names only for friends and people who share with everyone. */
export default async function Page({ searchParams }: { searchParams: Promise<{ when?: string; day?: string }> }) {
  const asked = await searchParams;
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCity();
  const today = cityToday();
  const choices = goingNights(today);
  const weekend = asked.when === "weekend";
  const day = (!weekend && choices.find((n) => n.date === asked.day)) || choices[0];
  const nights = weekend ? weekendNights(today) : [day.date];
  const big = weekend ? undefined : bigNights(today).find((b) => b.date === day.date);
  const [out, events, all, yours, sports] = await Promise.all([
    goingOut(viewer, nights, city.id),
    listEvents(viewer, { city: city.id, from: nights[0], to: nights[nights.length - 1], limit: 120 }).catch(() => []),
    allPublished(city.id),
    u ? savedPlaces(u.id, city.id) : { usual: [], places: [], own: [] },
    big?.game ? sportsBarsIn(city.id, 6) : [],
  ]);
  const used = new Set<string>();
  const evById = new Map(events.map((e) => [e.id, e]));
  const photoOf = (id: string) => { const e = evById.get(id); return e ? eventPhoto(e, all, used).src : undefined; };
  const spotIds = new Set(out.spots.map((s) => s.id));
  const happening = events.filter((e) => !spotIds.has(e.id) && e.kind !== "promotion").slice(0, 12);
  // A place counts as popular once enough people are going to say so. The rest are where friends said they'll be.
  const popular = out.spots.filter((s) => s.count >= MIN_HIDDEN).sort((x, y) => y.count - x.count || x.title.localeCompare(y.title)).slice(0, 10);
  const top = new Set(popular.map((s) => s.id));
  const friends = out.spots.filter((s) => s.followed > 0 && !top.has(s.id));
  const open = out.spots.filter((s) => s.people.length > 0 && !s.followed && !top.has(s.id));
  const usual = new Set(yours.usual.map((p) => p.activityId));
  const saved = yours.places.filter((p) => !usual.has(p.activityId) && !p.city && !p.going.mine.length).sort((x, y) => Number(y.kind === "bars") - Number(x.kind === "bars")).slice(0, 4);
  const shown = new Set([...spotIds, ...usual, ...saved.map((p) => p.activityId)]);
  const sporty = new Set(sports.map((b) => b.id));
  const watchAt = await placeRows(all.filter((a) => sporty.has(a.id)), viewer);
  const bars = await placeRows(all.filter((a) => isBar(a) && !shown.has(a.id) && !sporty.has(a.id)).sort((x, y) => Number(y.category === "nightlife") - Number(x.category === "nightlife") || y.quality - x.quality).slice(0, 12), viewer);
  const pick = weekend ? undefined : day.date;
  const mapHref = `/map?mine=${weekend ? "weekend" : day.date === today ? "tonight" : day.date}`;
  const when = weekend ? "this weekend" : day.label === "Tonight" || day.label === "Tomorrow" ? day.label.toLowerCase() : `on ${day.label}`;
  const forWhen = when.replace(/^on /, "");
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
        <nav className="pills day-pills" aria-label="Which day">
          {choices.map((n, i) => (
            <span key={n.date} style={{ display: "contents" }}>
              <Link href={i ? `/going?day=${n.date}` : "/going"} className={`pill ${!weekend && n.date === day.date ? "on" : ""}`} aria-current={!weekend && n.date === day.date ? "date" : undefined} replace scroll={false}>{n.big ? `${n.big} · ${n.label}` : n.label}</Link>
              {i === 0 && <Link href="/going?when=weekend" className={`pill ${weekend ? "on" : ""}`} aria-current={weekend ? "date" : undefined} replace scroll={false}>This weekend</Link>}
            </span>
          ))}
        </nav>
        {big && (
          <div className="panel stack" style={{ gap: 6 }}>
            <b>{big.name}</b>
            <span className="muted small">{day.label}{big.game ? ` · ${big.game}` : ""}. Say where you&apos;ll be and see where everyone else is going.</span>
            {big.game && <div className="row"><Link href="/watch" className="btn sm">Host a watch party</Link></div>}
          </div>
        )}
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

        {u && <UsualSpots spots={yours.usual} nights={choices} day={pick} />}

        {popular.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Most popular {when}</h2>
            <p className="muted small" style={{ margin: 0 }}>People on Lively who said they&apos;re going. It isn&apos;t a count of who&apos;s there.</p>
            <div className="out-list">{popular.map((s, i) => <Spot key={s.id} s={s} rank={i + 1} />)}</div>
          </section>
        )}
        {friends.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Where people you follow are going</h2>
            <div className="out-list">{friends.map((s) => <Spot key={s.id} s={s} />)}</div>
          </section>
        )}
        {open.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Sharing with everyone</h2>
            <div className="out-list">{open.map((s) => <Spot key={s.id} s={s} />)}</div>
          </section>
        )}
        {out.available && !out.spots.length && (
          <div className="panel stack" style={{ gap: 8 }}>
            <b>Nobody has shared a plan for {big ? big.name : forWhen} yet</b>
            <p className="muted small" style={{ margin: 0 }}>Friends show up here when they tap I&apos;m going. The most popular places show once {MIN_HIDDEN} people are going to one.</p>
            <div className="row">{u ? <Link href="/people" className="btn sm">Find friends</Link> : <Link href="/signup?next=/going" className="btn primary sm">Join Lively</Link>}<Link href={mapHref} className="btn sm">Open the map</Link></div>
          </div>
        )}
        {out.spots.length > 0 && <Link href={mapHref} className="linkish small">See them on the map</Link>}

        {watchAt.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Sports bars near downtown</h2>
            <p className="muted small" style={{ margin: 0 }}>We don&apos;t know what each one is showing, so call ahead. You must be 19 to drink in Ontario.</p>
            <PlaceList places={watchAt} nights={choices} day={pick} signedIn={!!u} />
          </section>
        )}

        {u && saved.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <div className="usual-head"><h2 className="section-title" style={{ margin: 0 }}>Your saved places</h2><Link href="/saved" className="linkish small">See all</Link></div>
            <SavedList places={saved} nights={choices} day={pick} chips={false} />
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
            <PlaceList places={bars} nights={choices} day={pick} signedIn={!!u} />
          </section>
        )}

        <Link href="/new-here" className="out-mine"><b>New to {city.name}?</b><span className="muted small">Where people go and what they do</span></Link>

        <div className="panel stack" style={{ gap: 6 }}>
          <b>Going somewhere that isn't here?</b>
          <p className="muted small" style={{ margin: 0 }}>Plan it with friends at any address, or add the place to Lively so you can say you're going.</p>
          <div className="row"><Link href="/plan/new" className="btn sm">Plan it</Link><Link href="/add?kind=place" className="btn sm">Add the place</Link></div>
        </div>

        <div className="panel stack" style={{ gap: 6 }}>
          <b>How names work</b>
          <p className="muted small" style={{ margin: 0 }}>
            Your friends (people you follow who follow you back) see your name. Everyone else only sees a number, and only once {MIN_HIDDEN} or
            more people are going, so it never points at one person. You can share a plan with everyone, so any member sees your name, or keep it to yourself. Nobody sees a
            plan after the night, only you see your usual spots, and Lively never tracks your location.
            You can block or report anyone from their profile.
          </p>
        </div>
      </div>
    </main>
  );
}
