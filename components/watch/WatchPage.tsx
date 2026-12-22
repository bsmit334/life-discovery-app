"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { at12, LEAGUES, partyTitle, startLine, trailerUrl, type Game, type LeagueId, type Movie } from "@/lib/watchKinds";
import type { DrawnLook } from "@/lib/poster";
import { dateLabel, monthLabel } from "../events/format";
import Icon from "../Icon";
import Poster from "../invite/Poster";

export type WatchTab = "tv" | "movies" | "live";
export interface LiveGame { id: string; title: string; date: string; endsOn?: string; timeText: string; venue: string; going: number }
const LOOKS: DrawnLook[] = ["night", "coral", "forest", "sky", "lime"];
const PAGE = 20;

const longDay = (d: string, today: string) => (d === today ? "Today" : new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" }));

function DateBox({ date }: { date: string }) {
  const d = new Date(`${date}T12:00:00`);
  return (
    <div className="ev-date">
      <i>{d.toLocaleDateString("en-CA", { weekday: "short" })}</i>
      <b>{d.getDate()}</b>
      <span>{d.toLocaleDateString("en-CA", { month: "short" })}</span>
    </div>
  );
}

/** Games on TV, new movies and games to go to. Every one is a tap away from inviting friends. */
export default function WatchPage({ games, movies, live, today, checked, cityName, initialTab }: {
  games: Game[]; movies: Movie[]; live: LiveGame[]; today: string; checked: string; cityName: string; initialTab: WatchTab;
}) {
  const [tab, setTab] = useState<WatchTab>(initialTab);
  const [league, setLeague] = useState<LeagueId>("big");
  const [more, setMore] = useState(1);
  const shown = useMemo(() => games.filter((g) => (league === "all" ? true : league === "big" ? g.big : g.league === league)), [games, league]);
  const next = games.find((g) => g.big);
  const list = shown.slice(0, more * PAGE);
  const out = movies.filter((m) => m.date <= today);
  const soon = movies.filter((m) => m.date > today);
  const checkedOn = new Date(`${checked}T12:00:00`).toLocaleDateString("en-CA", { month: "long", day: "numeric" });

  function go(t: WatchTab) {
    setTab(t);
    window.history.replaceState(null, "", t === "tv" ? "/watch" : `/watch?tab=${t}`);
  }

  let last = "";
  const month = (d: string) => { const m = monthLabel(d); return m === last ? null : <h2 className="section-title watch-month">{(last = m)}</h2>; };

  const poster = (m: Movie) => (
    <li key={m.id}>
      <Link prefetch={false} href={`/watch/new?movie=${m.id}`} className="watch-movie">
        <Poster thumb look={LOOKS[movies.indexOf(m) % LOOKS.length]} plan={{ title: m.title, planDate: m.date, timeText: "", motif: "film" }} />
        <b>{m.title}</b>
        <span className="muted small">{m.kind}</span>
        <span className="watch-cta">Go with friends</span>
      </Link>
      <a className="linkish small" href={trailerUrl(m.title)} target="_blank" rel="noreferrer">Find the trailer</a>
    </li>
  );

  return (
    <div className="stack watch">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <h1 className="page-title">Watch together</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Games on TV and new movies. Pick one and invite your friends.</p>
        </div>
        <Link href="/watch/new" className="btn">Watch something else</Link>
      </div>

      <div className="tabs" role="group" aria-label="What to watch">
        {([["tv", "On TV"], ["movies", "New movies"], ["live", "Go in person"]] as [WatchTab, string][]).map(([k, l]) => (
          <button key={k} className={tab === k ? "on" : ""} aria-pressed={tab === k} onClick={() => go(k)}>{l}</button>
        ))}
      </div>

      {tab === "tv" && (
        <>
          {next && league === "big" && (
            <Link href={`/watch/new?game=${next.id}`} className="watch-next">
              <Poster thumb look="night" plan={{ title: partyTitle(next.title), planDate: next.date, timeText: at12(next.time), motif: "screen" }} />
              <span>
                <span className="muted small">Next big game</span>
                <b>{next.title}</b>
                <span>{longDay(next.date, today)}</span>
                <span className="muted small">{startLine(next)}</span>
                <span className="btn primary">Invite friends over</span>
              </span>
            </Link>
          )}
          <div className="pills" role="group" aria-label="Which games">
            {LEAGUES.filter((l) => l.id === "all" || l.id === "big" || games.some((g) => g.league === l.id)).map((l) => (
              <button key={l.id} className={`pill ${league === l.id ? "on" : ""}`} aria-pressed={league === l.id} onClick={() => { setLeague(l.id); setMore(1); }}>{l.label}</button>
            ))}
          </div>
          {!list.length && <p className="muted">Nothing coming up here right now. Try Everything.</p>}
          <ul className="ev-list">
            {list.map((g) => (
              <li key={g.id}>
                {month(g.date)}
                <Link prefetch={false} href={`/watch/new?game=${g.id}`} className="ev-row">
                  <DateBox date={g.date} />
                  <div className="ev-main">
                    <b>{g.title}</b>
                    <span className="muted small">{startLine(g)}</span>
                  </div>
                  <span className="watch-cta">Watch party</span>
                </Link>
              </li>
            ))}
          </ul>
          {list.length < shown.length && <button className="btn block" onClick={() => setMore(more + 1)}>Show more games</button>}
          <p className="muted small">Eastern time. Checked {checkedOn} against the leagues' schedules. Times and channels can change, so check again on the day.</p>
        </>
      )}

      {tab === "movies" && (
        <>
          {out.length > 0 && <><h2 className="section-title">In theatres now</h2><ul className="watch-movies">{out.map(poster)}</ul></>}
          {soon.length > 0 && <><h2 className="section-title">Coming soon</h2><ul className="watch-movies">{soon.map(poster)}</ul></>}
          <p className="muted small">Release dates for Canada and the US, checked {checkedOn}. Studios move them often.</p>
        </>
      )}

      {tab === "live" && (
        <>
          {!live.length && <p className="muted">No games listed in {cityName} right now.</p>}
          <ul className="ev-list">
            {live.map((e) => (
              <li key={e.id}>
                {month(e.date)}
                <Link prefetch={false} href={`/events/${e.id}`} className="ev-row">
                  <DateBox date={e.date} />
                  <div className="ev-main">
                    <b>{e.title}</b>
                    <span className="muted small">{[e.endsOn && e.endsOn !== e.date ? dateLabel(e.date, e.endsOn) : "", e.timeText, e.venue].filter(Boolean).join(" · ")}</span>
                    {e.going > 0 && <span className="muted small">{e.going} going</span>}
                  </div>
                  <Icon name="ticket" size={20} />
                </Link>
              </li>
            ))}
          </ul>
          <p className="muted small">Home games in {cityName}. <Link href="/events" className="linkish">See everything on in {cityName}</Link></p>
        </>
      )}
    </div>
  );
}
