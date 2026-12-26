"use client";
// Your own photos on a board: adding a batch, opening one, and seeing the first and latest side by side.
// They're private: the pictures come from an address that only works for you (and, for a photo you
// share, the friends editing that board with you).
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Icon from "../Icon";
import SaveOne from "./SaveOne";
import { savablePhotos } from "@/lib/savePhotos";
import { call } from "@/lib/client";
import { changedSomething } from "@/lib/ownChange";
import { apart, photoDay, photoSrc, takenDay, type AlbumPhoto } from "@/lib/albums";
import { cityToday, fmtDate } from "@/lib/dates";
import { REPORT_KINDS, type ReportKind } from "@/lib/reportKinds";

const ALBUM_REASONS = ["privacy", "unsafe", "copyright", "other"] as const satisfies readonly ReportKind[];

const full = { month: "short", day: "numeric", year: "numeric" } as const;
export const photoDate = (p: AlbumPhoto) => fmtDate(photoDay(p), full);

/** Redrawn smaller in the browser, which also leaves out where it was taken and the camera's details. */
async function shrink(bmp: ImageBitmap, side: number, quality: number): Promise<Blob> {
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", quality));
  if (!b) throw new Error("We couldn't read that photo.");
  return b;
}

/** Shrinks a photo and sends it to private storage. */
export async function sendPhoto<T>(f: File, url: string, fields: Record<string, string>): Promise<T> {
  const taken = takenDay(new Uint8Array(await f.slice(0, 131072).arrayBuffer()));
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" }).catch(() => { throw new Error("We couldn't read that photo. A screenshot of it usually works."); });
  const d = new FormData();
  try {
    d.set("full", await shrink(bmp, 1600, 0.82));
    d.set("small", await shrink(bmp, 640, 0.75));
    d.set("w", String(bmp.width));
    d.set("h", String(bmp.height));
  } finally { bmp.close(); }
  for (const [k, v] of Object.entries(fields)) d.set(k, v);
  // A date in the future is a camera with the wrong clock.
  if (taken && taken <= cityToday()) d.set("takenOn", taken);
  const r = await fetch(url, { method: "POST", body: d });
  changedSomething();
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "That photo didn't upload. Try again.");
  return j as T;
}
const send = (f: File, to: { section: string; boardId: string | null; shared: boolean }) =>
  sendPhoto<AlbumPhoto>(f, "/api/board/photos", { section: to.section, ...(to.boardId ? { boardId: to.boardId } : {}), ...(to.shared ? { shared: "1" } : {}) });

export function AddPhotos({ section, name, boardId, together, album = null, seenBy = "", onAdded, onClose }: {
  section: string; name: string; boardId: string | null; together: boolean; /** In a shared album: who sees what you add. */ album?: string | null; /** Who else sees your own photos on this board, if you chose that. */ seenBy?: string; onAdded: (p: AlbumPhoto) => void; onClose: () => void;
}) {
  const [shared, setShared] = useState(false);
  const [at, setAt] = useState<{ n: number; of: number } | null>(null);
  const [failed, setFailed] = useState<{ files: File[]; why: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  async function add(files: File[]) {
    if (!files.length || at) return;
    setFailed(null);
    const bad: File[] = [];
    let why = "", done = 0;
    // One at a time: phones run out of memory opening several big photos at once.
    for (const [n, f] of files.entries()) {
      setAt({ n: n + 1, of: files.length });
      try { onAdded(await send(f, { section, boardId, shared })); done++; }
      catch (e) { bad.push(f); why = (e as Error).message; }
    }
    setAt(null);
    if (input.current) input.current.value = "";
    if (bad.length) setFailed({ files: bad, why });
    else if (done) onClose();
  }
  return (
    <div className="modal-back" onClick={() => !at && onClose()}>
      <div className="modal stack" role="dialog" aria-modal="true" aria-label={`Add photos to ${name}`} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>Add photos to {name}</h2>
          <button className="icon-btn" aria-label="Close" disabled={!!at} onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <label className={`al-drop ${at ? "busy" : ""}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add([...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"))); }}>
          <input ref={input} type="file" accept="image/*" multiple disabled={!!at} onChange={(e) => void add([...(e.target.files ?? [])])} />
          <Icon name="image" size={26} />
          <b aria-live="polite">{at ? `Adding ${at.n} of ${at.of}...` : "Choose photos"}</b>
          <span>{at ? "Keep this open until it's done." : "Pick as many as you like. They keep the date they were taken."}</span>
          {at && <span className="pf-meter"><i style={{ width: `${((at.n - 0.5) / at.of) * 100}%` }} /></span>}
        </label>
        {failed && (
          <div role="alert" className="al-failed">
            <p>{failed.files.length === 1 ? "1 photo wasn't added." : `${failed.files.length} photos weren't added.`} {failed.why}</p>
            <button className="btn sm" onClick={() => void add(failed.files)}>Try again</button>
          </div>
        )}
        {together && album === null && <label className="tick"><input type="checkbox" checked={shared} disabled={!!at} onChange={(e) => setShared(e.target.checked)} /> <span>Let the friends editing this board see and save these. Ask the people in them first.</span></label>}
        <p className="muted small" style={{ margin: 0 }}><Icon name={seenBy ? "globe" : "lock"} size={12} /> {seenBy ? `You chose to show your photos on this board, so ${seenBy} will see these too. Ask the people in them first.` : album !== null ? `You and ${album} can see and save these. Nobody else can. Ask the people in them first.` : together && shared ? "Only you and the friends editing this board can open them." : "Only you can open these, even if other people can see your board."}</p>
      </div>
    </div>
  );
}

/** Tell Lively about someone's photo. */
export function ReportPhoto({ id, by = "They", more, onOpen }: { id: string; /** Who added it, when we know. */ by?: string; /** What else they can do about it. */ more?: string; onOpen?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<ReportKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [told, setTold] = useState(false);
  const [error, setError] = useState("");
  const show = (v: boolean) => { setOpen(v); onOpen?.(v); };
  async function send() {
    setBusy(true);
    setError("");
    try { await call(`/api/board/photos/${id}/report`, { kind: why }); setTold(true); show(false); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  if (told) return <p className="small" role="status">Thanks. We&apos;ll look at it.{more ? ` ${more}` : ""}</p>;
  if (!open) return <button className="btn sm" onClick={() => show(true)}><Icon name="flag" size={14} /> Report</button>;
  return (
    <div className="al-why">
      <b>What&apos;s wrong with it?</b>
      {ALBUM_REASONS.map((k) => <label key={k} className="tick"><input type="radio" name="al-why" checked={why === k} onChange={() => setWhy(k)} /> <span>{REPORT_KINDS[k]}</span></label>)}
      <p className="muted small" style={{ margin: 0 }}>Someone at Lively opens the photo to check it. {by === "They" ? "They aren't" : `${by} isn't`} told who reported it.</p>
      <div className="row"><button className="btn sm" disabled={!why || busy} onClick={() => void send()}>{busy ? "Sending..." : "Send report"}</button><button className="btn sm" disabled={busy} onClick={() => show(false)}>Cancel</button></div>
      {error && <p className="pc-error" role="alert">{error}</p>}
    </div>
  );
}

export function PhotoView({ photo: p, all, together, album = false, owner = false, seenBy = "", places, note, noted, onGo, onChange, onRemove, onSaveMany, onClose }: {
  photo: AlbumPhoto; all: AlbumPhoto[]; together: boolean; /** In a shared album, where everything is seen by everyone in it. */ album?: boolean; /** You made this board, so you can take other people's photos off it. */ owner?: boolean; /** Who else sees your own photos on this board: "everyone", "your friends", or nobody. */ seenBy?: string; places: { key: string; name: string }[];
  /** The note on it. */ note: ReactNode; noted: boolean;
  onGo: (id: string) => void; onChange: (p: AlbumPhoto) => void; onRemove: (id: string) => void; /** Opens the list to save several from. */ onSaveMany?: () => void; onClose: () => void;
}) {
  const [caption, setCaption] = useState(p.caption);
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reporting, setReporting] = useState(false);
  useEffect(() => { setCaption(p.caption); setError(""); setSure(false); setReporting(false); }, [p.id]);
  const by = p.by?.split(" ")[0] || "them";
  async function takeOff() {
    setBusy(true);
    setError("");
    try { await call(`/api/board/photos/${p.id}`, undefined, "DELETE"); onRemove(p.id); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  const at = all.findIndex((x) => x.id === p.id), prev = all[at - 1], next = all[at + 1];
  const save = async (d: Record<string, unknown>) => {
    setError("");
    try { onChange(await call<AlbumPhoto>(`/api/board/photos/${p.id}`, d, "PATCH")); } catch (e) { setError((e as Error).message); }
  };
  const keepCaption = () => { if (p.mine && caption.trim() !== p.caption) void save({ caption }); };
  const go = (id: string) => { keepCaption(); onGo(id); };
  const shut = () => { keepCaption(); onClose(); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.("input, select, textarea")) return;
      if (e.key === "Escape") shut();
      if (e.key === "ArrowLeft" && prev) go(prev.id);
      if (e.key === "ArrowRight" && next) go(next.id);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const saver = <SaveOne key={p.id} photo={savablePhotos([p], [], [], "").photos[0]} onMore={onSaveMany && all.length > 1 ? () => { keepCaption(); onSaveMany(); } : undefined} />;
  return (
    <div className="modal-back" onClick={shut}>
      <div className="modal al-view" role="dialog" aria-modal="true" aria-label={p.caption || "Photo"} onClick={(e) => e.stopPropagation()}>
        <div className="al-pic">
          <img src={photoSrc(p.id, "full")} alt={p.caption || `Photo from ${photoDate(p)}`} style={{ aspectRatio: p.w && p.h ? `${p.w} / ${p.h}` : undefined }} />
          <button className="icon-btn al-x" aria-label="Close" onClick={shut}><Icon name="x" size={18} /></button>
          {prev && <button className="icon-btn al-prev" aria-label="Photo before" onClick={() => go(prev.id)}><Icon name="left" size={18} /></button>}
          {next && <button className="icon-btn al-next" aria-label="Next photo" onClick={() => go(next.id)}><Icon name="right" size={18} /></button>}
        </div>
        <div className="al-side">
          {p.mine ? (
            <>
              <div className="field"><label htmlFor="al-c">Caption</label><input id="al-c" value={caption} maxLength={120} placeholder="Where, who, what happened" onChange={(e) => setCaption(e.target.value)} onBlur={keepCaption} /></div>
              {note}
              <div className="pc-two">
                <div className="field"><label htmlFor="al-d">Date</label><input id="al-d" type="date" max={cityToday()} value={photoDay(p)} onChange={(e) => { if (e.target.value) void save({ takenOn: e.target.value }); }} /></div>
                <div className="field"><label htmlFor="al-s">On</label><select id="al-s" value={p.section} onChange={(e) => void save({ section: e.target.value })}>{places.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</select></div>
              </div>
              {together && !album && <label className="tick"><input type="checkbox" checked={p.shared} onChange={(e) => void save({ shared: e.target.checked })} /> <span>Friends editing this board can see and save it{noted ? ", and read its note" : ""}</span></label>}
              <p className="muted small" style={{ margin: "4px 0 10px" }}><Icon name={seenBy ? "globe" : "lock"} size={12} /> {album ? "Everyone in this album can see and save it." : seenBy ? `Shows on your board to ${seenBy}.` : p.shared ? "You and the friends editing this board." : "Only you can see this."}</p>
              {saver}
              <Link className="btn sm" style={{ marginBottom: 10 }} href={`/stories/new?photo=${p.id}`}><Icon name="plus" size={14} /> Add to your story</Link>
              {sure ? (
                <div className="row"><button className="btn sm bdel" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await call(`/api/board/photos/${p.id}`, undefined, "DELETE"); onRemove(p.id); } catch (e) { setError((e as Error).message); setBusy(false); } }}>{busy ? "Deleting..." : "Delete for good"}</button><button className="btn sm" disabled={busy} onClick={() => setSure(false)}>Keep it</button></div>
              ) : <button className="btn sm" onClick={() => setSure(true)}><Icon name="trash" size={14} /> Delete photo</button>}
            </>
          ) : <><b>{p.caption || photoDate(p)}</b><p className="muted small">Added by {by}, {photoDate(p)}</p>
            {note}
            {saver}
            <div className={reporting ? "" : "row"} style={{ marginTop: 8 }}>
                {!reporting && owner && !sure && <button className="btn sm" onClick={() => setSure(true)}><Icon name="x" size={14} /> Take it out</button>}
                {!reporting && owner && sure && <><button className="btn sm bdel" disabled={busy} onClick={() => void takeOff()}>{busy ? "Taking it out..." : `Give it back to ${by}`}</button><button className="btn sm" disabled={busy} onClick={() => setSure(false)}>Keep it</button></>}
                {!sure && <ReportPhoto key={p.id} id={p.id} by={by} more={owner ? "You can also take it out." : "You can also ask the person who made this to take it out."} onOpen={setReporting} />}
              </div></>}
          {error && <p className="pc-error" role="alert">{error}</p>}
        </div>
      </div>
    </div>
  );
}

/** Two of your photos on one tile: where you started and where you are. */
export function PairFace({ a, b }: { a: AlbumPhoto; b: AlbumPhoto }) {
  return (
    <span className="tm pair">
      {[a, b].map((p, k) => <span key={k}><img src={photoSrc(p.id, "small")} alt="" /><small>{photoDate(p)}</small></span>)}
      <em>{apart(photoDay(a), photoDay(b))}</em>
    </span>
  );
}

export function CompareView({ photos, first, onClose }: { photos: AlbumPhoto[]; first: [AlbumPhoto, AlbumPhoto]; onClose: () => void }) {
  const [pair, setPair] = useState<[string, string]>([first[0].id, first[1].id]);
  const [cut, setCut] = useState(50);
  const [way, setWay] = useState<"beside" | "slide">("beside");
  const get = (id: string, or: AlbumPhoto) => photos.find((p) => p.id === id) ?? or;
  const a = get(pair[0], first[0]), b = get(pair[1], first[1]);
  const strip = [...photos].reverse();
  const pick = (k: 0 | 1, label: string) => (
    <div className="field"><label>{label}</label>
      <div className="al-strip">{strip.map((p) => <button key={p.id} className={pair[k] === p.id ? "on" : ""} aria-pressed={pair[k] === p.id} aria-label={`${label}: ${photoDate(p)}`} onClick={() => setPair(k ? [pair[0], p.id] : [p.id, pair[1]])}><img src={photoSrc(p.id, "small")} alt="" loading="lazy" /></button>)}</div>
    </div>
  );
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack al-compare ps-sheet" role="dialog" aria-modal="true" aria-label="Then and now" onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ flexWrap: "nowrap" }}>
          <h2 style={{ margin: 0 }}>Then and now</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="x" size={18} /></button>
        </div>
        <div className="seg" role="group" aria-label="How to compare"><button className={way === "beside" ? "on" : ""} aria-pressed={way === "beside"} onClick={() => setWay("beside")}>Side by side</button><button className={way === "slide" ? "on" : ""} aria-pressed={way === "slide"} onClick={() => setWay("slide")}>Slide across</button></div>
        {way === "beside" ? (
          <div className="al-two">{[a, b].map((p, k) => <figure key={k}><img src={photoSrc(p.id, "full")} alt={p.caption || photoDate(p)} /><figcaption>{photoDate(p)}</figcaption></figure>)}</div>
        ) : (
          <div className="al-slide" style={{ "--cut": `${cut}%` } as React.CSSProperties}>
            <img src={photoSrc(b.id, "full")} alt={`Now: ${photoDate(b)}`} />
            <img className="then" src={photoSrc(a.id, "full")} alt={`Then: ${photoDate(a)}`} />
            <i aria-hidden />
            <small>{photoDate(a)}</small><small>{photoDate(b)}</small>
            <input type="range" min={0} max={100} value={cut} aria-label="Slide between then and now" onChange={(e) => setCut(Number(e.target.value))} />
          </div>
        )}
        <p className="muted small" style={{ margin: 0 }}>{apart(photoDay(a), photoDay(b))}</p>
        <Link className="btn sm" style={{ justifySelf: "start" }} href={`/stories/new?t=thennow&photos=${a.id},${b.id}`}><Icon name="plus" size={14} /> Make a story of these</Link>
        {photos.length > 2 && <>{pick(0, "Then")}{pick(1, "Now")}</>}
      </div>
    </div>
  );
}
