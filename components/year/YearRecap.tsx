"use client";
// "Your 2026 in Lively": play it, change what's in it, add moments from before you joined, and post it anywhere.
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { call, uploadFile } from "@/lib/client";
import { YEAR, YEAR_PATH } from "@/lib/yearBoardKinds";
import { PAGE_NAMES, yearPages, type YearData } from "@/lib/yearKinds";
import Icon from "../Icon";
import AddMoments from "./AddMoments";
import { LOOKS, forgetPhotos, paintPage } from "./paint";
import YearPlayer from "./YearPlayer";
import "./year.css";

/** Listed in components/accounts.ts, so each account on a phone keeps its own. */
const KEY = "lively-year-recap";
interface Kept { off: string[]; look: string }
const readKept = (): Kept => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return { off: Array.isArray(v.off) ? v.off.map(String) : [], look: String(v.look ?? "") }; } catch { return { off: [], look: "" }; }
};
export interface Drawn { id: string; name: string; url: string; file: File }

/** `next` is whether to point to the 2027 board: left out until its tables exist. */
export default function YearRecap({ data, today, photosOn, next }: { data: YearData; today: string; photosOn: boolean; next?: "open" | "start" }) {
  const router = useRouter();
  const [kept, setKept] = useState<Kept | null>(null);
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  /** Which version of the pages `drawn` holds, so an old look is never shared after a change. */
  const [drawnFor, setDrawnFor] = useState<unknown>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [playing, setPlaying] = useState<number | null>(null);
  const [sheet, setSheet] = useState<"" | "add" | "choose">("");
  const [posting, setPosting] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [again, setAgain] = useState(0);
  const old = useRef<string[]>([]);

  useEffect(() => setKept(readKept()), []);
  const change = (next: Kept) => {
    setKept(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked: kept until the page reloads */ }
  };
  const look = LOOKS.find((l) => l.id === kept?.look) ?? LOOKS[0];
  const pages = useMemo(() => (kept ? yearPages(data, kept.off) : []), [data, kept]);

  const version = useMemo(() => ({ data, pages, look, again }), [data, pages, look, again]);
  // Phones only open their share menu straight from a tap, so every page is drawn before anyone presses Share.
  useEffect(() => {
    if (!kept) return;
    let stop = false;
    const mine: string[] = [];
    setError("");
    const wait = setTimeout(async () => {
      const done: Drawn[] = [];
      try {
        for (const [i, p] of pages.entries()) {
          const file = await paintPage(data, p, i, look);
          if (stop) return;
          const url = URL.createObjectURL(file);
          mine.push(url);
          done.push({ id: p.id, name: PAGE_NAMES[p.id], url, file });
          setDrawn([...done]);
        }
        setCanShare(!!done.length && !!navigator.canShare?.({ files: done.map((x) => x.file) }));
        if (!done.length) setDrawn([]);
        setDrawnFor(version);
      } catch (e) { if (!stop) setError((e as Error).message); }
    }, 200);
    return () => { stop = true; clearTimeout(wait); old.current.forEach((u) => URL.revokeObjectURL(u)); old.current = mine; };
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { old.current.forEach((u) => URL.revokeObjectURL(u)); forgetPhotos(); }, []);

  const ready = drawnFor === version && pages.length > 0;
  const count = () => { call("/api/recap", {}).catch(() => {}); };
  function save(files: Drawn[]) {
    files.forEach((d, i) => setTimeout(() => { const a = document.createElement("a"); a.href = d.url; a.download = d.file.name; a.click(); }, i * 250));
    count();
    setNote(files.length === 1 ? "Picture saved. Add it to your story from your photos or downloads." : `${files.length} pictures saved. Add them to your story from your photos or downloads.`);
  }
  async function share(files: Drawn[]) {
    setNote("");
    if (!canShare) return save(files);
    try {
      // Only the pictures: with a link or words beside them, Instagram drops out of some phones' menus.
      await navigator.share({ files: files.map((d) => d.file) });
      count();
    } catch (e) { if ((e as Error).name !== "AbortError") save(files); }
  }
  async function toStory(d: Drawn) {
    setPosting(true);
    try {
      const { path } = await uploadFile(d.file);
      await call("/api/stories", { path });
      setNote("It's on your Lively story for 24 hours.");
      return true;
    } catch (e) { setNote((e as Error).message); return false; } finally { setPosting(false); }
  }

  const has = data.moments.length > 0;
  const hidden = kept ? data.moments.filter((m) => kept.off.includes(m.id)).length : 0;
  const waiting = !kept || (pages.length > 0 && !drawn.length);
  return (
    <div className="mid yr">
      <h1>Your {data.year} in Lively</h1>
      {!has ? (
        <section className="yr-empty">
          <b aria-hidden>{data.year}</b>
          <h2>What did you do this year?</h2>
          <p>Pick a few photos of things you tried, places you went and nights out. Lively turns them into a recap you can post to your story. It doesn&apos;t matter if they&apos;re from before you joined.</p>
          <button className="btn yr-go" onClick={() => setSheet("add")}><Icon name="camera" size={18} /> {photosOn ? "Add photos" : "Add moments"}</button>
        </section>
      ) : (
        <>
          <p className="muted yr-sub">Play it, then post it to your story. Add anything from before you joined.</p>
          {pages.length === 0 && kept ? (
            <div className="center stack yr-none"><p className="muted">Everything is left out right now.</p><button className="btn" onClick={() => setSheet("choose")}>Choose what&apos;s in it</button></div>
          ) : (
            <div className="yr-stage">
              <button className="yr-cover" disabled={!ready} onClick={() => setPlaying(0)} aria-label={`Play your ${data.year}`}>
                {drawn[0] && <img src={drawn[0].url} alt={`The cover of your ${data.year} recap`} />}
                {waiting ? <span role="status" className="yr-wait">{error ? "" : "Making your recap..."}</span> : <i><Icon name="play" size={30} /></i>}
              </button>
              {error && <div className="center"><p className="error" role="alert">{error}</p><button className="btn" onClick={() => setAgain(again + 1)}>Try again</button></div>}
              <div className="yr-strip" aria-label="Pages">
                {pages.map((p, i) => (
                  <button key={p.id} disabled={!ready} onClick={() => setPlaying(i)} aria-label={`${PAGE_NAMES[p.id]}, page ${i + 1}`}>{drawn[i] && <img src={drawn[i].url} alt="" />}</button>
                ))}
              </div>
            </div>
          )}
          <div className="yr-looks" role="radiogroup" aria-label="Colours">
            {LOOKS.map((l) => <button key={l.id} role="radio" aria-checked={l === look} aria-label={l.name} title={l.name} onClick={() => kept && change({ ...kept, look: l.id })}>{l.inks.map((k) => <i key={k.bg} style={{ background: k.bg }} />)}</button>)}
          </div>
          <button className="btn primary block" disabled={!ready} onClick={() => share(drawn)}><Icon name="share" size={16} /> {ready || !pages.length ? (canShare ? "Share all pages" : "Save all pages") : "Making your pages..."}</button>
          <div className="yr-acts">
            <button className="btn" onClick={() => setSheet("add")}><Icon name="plus" size={16} /> Add moments</button>
            <button className="btn" onClick={() => setSheet("choose")}><Icon name="edit" size={16} /> Choose what&apos;s in it</button>
          </div>
          {note && <p className="small center" role="status">{note}</p>}
        </>
      )}
      {next && <Link href={YEAR_PATH} className="btn block">{next === "open" ? `Open your ${YEAR} board` : `What's next? Start your ${YEAR} board`}</Link>}
      <p className="muted small center">Only you see this page. Nothing is posted until you share it. Your notes, your journals and your friends&apos; names are never on it. {has && <>Everything here comes from your <Link href="/board?tab=journey" className="linkish small">Journey</Link>, your posts and nights you were in for.</>}</p>

      {playing !== null && drawn.length > 0 && <YearPlayer pages={drawn} start={Math.min(playing, drawn.length - 1)} canShare={canShare} posting={posting} note={note} onShare={(d) => share([d])} onStory={photosOn ? toStory : undefined} onClose={() => { setPlaying(null); setNote(""); }} />}
      {sheet === "add" && <AddMoments year={data.year} today={today} photosOn={photosOn} onClose={() => setSheet("")} onSaved={() => { setSheet(""); router.refresh(); }} />}
      {sheet === "choose" && kept && (
        <div className="modal-back" onClick={() => setSheet("")}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}><h2 style={{ margin: 0 }}>Choose what&apos;s in it</h2><button className="icon-btn" aria-label="Close" onClick={() => setSheet("")}><Icon name="x" size={18} /></button></div>
            <p className="muted small" style={{ margin: 0 }}>Tap something to leave it out. It stays in Lively{hidden ? `. ${hidden} left out so far` : ""}.</p>
            <div className="yr-grid">
              {[...data.moments].sort((a, b) => a.day.localeCompare(b.day)).map((m) => {
                const on = !kept.off.includes(m.id), pic = m.photos[0] ?? m.stock, said = m.title || (m.from === "post" ? "Your post" : "A memory");
                return (
                  <button key={m.id} aria-pressed={on} className={on ? "on" : ""} aria-label={`${said}: ${on ? "leave out" : "put back"}`} onClick={() => change({ ...kept, off: on ? [...kept.off, m.id] : kept.off.filter((x) => x !== m.id) })}>
                    {pic && <img src={pic} alt="" loading="lazy" />}
                    <span className={pic ? "over" : ""}>{said}</span>
                    {on && <i><Icon name="check" size={12} /></i>}
                  </button>
                );
              })}
            </div>
            <button className="btn primary block" onClick={() => setSheet("")}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
