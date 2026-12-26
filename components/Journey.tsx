"use client";
import { useState } from "react";
import { call, uploadFile } from "@/lib/client";
import ReflectionForm from "./ReflectionForm";
import Img from "./Img";
import When from "./When";
import Icon from "./Icon";
import FirstCardMaker from "./FirstCardMaker";
import { defaultLabel } from "@/lib/firstLabel";
import { kindOfNote } from "@/lib/yearKinds";
import type { Media, Reflection } from "@/lib/types";
import type { JourneyPhoto } from "@/lib/journey";
import { cityToday } from "@/lib/dates";

type Row = Reflection & { title: string; media?: Media };

function PhotoView({ p, cover }: { p: JourneyPhoto; cover?: boolean }) {
  if (p.kind === "video") return <video src={p.url} muted loop playsInline autoPlay={cover} preload="metadata" />;
  return <img src={p.url} alt="" loading="lazy" />;
}

const dayNumber = (iso: string, timeZone?: string) => new Date(iso).toLocaleDateString("en-CA", { day: "numeric", timeZone });
const monthYear = (iso: string, timeZone?: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", year: "numeric", timeZone });

/** Your journal of firsts: each entry with your rating, your note and your own photos and videos. */
export default function Journey({ reflections, photos: initialPhotos, photosOn, embedded }: { reflections: Row[]; photos: Record<string, JourneyPhoto[]>; photosOn: boolean; embedded?: boolean }) {
  const [logging, setLogging] = useState(false);
  const [title, setTitle] = useState("");
  const [card, setCard] = useState<Row | null>(null);
  const [photos, setPhotos] = useState(initialPhotos);
  const [editing, setEditing] = useState<Row | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [viewing, setViewing] = useState<{ list: JourneyPhoto[]; n: number } | null>(null);

  const total = Object.values(photos).reduce((n, xs) => n + xs.length, 0);
  // Memories, nights out and trips added for a year recap are entries, not firsts.
  const firsts = reflections.filter((r) => r.boardItemId || r.activityId || kindOfNote(r.text) === "first").length;
  const loved = reflections.filter((r) => r.enjoyment >= 4).length;

  async function add(r: Row, files: FileList | null) {
    if (!files?.length) return;
    setBusy(r.id);
    setError(null);
    try {
      for (const f of [...files].slice(0, 12)) {
        const up = await uploadFile(f);
        const p = await call<JourneyPhoto>("/api/journey/photos", { reflectionId: r.id, path: up.path });
        setPhotos((cur) => ({ ...cur, [r.id]: [...(cur[r.id] ?? []), p] }));
      }
    } catch (e) {
      setError({ id: r.id, text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function remove(p: JourneyPhoto) {
    await call(`/api/journey/photos/${p.id}`, undefined, "DELETE");
    setPhotos((cur) => ({ ...cur, [p.reflectionId]: (cur[p.reflectionId] ?? []).filter((x) => x.id !== p.id) }));
    setViewing(null);
  }

  async function removeEntry(r: Row) {
    const n = (photos[r.id] ?? []).length;
    if (!window.confirm(`Delete "${r.title}" from your Journey${n ? ` and its ${n === 1 ? "photo" : `${n} photos`}` : ""}? This can't be undone.`)) return;
    try {
      await call(`/api/reflections/${r.id}`, undefined, "DELETE");
      window.location.reload();
    } catch (e) {
      setError({ id: r.id, text: (e as Error).message });
    }
  }

  return (
    <div className="journey">
      <header className={`journey-head ${embedded ? "embedded" : ""}`}>
        <h1>My Journey</h1>
        <p>{reflections.length ? `${firsts} first${firsts === 1 ? "" : "s"} logged · ${loved} you loved · ${total} photos` : "Things you've tried, what you thought, and the photos to prove it."}</p>
        <button className="btn primary" onClick={() => { setTitle(""); setLogging(true); }}><Icon name="plus" size={18} /> Log something you did</button>
      </header>

      {reflections.length === 0 && (
        <p className="muted center" style={{ padding: "24px 0" }}>Your journey starts with one first. When you try something from your Life Board, tap <b>I tried it</b> and it lands here. Then add your own photos. No streaks, no pressure.</p>
      )}

      <ol className="jline">
        {reflections.map((r) => {
          const mine = photos[r.id] ?? [];
          return (
            <li key={r.id} className="jentry">
              <div className="jdate"><b><When iso={r.createdAt} show={dayNumber} /></b><span><When iso={r.createdAt} show={monthYear} /></span></div>
              <article className="jcard">
                {mine.length > 0 ? (
                  <div className={`jgallery n${Math.min(mine.length, 4)}`}>
                    {mine.slice(0, 4).map((p, n) => (
                      <button key={p.id} onClick={() => setViewing({ list: mine, n })} aria-label="Open photo">
                        <PhotoView p={p} cover={n === 0} />
                        {n === 3 && mine.length > 4 && <span className="jmore">+{mine.length - 4}</span>}
                        {p.kind === "video" && <span className="jvid"><Icon name="play" size={14} /></span>}
                      </button>
                    ))}
                  </div>
                ) : r.media ? (
                  <div className="jgallery n1 stock"><Img media={r.media} /></div>
                ) : null}
                <div className="jbody">
                  <h3>{r.title}</h3>
                  <div className="jrating" role="img" aria-label={`${r.enjoyment} of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= r.enjoyment ? "on" : ""}><Icon name="star" size={15} /></span>)}
                    {r.wouldDoAgain && <em>Would do again</em>}
                  </div>
                  {r.text && <p>{r.text}</p>}
                  {photosOn ? (
                    <label className={`btn jadd ${busy === r.id ? "busy" : ""}`}>
                      <Icon name="camera" size={16} /> {busy === r.id ? "Uploading…" : mine.length ? "Add more" : "Add your photos"}
                      <input type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple hidden disabled={!!busy} onChange={(e) => { add(r, e.target.files); e.target.value = ""; }} />
                    </label>
                  ) : (
                    <p className="muted small" style={{ margin: "10px 0 0" }}>Adding your own photos switches on soon.</p>
                  )}
                  {error?.id === r.id && <p className="error">{error.text}</p>}
                  <div className="jacts">
                    <button className="linkish small" onClick={() => setCard(r)}>Make a "My first" card</button>
                    <button className="linkish small" aria-label={`Edit ${r.title}`} onClick={() => { setTitle(r.title); setEditing(r); }}>Edit</button>
                    <button className="linkish small" aria-label={`Delete ${r.title}`} onClick={() => removeEntry(r)}>Delete</button>
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ol>

      {viewing && (
        <div className="modal-back jviewer" onClick={() => setViewing(null)}>
          <div className="jviewer-box" onClick={(e) => e.stopPropagation()}>
            {viewing.list[viewing.n].kind === "video"
              ? <video src={viewing.list[viewing.n].url} controls autoPlay playsInline />
              : <img src={viewing.list[viewing.n].url} alt="" />}
            <div className="jviewer-bar">
              <button className="icon-btn" aria-label="Previous" disabled={viewing.n === 0} onClick={() => setViewing({ ...viewing, n: viewing.n - 1 })}><Icon name="left" /></button>
              <span>{viewing.n + 1} of {viewing.list.length}</span>
              <button className="icon-btn" aria-label="Next" disabled={viewing.n === viewing.list.length - 1} onClick={() => setViewing({ ...viewing, n: viewing.n + 1 })}><Icon name="right" /></button>
              <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)" }} onClick={() => remove(viewing.list[viewing.n])}>Delete</button>
              <button className="btn dark" onClick={() => setViewing(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {card && (
        <div className="modal-back" onClick={() => setCard(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <FirstCardMaker label={defaultLabel(card.title)} activityId={card.activityId} onClose={() => setCard(null)} />
          </div>
        </div>
      )}
      {logging && (
        <div className="modal-back" onClick={() => setLogging(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Log a first</h2>
            <div className="field"><label htmlFor="what">What did you do?</label><input id="what" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Went to my first open mic" /></div>
            <ReflectionForm title={title} needTitle photosOn={photosOn} onDone={() => window.location.reload()} />
          </div>
        </div>
      )}
      {editing && (
        <div className="modal-back" onClick={() => setEditing(null)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Edit your entry</h2>
            {editing.boardItemId || editing.activityId
              ? <p className="muted" style={{ margin: 0 }}>{editing.title}</p>
              : <div className="field"><label htmlFor="what2">What did you do?</label><input id="what2" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></div>}
            <ReflectionForm title={title} needTitle={!editing.boardItemId && !editing.activityId} photosOn={photosOn && (photos[editing.id] ?? []).length < 12}
              entry={{ id: editing.id, enjoyment: editing.enjoyment, wouldDoAgain: editing.wouldDoAgain, text: editing.text, day: cityToday(new Date(editing.createdAt)) }} onDone={() => window.location.reload()} />
          </div>
        </div>
      )}
    </div>
  );
}
