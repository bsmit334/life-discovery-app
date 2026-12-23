"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import { inviteTo } from "@/lib/inviteTo";
import type { Invitees } from "@/lib/textInvite";
import { clock } from "@/lib/nightKinds";
import { minutes, movieTitle, partyTitle, startLine, trailerUrl, type Game, type Movie, type WatchPlace } from "@/lib/watchKinds";
import { addDays } from "../events/format";
import { NO_PLACE, type OwnPlace } from "@/lib/place";
import PlaceField from "../PlaceField";
import Icon from "../Icon";
import WhoPicker, { whoCount, whoLabel } from "../invite/WhoPicker";
import Poster from "../invite/Poster";

const MAX_NIGHTS = 4;
const short = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
const EARLY = [60, 45, 30, 15, 0];
const OWN_TIME = -1;
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const PLACES: Record<WatchPlace, { label: string; hint: string }> = {
  home: { label: "My place", hint: "Friends come to you" },
  bar: { label: "A sports bar", hint: "Vote on one downtown" },
  cinema: { label: "The cinema", hint: "Vote on a night and a theatre" },
  other: { label: "Somewhere else", hint: "Type any place" },
};

/** A game or a movie, where, when and who. Your address only goes to people you invite. */
export default function WatchPlanner({ game, movie, today, cityName, homes, invited }: { game: Game | null; movie: Movie | null; today: string; cityName: string; homes: boolean; invited: string[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState<WatchPlace>(movie ? "cinema" : "home");
  const [dates, setDates] = useState<string[]>([]);
  // A game has a start, so people come some minutes before it. Anything else has a time of its own.
  const [early, setEarly] = useState(30);
  const [at, setAt] = useState(19 * 60);
  const [bring, setBring] = useState("");
  const [somewhere, setSomewhere] = useState<OwnPlace>(NO_PLACE);
  const [own, setOwn] = useState("");
  const [unit, setUnit] = useState("");
  const [address, setAddress] = useState("");
  const [detail, setDetail] = useState("");
  const [who, setWho] = useState<Invitees>({ people: invited, groups: [] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const from = movie && movie.date > today ? movie.date : today;
  const nights = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const many = place === "cinema";
  const chosen = many ? dates : dates.slice(0, 1);
  const toggle = (d: string) => setDates((x) => (x.includes(d) ? x.filter((y) => y !== d) : many ? (x.length >= MAX_NIGHTS ? x : [...x, d].sort()) : [d]));
  const arrive = game?.time && early !== OWN_TIME ? minutes(game.time) - early : at;
  const what = game?.title ?? movie?.title ?? title.trim();
  const name = what && (place === "cinema" ? movieTitle(what) : partyTitle(what));
  const day = game?.date ?? (chosen.length === 1 ? chosen[0] : undefined);
  const missing = !what ? "Say what you're watching" : !game && !chosen.length ? "Pick a day first" : place === "other" && !somewhere.name.trim() && !somewhere.address.trim() ? "Say where you're watching" : "";

  async function go() {
    setBusy(true);
    setErr("");
    try {
      const p = await call<{ id: string }>("/api/plans/watch", {
        gameId: game?.id, movieId: movie?.id, title: title.trim(), dates: chosen, place, arrive,
        ...(place === "home" ? { bring, address, unit, detail } : place === "other" ? { bring, somewhere } : { own }),
      });
      router.push(await inviteTo(p.id, who));
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="night-new">
      <div className="watch-head">
        <Poster thumb look="night" plan={{ title: name || "Watch party", planDate: day, timeText: day ? clock(arrive) : "", motif: place === "cinema" ? "film" : "screen" }} />
        <div>
          <h1>{game?.title ?? movie?.title ?? "Plan a watch party"}</h1>
          {game && <p>{short(game.date)}. {startLine(game)}.</p>}
          {movie && <p>{movie.kind}. {movie.date > today ? `Opens ${short(movie.date)}.` : "In theatres now."} <a className="linkish" href={trailerUrl(movie.title)} target="_blank" rel="noreferrer">Find the trailer</a></p>}
          {!game && !movie && <p>A finale, a fight, an old favourite. Anything you want company for.</p>}
        </div>
      </div>

      {!game && !movie && (
        <div>
          <label htmlFor="wt">What are you watching</label>
          <input id="wt" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="The season finale" />
        </div>
      )}

      {!movie && (
        <fieldset>
          <legend>Where</legend>
          <div className="night-vibes">
            {(["home", "bar", ...(game ? [] : ["cinema" as const]), "other"] as WatchPlace[]).map((k) => (
              <button type="button" key={k} className={place === k ? "on" : ""} aria-pressed={place === k} onClick={() => setPlace(k)}><b>{PLACES[k].label}</b><span>{PLACES[k].hint}</span></button>
            ))}
          </div>
          {place === "bar" && <p className="muted small" style={{ margin: "8px 0 0" }}>We suggest sports bars in {cityName}. We don't know what each one is showing, so call ahead.</p>}
          {place === "other" && <div style={{ marginTop: 12 }}><PlaceField label="Where" value={somewhere} onChange={setSomewhere} placeholder="A pub, a rec room, a drive-in" note="This shows on the invite. If it's someone's home, put only their first name here and send the address in the plan's chat." /></div>}
        </fieldset>
      )}

      {(place === "bar" || place === "cinema") && (
        <div>
          <label htmlFor="wo">{place === "bar" ? "Got a bar in mind?" : "Got a theatre in mind?"} (optional)</label>
          <input id="wo" value={own} maxLength={80} onChange={(e) => setOwn(e.target.value)} placeholder="Type its name and it goes in the vote" />
        </div>
      )}

      {!game && (
        <fieldset>
          <legend>{many ? "Which nights work" : "When"}</legend>
          <div className="night-chips">
            {nights.map((d) => <button type="button" key={d} className={`pill ${chosen.includes(d) ? "on" : ""}`} aria-pressed={chosen.includes(d)} onClick={() => toggle(d)}>{d === today ? "Today" : short(d)}</button>)}
            {chosen.filter((d) => !nights.includes(d)).map((d) => <button type="button" key={d} className="pill on" aria-pressed onClick={() => toggle(d)}>{short(d)}</button>)}
            <label className="pill night-date">
              <Icon name="calendar" size={16} /> Later
              <input type="date" min={from} value="" aria-label="Pick a later day" onChange={(e) => e.target.value && toggle(e.target.value)} />
            </label>
          </div>
          {many && <p className="muted small" style={{ margin: "8px 0 0" }}>{chosen.length > 1 ? `Your friends vote on these ${chosen.length} nights and on the theatre.` : "Pick up to 4 and your friends vote. They vote on the theatre too."}</p>}
        </fieldset>
      )}

      <div className="night-pair">
        <div>
          {game?.time ? (
            <>
              <label htmlFor="we">Friends arrive</label>
              <select id="we" value={early} onChange={(e) => { const v = Number(e.target.value); if (v === OWN_TIME) setAt(arrive); setEarly(v); }}>
                {EARLY.map((n) => <option key={n} value={n}>{clock(minutes(game.time) - n)}{n ? ` (${n === 60 ? "an hour" : `${n} minutes`} before)` : ` (${game.start.toLowerCase()})`}</option>)}
                <option value={OWN_TIME}>Another time...</option>
              </select>
              {early === OWN_TIME && <input type="time" className="we-own" aria-label="Friends arrive at" value={hhmm(at)} onChange={(e) => e.target.value && setAt(minutes(e.target.value))} />}
            </>
          ) : (
            <>
              <label htmlFor="wa">{place === "cinema" ? "Show around" : "Friends arrive"}</label>
              <input id="wa" type="time" value={hhmm(at)} onChange={(e) => e.target.value && setAt(minutes(e.target.value))} />
            </>
          )}
        </div>
      </div>

      {(place === "home" || place === "other") && (
        <>
          <div>
            <label htmlFor="wb">Anything to bring (optional)</label>
            <input id="wb" value={bring} maxLength={120} onChange={(e) => setBring(e.target.value)} placeholder="Wings, chips, your own drinks" />
          </div>
          {place === "home" && (homes ? (
            <fieldset className="watch-home">
              <legend>Your address (optional)</legend>
              <div className="placef-pair">
                <input value={address} maxLength={160} onChange={(e) => setAddress(e.target.value)} placeholder="Street and city" aria-label="Your address" autoComplete="street-address" />
                <input className="placef-unit" value={unit} maxLength={40} onChange={(e) => setUnit(e.target.value)} placeholder="Unit" aria-label="Unit or apartment" autoComplete="off" />
              </div>
              <input value={detail} maxLength={200} onChange={(e) => setDetail(e.target.value)} placeholder="Buzzer, parking, which door" aria-label="How to get in" />
              <p className="muted small"><Icon name="lock" size={14} /> Only friends you invite here can see this. Someone in a group chat who isn't your friend waits for your OK. It's never on the link or the poster, and it's deleted a week after.</p>
            </fieldset>
          ) : (
            <p className="muted small" style={{ margin: 0 }}>Send your address in the plan's group chat. Leave it out of the box above, because that shows on the invite.</p>
          ))}
        </>
      )}

      <fieldset>
        <legend>Who's coming</legend>
        <WhoPicker value={who} onChange={setWho} />
        <p className="muted small" style={{ margin: "8px 0 0" }}>You also get a link to send anyone else.</p>
      </fieldset>

      {err && <p className="error" role="alert">{err}</p>}
      <button type="button" className="btn primary block night-go" disabled={busy || !!missing} onClick={go}>
        {busy ? "Setting it up..." : missing || (whoCount(who) ? `Plan it and invite ${whoLabel(who)}` : "Plan it")}
      </button>
    </div>
  );
}
