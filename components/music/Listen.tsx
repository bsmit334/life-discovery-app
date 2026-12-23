"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { playerUrl, playsIn, releaseLine, spotifySearch, youtubeSearch, type Artist, type Release } from "@/lib/musicKinds";
import { dateLabel } from "../events/format";
import Icon from "../Icon";
import type { Gig } from "./MusicPage";

export interface Pick { release?: Release; artist?: Artist }
/** Apple asks for its own badge wherever its covers are shown. */
export const BADGE = "https://toolbox.marketingtools.apple.com/api/v2/badges/listen-on-apple-music/badge/en-us";

/** One release or artist: hear it in Apple's own player, find it elsewhere, or keep it on your Life Board. */
export default function Listen({ pick: { release: r, artist: a }, today, guest, saved, gigs, onSaved, onClose }: {
  pick: Pick; today: string; guest: boolean; saved: string[]; gigs: Gig[]; onSaved: (title: string) => void; onClose: () => void;
}) {
  const who = a?.name ?? r!.artist;
  const title = a && !r ? `Listen to ${a.name}` : `Listen to ${r!.title} by ${r!.artist}`.slice(0, 120);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [badge, setBadge] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const isSaved = saved.includes(title);
  const link = r?.url ?? (a?.apple ? `https://music.apple.com/ca/artist/${a.apple}` : "");
  const query = r ? `${r.artist} ${r.title}` : who;
  const live = gigs.filter((g) => playsIn(g.title, who));

  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    box.current?.focus();
    document.addEventListener("keydown", key);
    document.documentElement.classList.add("has-dialog");
    return () => { document.removeEventListener("keydown", key); document.documentElement.classList.remove("has-dialog"); back?.focus(); };
  }, []);

  async function save() {
    setBusy(true);
    setErr("");
    try {
      await call("/api/board", { title, theme: "music", notes: a?.why ?? "", links: link ? [link] : [] });
      onSaved(title);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack mu-listen" role="dialog" aria-modal="true" aria-label={who} tabIndex={-1} ref={box} onClick={(e) => e.stopPropagation()}>
        <div className="mu-top">
          <div>
            <h2>{a && r?.artist.toLowerCase() !== a.name.toLowerCase() || !r ? who : r.title}</h2>
            <p className="muted">{r ? `${r.title === who ? "" : `${r.artist} · `}${releaseLine(r, today)}` : a?.from}</p>
          </div>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        {a && <p>{a.why}. <span className="muted">For fans of {a.like.join(", ").replace(/, ([^,]+)$/, " and $1")}.</span></p>}
        {r && r.date <= today && (
          <iframe key={r.id} className="mu-player" src={playerUrl(r)} title={`${r.title} by ${r.artist} on Apple Music`} loading="lazy"
            allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
            sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation" />
        )}
        <div className="mu-links">
          {link && <a className="mu-badge" href={link} target="_blank" rel="noreferrer">{badge ? <img src={BADGE} alt="Listen on Apple Music" height={40} onError={() => setBadge(false)} /> : "Listen on Apple Music"}</a>}
          <a className="btn" href={spotifySearch(query)} target="_blank" rel="noreferrer">Find on Spotify</a>
          <a className="btn" href={youtubeSearch(query)} target="_blank" rel="noreferrer">Find on YouTube</a>
        </div>
        {live.map((g) => (
          <Link key={g.id} href={`/events/${g.id}`} className="mu-gig"><Icon name="ticket" size={20} /><span><b>See them live</b><span className="small">{g.title}, {dateLabel(g.date, g.endsOn)}{g.venue ? ` at ${g.venue}` : ""}</span></span></Link>
        ))}
        {guest ? <Link className="btn primary block" href={`/signup?next=${encodeURIComponent("/music")}`}>Sign up to save it</Link>
          : isSaved ? <Link className="btn block" href="/board"><Icon name="check" size={16} /> Saved to your Life Board</Link>
          : <button className="btn primary block" disabled={busy} onClick={save}><Icon name="bookmark" size={16} /> Save to Life Board</button>}
        {err && <p role="alert" className="muted small">{err}</p>}
      </div>
    </div>
  );
}
