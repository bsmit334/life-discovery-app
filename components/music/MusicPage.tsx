"use client";
import { smallPhoto } from "@/lib/photoSize";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { call } from "@/lib/client";
import {
  cleanTaste, followed, genreOf, GENRES, knownArtist, KNOWN_ARTISTS, MAX_LOVES, NEW_DAYS, NO_TASTE, releaseLine, suggestArtists, ARTISTS,
  type Artist, type GenreId, type GenreMusic, type Release, type Taste,
} from "@/lib/musicKinds";
import { addDays } from "@/lib/dates";
import { dateLabel } from "../events/format";
import Icon from "../Icon";
import Listen, { BADGE, type Pick } from "./Listen";

export type MusicTab = "you" | "new" | "artists" | "live";
export interface Gig { id: string; title: string; date: string; endsOn?: string; timeText: string; venue: string }
const TABS: [MusicTab, string][] = [["you", "For you"], ["new", "New releases"], ["artists", "Artists"], ["live", "Live near you"]];
const KEY = "lively-music-taste";
/** With no picks yet, a mix to start from. */
const STARTERS: GenreId[] = ["pop", "hiphop", "indie"];
let keptNewest: Promise<Record<string, Release>> | null = null;
const newestReleases = () => (keptNewest ??= call<Record<string, Release>>("/api/music?newest", undefined, "GET").catch((e) => { keptNewest = null; throw e; }));
const kept = new Map<GenreId, Promise<GenreMusic>>();

function genreMusic(id: GenreId): Promise<GenreMusic> {
  let p = kept.get(id);
  if (!p) {
    p = call<GenreMusic>(`/api/music?genre=${id}`, undefined, "GET");
    kept.set(id, p);
    p.catch(() => kept.delete(id));
  }
  return p;
}

function Cover({ r, color = "#d9e6a2" }: { r?: Release; color?: string }) {
  const [bad, setBad] = useState(false);
  return (
    <span className="mu-cover" style={{ background: color }}>
      {r?.art && !bad ? <img src={smallPhoto(r.art, 300)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : <Icon name="sound" size={34} />}
    </span>
  );
}

/** New music and artists to try. What you like stays on this device, and suggestions change every day. */
export default function MusicPage({ gigs, today, cityName, guest, saved: savedAtFirst, initialTab, initialGenre }: {
  gigs: Gig[]; today: string; cityName: string; guest: boolean; saved: string[]; initialTab: MusicTab; initialGenre: GenreId | null;
}) {
  const [tab, setTab] = useState<MusicTab>(initialTab);
  const [taste, setTaste] = useState<Taste>(NO_TASTE);
  const [ready, setReady] = useState(false);
  const [asking, setAsking] = useState(false);
  const [love, setLove] = useState("");
  const [loveNote, setLoveNote] = useState("");
  const [genre, setGenre] = useState<GenreId | null>(initialGenre);
  const [music, setMusic] = useState<Partial<Record<GenreId, GenreMusic>>>({});
  const [newest, setNewest] = useState<Record<string, Release>>({});
  const [failed, setFailed] = useState<Partial<Record<GenreId, boolean>>>({});
  const [tries, setTries] = useState(0);
  const [open, setOpen] = useState<Pick | null>(null);
  const [saved, setSaved] = useState(savedAtFirst);

  useEffect(() => {
    let t = NO_TASTE;
    try { t = cleanTaste(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch {}
    setTaste(t);
    setReady(true);
    newestReleases().then(setNewest).catch(() => {}); // Artists still show, just without covers.
  }, []);
  function change(next: Taste) {
    setTaste(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  }

  const has = taste.genres.length + taste.loves.length > 0;
  const suggestions = useMemo(() => suggestArtists(taste, today), [taste, today]);
  const mine: GenreId[] = taste.genres.length ? taste.genres : has ? [...new Set(suggestions.map((s) => s.artist.genre))].slice(0, 3) : STARTERS;
  const shownGenre: GenreId = genre ?? mine[0];
  const needed = (!ready ? [] : tab === "new" ? [shownGenre] : tab === "you" ? mine.slice(0, 5) : []).join(",");
  useEffect(() => {
    let live = true;
    // One genre at a time: Apple turns us away if we ask for too much at once.
    (async () => {
      for (const g of needed.split(",").filter(Boolean) as GenreId[]) {
        if (!live) return;
        await genreMusic(g).then((m) => setMusic((x) => ({ ...x, [g]: m })), () => setFailed((x) => ({ ...x, [g]: true })));
      }
    })();
    return () => { live = false; };
  }, [needed, tries]);

  function go(t: MusicTab, g = genre) {
    setTab(t);
    const q = new URLSearchParams({ ...(t === "you" ? {} : { tab: t }), ...(g && t !== "you" && t !== "live" ? { genre: g } : {}) }).toString();
    window.history.replaceState(null, "", q ? `/music?${q}` : "/music");
  }
  const pickGenre = (g: GenreId) => { setGenre(g); go(tab, g); };
  const retry = () => { setFailed({}); setTries((n) => n + 1); };

  const toggleGenre = (g: GenreId) => change({ ...taste, genres: taste.genres.includes(g) ? taste.genres.filter((x) => x !== g) : [...taste.genres, g] });
  function addLove(e: React.FormEvent) {
    e.preventDefault();
    const typed = love.trim();
    if (!typed) return;
    const name = knownArtist(typed);
    if (!name) return setLoveNote(`We don't have anyone to compare with ${typed} yet. Try another artist, or pick a genre.`);
    if (!taste.loves.includes(name)) change({ ...taste, loves: [...taste.loves, name].slice(-MAX_LOVES) });
    setLove("");
    setLoveNote("");
  }

  const releaseCard = (r: Release, g: GenreId) => (
    <li key={r.id}>
      <button className="mu-card" onClick={() => setOpen({ release: r, artist: ARTISTS.find((a) => a.name.toLowerCase() === r.artist.toLowerCase()) })}>
        <Cover r={r} color={genreOf(g)!.color} />
        <b>{r.title}</b>
        <span>{r.artist}</span>
        <span className="muted small">{releaseLine(r, today)}</span>
      </button>
    </li>
  );
  const artistCard = (a: Artist, reason?: string) => {
    const r = newest[a.slug];
    return (
      <li key={a.slug}>
        <button className="mu-artist" onClick={() => setOpen({ artist: a, release: r })}>
          <Cover r={r} color={genreOf(a.genre)!.color} />
          <span className="mu-words">
            {reason && <span className="mu-reason">{reason}</span>}
            <b>{a.name}{a.from && <i>{a.from}</i>}</b>
            <span>{a.why}</span>
            {r && <span className="muted small">{Number(today.slice(0, 4)) - Number(r.date.slice(0, 4)) <= 2 ? "Latest" : "Start with"}: {r.title}</span>}
          </span>
        </button>
      </li>
    );
  };
  const waiting = <ul className="mu-grid" aria-hidden>{Array.from({ length: 6 }, (_, i) => <li key={i}><span className="mu-cover mu-wait" /></li>)}</ul>;
  const trouble = <p className="muted">We couldn&apos;t reach Apple Music just now. <button className="linkish" onClick={retry}>Try again</button></p>;
  const genrePills = (
    <div className="pills" role="group" aria-label="Genre">
      {GENRES.map((g) => <button key={g.id} className={`pill ${shownGenre === g.id ? "on" : ""}`} aria-pressed={shownGenre === g.id} onClick={() => pickGenre(g.id)}>{g.label}</button>)}
    </div>
  );

  // New music across your genres, taken in turns.
  const mix = useMemo(() => {
    const lists = mine.slice(0, 5).map((g) => (music[g]?.fresh ?? []).map((r) => ({ r, g })));
    // Anything recent from artists you love goes first.
    const out: { r: Release; g: GenreId }[] = taste.loves.flatMap((n) => {
      const a = followed(n), r = a && newest[a.slug];
      return a && r && r.date >= addDays(today, -NEW_DAYS) ? [{ r, g: a.genre }] : [];
    }).slice(0, 6);
    for (let i = 0; i < 12 && out.length < 12; i++) for (const l of lists) if (l[i] && out.length < 12 && !out.some((x) => x.r.id === l[i].r.id)) out.push(l[i]);
    return out;
  }, [mine.join(","), music, newest, taste.loves]);
  const now = music[shownGenre];
  const pickedOpen = asking || !has;

  return (
    <div className="stack music">
      <div>
        <h1 className="page-title">Music</h1>
        <p className="muted" style={{ margin: "4px 0 0" }}>New releases and artists you might not know yet.</p>
      </div>
      <div className="tabs" role="group" aria-label="Music">
        {TABS.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} aria-pressed={tab === k} onClick={() => go(k)}>{l}</button>)}
      </div>

      {tab === "you" && ready && (
        <>
          {pickedOpen ? (
            <section className="mu-ask" aria-label="What you like">
              <h2>What do you like?</h2>
              <div className="mu-chips">
                {GENRES.map((g) => <button key={g.id} className={`chip ${taste.genres.includes(g.id) ? "on" : ""}`} aria-pressed={taste.genres.includes(g.id)} onClick={() => { setAsking(true); toggleGenre(g.id); }}>{g.label}</button>)}
              </div>
              <form className="mu-love" onSubmit={addLove}>
                <label htmlFor="mu-love">An artist you love</label>
                <span>
                  <input id="mu-love" list="mu-known" value={love} maxLength={60} autoComplete="off" placeholder="e.g. Frank Ocean" onChange={(e) => { setLove(e.target.value); setLoveNote(""); }} />
                  <button className="btn">Add</button>
                </span>
                <datalist id="mu-known">{KNOWN_ARTISTS.map((n) => <option key={n} value={n} />)}</datalist>
              </form>
              {loveNote && <p className="muted small" role="status">{loveNote}</p>}
              {taste.loves.length > 0 && (
                <div className="mu-chips">
                  {taste.loves.map((n) => <button key={n} className="chip on" aria-label={`Remove ${n}`} onClick={() => change({ ...taste, loves: taste.loves.filter((x) => x !== n) })}>{n} <Icon name="x" size={12} /></button>)}
                </div>
              )}
              {has && <button className="btn primary" onClick={() => setAsking(false)}>Done</button>}
              <p className="muted small">Your picks stay on this device.</p>
            </section>
          ) : (
            <p className="mu-taste"><span>{[...taste.genres.map((g) => genreOf(g)!.label), ...taste.loves].join(", ")}</span> <button className="linkish" onClick={() => setAsking(true)}>Change</button></p>
          )}
          <h2 className="section-title">Artists to try today</h2>
          <ul className="mu-artists">{suggestions.map((s) => artistCard(s.artist, s.reason))}</ul>
          <h2 className="section-title">Just out</h2>
          {mix.length ? <ul className="mu-grid">{mix.map((x) => releaseCard(x.r, x.g))}</ul>
            : mine.slice(0, 5).every((g) => failed[g]) ? trouble
            : mine.slice(0, 5).every((g) => music[g] || failed[g]) ? <p className="muted">Nothing brand new in your genres this month. See what&apos;s popular in New releases.</p> : waiting}
        </>
      )}

      {tab === "new" && ready && (
        <>
          {genrePills}
          {!now && (failed[shownGenre] ? trouble : waiting)}
          {now && now.fresh.length > 0 && <><h2 className="section-title">Just out</h2><ul className="mu-grid">{now.fresh.map((r) => releaseCard(r, shownGenre))}</ul></>}
          {now && now.soon.length > 0 && <><h2 className="section-title">Coming soon</h2><ul className="mu-grid">{now.soon.map((r) => releaseCard(r, shownGenre))}</ul></>}
          {now && now.popular.length > 0 && <><h2 className="section-title">Popular in Canada</h2><ul className="mu-grid">{now.popular.map((r) => releaseCard(r, shownGenre))}</ul></>}
          {now && !now.fresh.length && !now.soon.length && !now.popular.length && <p className="muted">Nothing listed here right now. Try another genre.</p>}
        </>
      )}

      {tab === "artists" && ready && (
        <>
          {genrePills}
          <ul className="mu-artists">{ARTISTS.filter((a) => a.genre === shownGenre).map((a) => artistCard(a))}</ul>
        </>
      )}

      {tab === "live" && (
        <>
          {!gigs.length && <p className="muted">No concerts listed in {cityName} right now. <Link className="linkish" href="/events">See everything on</Link></p>}
          <ul className="ev-list">
            {gigs.map((e) => (
              <li key={e.id}>
                <Link prefetch={false} href={`/events/${e.id}`} className="ev-row">
                  <div className="ev-main">
                    <b>{e.title}</b>
                    <span className="muted small">{[dateLabel(e.date, e.endsOn), e.timeText, e.venue].filter(Boolean).join(" · ")}</span>
                  </div>
                  <Icon name="ticket" size={20} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <section className="mu-more" aria-label="More music">
        <Link className="pill" href="/activity/idea_open-mic-music">Play an open mic</Link>
        <Link className="pill" href="/activity/idea_vinyl-records">Collect records</Link>
        <Link className="pill" href="/skills/guitar">Learn guitar</Link>
        <Link className="pill" href="/skills/music-production">Make your own</Link>
      </section>
      <a className="mu-badge" href="https://music.apple.com/ca/new" target="_blank" rel="noreferrer"><img src={BADGE} alt="Listen on Apple Music" height={40} onError={(e) => { e.currentTarget.style.display = "none"; }} /></a>
      <p className="muted small">Releases and cover art come from Apple Music in Canada and update by themselves. Lively isn&apos;t connected to Apple, and doesn&apos;t earn anything from these links.</p>

      {open && (
        <Listen pick={open} today={today} guest={guest} saved={saved} onSaved={(t) => setSaved((x) => [...x, t])} onClose={() => setOpen(null)}
          gigs={gigs} />
      )}
    </div>
  );
}
