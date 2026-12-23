"use client";
// Choosing a story template, and choosing photos from your Life Board albums to put in it.
import { useState } from "react";
import { photoDay, photoSrc, type AlbumPhoto } from "@/lib/albums";
import type { Filled } from "@/lib/storyPhoto";
import { CENTRED, GROUPS, TEMPLATES, type Template } from "@/lib/storyTemplates";
import Icon from "../Icon";
import { TemplatePreview } from "./TemplateArt";

export const fromAlbum = (p: AlbumPhoto): Filled => ({ url: photoSrc(p.id, "full"), w: p.w || 1, h: p.h || 1, crop: CENTRED, day: photoDay(p) });

export function TemplateSheet({ photos, now, merge, onMerge, onPick, onApart, onClose }: {
  photos: Filled[]; /** The one in use. */ now?: string;
  /** Several separate photos are open: put them all in one story? */
  merge?: { count: number; on: boolean }; onMerge?: (on: boolean) => void;
  onPick: (t: Template) => void; /** Skip templates and share each photo by itself. */ onApart?: () => void; onClose: () => void;
}) {
  return (
    <div className="st-gallery" role="dialog" aria-modal="true" aria-label="Story templates">
      <div className="st-ghead"><button className="st-x" onClick={onClose} aria-label="Back"><Icon name="x" size={24} /></button><h2>Templates</h2></div>
      {onApart && <button className="st-big" onClick={onApart}><Icon name="stack" size={24} /><span><b>{photos.length > 1 ? "No template, one story each" : "No template, just the photo"}</b></span></button>}
      {merge && <label className="st-merge"><input type="checkbox" checked={merge.on} onChange={(e) => onMerge?.(e.target.checked)} /> Put all {merge.count} photos in one story</label>}
      {GROUPS.map((g) => (
        <section key={g}>
          <h3>{g}</h3>
          <div className="st-shelf">
            {TEMPLATES.filter((t) => t.group === g).map((t) => (
              <button key={t.id} onClick={() => onPick(t)} aria-pressed={now === t.id} className={now === t.id ? "on" : ""} aria-label={`${t.name}, ${t.slots.length === 1 ? "1 photo" : `${t.slots.length} photos`}`}>
                <TemplatePreview t={t} photos={t.slots.map((_, i) => photos[i] ?? null)} />
                <b>{t.name}</b>{!t.id.startsWith("grid") && <small>{t.slots.length === 1 ? "1 photo" : `${t.slots.length} photos`}</small>}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

const nameOf = (key: string) => (key ? key[0].toUpperCase() + key.slice(1) : "On your board");

export function BoardPhotos({ photos, start, most, onPick, onClose }: { photos: AlbumPhoto[]; start?: string; /** How many can be picked. */ most: number; onPick: (p: AlbumPhoto[]) => void; onClose: () => void }) {
  const sections = [...new Set(photos.map((p) => p.section))];
  const [at, setAt] = useState<string | null>(start !== undefined && sections.includes(start) ? start : null);
  const [picked, setPicked] = useState<string[]>([]);
  const shown = at === null ? photos : photos.filter((p) => p.section === at);
  const tap = (id: string) => setPicked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : most === 1 ? [id] : xs.length < most ? [...xs, id] : xs));
  return (
    <div className="st-gallery" role="dialog" aria-modal="true" aria-label="Photos from your Life Board">
      <div className="st-ghead"><button className="st-x" onClick={onClose} aria-label="Back"><Icon name="x" size={24} /></button><h2>From your Life Board</h2></div>
      {sections.length > 1 && <div className="st-chips">{[null, ...sections].map((s) => <button key={s ?? "*"} aria-pressed={at === s} className={at === s ? "on" : ""} onClick={() => setAt(s)}>{s === null ? "All" : nameOf(s)}</button>)}</div>}
      <div className="st-pics">
        {shown.map((p) => { const n = picked.indexOf(p.id); return <button key={p.id} aria-pressed={n >= 0} aria-label={p.caption || `Photo from ${photoDay(p)}`} onClick={() => tap(p.id)} className={n >= 0 ? "on" : ""}><img src={photoSrc(p.id, "small")} alt="" loading="lazy" />{n >= 0 && <i>{n + 1}</i>}</button>; })}
      </div>
      <div className="st-gfoot">
        <small>{most === 1 ? "Pick a photo." : `Pick up to ${most}.`} They stay private until you share the story.</small>
        <button disabled={!picked.length} onClick={() => onPick(picked.map((id) => photos.find((p) => p.id === id)!))}>{picked.length > 1 ? `Use ${picked.length} photos` : "Use photo"}</button>
      </div>
    </div>
  );
}
