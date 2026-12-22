"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import { MAX_HIGHLIGHT_ITEMS, MAX_HIGHLIGHT_TITLE } from "@/lib/profileStyle";
import type { Highlight, HighlightItem } from "@/lib/highlights";
import { filterCss } from "@/lib/postMedia";
import Icon from "./Icon";
import StickerLayer from "./stories/StickerLayer";
import PhotoCrop, { pickPhoto } from "./PhotoCrop";

const IMAGE_MS = 5000;
const small = (url: string) => url.replace(/w=\d+/, "w=300").replace(/(\?|&)h=\d+/, "$1h=300");
const Media = ({ url, kind }: { url: string; kind: "image" | "video" }) =>
  kind === "video" ? <video src={`${url}#t=0.1`} muted playsInline preload="metadata" /> : <img src={small(url)} alt="" loading="lazy" />;

/** The named circles under a profile's bio. */
export default function Highlights({ initial, isMe, admin, uploads, onMessage }: { initial: Highlight[]; isMe: boolean; admin: boolean; uploads: boolean; onMessage: (m: string) => void }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [edit, setEdit] = useState<Highlight | "new" | null>(null);
  const shown = initial.find((h) => h.id === open);
  const done = (m: string) => { setEdit(null); setOpen(null); onMessage(m); router.refresh(); };
  if (!initial.length && !isMe) return null;
  return (
    <>
      <div className="highlights" role="group" aria-label="Highlights">
        {isMe && (
          <button className="story" onClick={() => setEdit("new")}>
            <span className="hl-ring add"><Icon name="plus" size={26} /></span><span className="story-label">New</span>
          </button>
        )}
        {initial.map((h) => (
          <button key={h.id} className="story" aria-label={`Highlight: ${h.title}`} onClick={() => (h.items.length ? setOpen(h.id) : setEdit(h))}>
            <span className="hl-ring">{h.cover ? <Media {...h.cover} /> : <Icon name="image" size={24} />}</span><span className="story-label">{h.title}</span>
          </button>
        ))}
      </div>
      {shown && (
        <Viewer h={shown} onClose={() => setOpen(null)} onEdit={isMe ? () => { setOpen(null); setEdit(shown); } : undefined}
          onTakeDown={admin && !isMe ? async () => { await call(`/api/highlights/${shown.id}`, undefined, "DELETE").then(() => done("Highlight taken down"), (e) => onMessage(e.message)); } : undefined} />
      )}
      {edit && <Editor h={edit === "new" ? null : edit} uploads={uploads} onClose={() => setEdit(null)} onDone={done} />}
    </>
  );
}

function Viewer({ h, onClose, onEdit, onTakeDown }: { h: Highlight; onClose: () => void; onEdit?: () => void; onTakeDown?: () => void }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const it = h.items[i];
  const next = () => (i < h.items.length - 1 ? setI(i + 1) : onClose());
  const prev = () => setI(Math.max(0, i - 1));
  useEffect(() => {
    if (!it || paused || it.kind === "video") return;
    const t = setTimeout(next, IMAGE_MS);
    return () => clearTimeout(t);
  }, [i, paused]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); else if (e.key === "ArrowRight") next(); else if (e.key === "ArrowLeft") prev(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  if (!it) return null;
  const hold = { onPointerDown: () => setPaused(true), onPointerUp: () => setPaused(false), onPointerCancel: () => setPaused(false), onPointerLeave: () => setPaused(false) };
  return (
    <div className="story-view" role="dialog" aria-modal="true" aria-label={`Highlight: ${h.title}`}>
      <div className="story-frame">
        <div className="story-bars">
          {h.items.map((x, n) => <span key={x.key} className="story-bar"><i key={`${x.key}-${i}`} className={n < i ? "full" : n === i && it.kind === "image" ? "run" : ""} style={paused ? { animationPlayState: "paused" } : undefined} /></span>)}
        </div>
        <div className="story-top">
          <b>{h.title}</b>
          <span className="story-time">{new Date(it.at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
          {(it.friendsOnly || it.closeOnly) && <span className="story-time">{it.closeOnly ? "Close friends" : "Friends"}</span>}
          <button className="story-close" onClick={onClose} aria-label="Close" autoFocus><Icon name="x" size={22} /></button>
        </div>
        {!it.postId ? (
          <div className="hl-stage" key={it.key}>
            {it.kind === "video"
              ? <video src={it.url} autoPlay playsInline onEnded={next} className={`st-media ${it.look?.fit === "cover" ? "cover" : ""}`} style={{ filter: filterCss(it.look?.filter) }} onLoadedMetadata={(e) => { if (it.look?.start) e.currentTarget.currentTime = it.look.start; }} onTimeUpdate={(e) => { if (it.look?.end && e.currentTarget.currentTime >= it.look.end) next(); }} />
              : <img src={it.url} alt="" className="st-media" />}
          </div>
        ) : it.kind === "video"
          ? <video key={it.key} src={it.url} autoPlay playsInline onEnded={next} className="story-media" />
          : <img key={it.key} src={it.url} alt="" className="story-media" />}
        <button className="story-tap left" aria-label="Previous" onClick={prev} {...hold} />
        <button className="story-tap right" aria-label="Next" onClick={next} {...hold} />
        {!!it.stickers?.length && <div className="hl-stage over"><StickerLayer stickers={it.stickers} /></div>}
        <div className="story-bottom">
          {it.caption && <p className="story-caption">{it.caption}</p>}
          <div className="row" style={{ gap: 8 }}>
            {it.postId && <Link href={`/p/${it.postId}`} className="btn sm white">See post</Link>}
            {onEdit && <button className="btn sm white" onClick={onEdit}>Edit highlight</button>}
            {onTakeDown && <button className="btn sm danger" onClick={onTakeDown}>Take down</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Editor({ h, uploads, onClose, onDone }: { h: Highlight | null; uploads: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const [title, setTitle] = useState(h?.title ?? "");
  const [keys, setKeys] = useState<string[]>(h?.items.map((i) => i.key) ?? []);
  const [choices, setChoices] = useState<HighlightItem[] | null>(null);
  const [cover, setCover] = useState<string | { path: string } | null>(h?.coverKey ?? null);
  const [coverUrl, setCoverUrl] = useState(h?.coverKey === "photo" ? h.cover!.url : "");
  const [crop, setCrop] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    call<{ choices: HighlightItem[] }>("/api/highlights", undefined, "GET").then((r) => {
      // Older stories already in this highlight aren't in the list any more, so keep showing them.
      const known = new Set(r.choices.map((c) => c.key));
      setChoices([...(h?.items.filter((i) => !known.has(i.key)) ?? []), ...r.choices]);
    }, (e) => { setChoices([]); setErr(e.message); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (k: string) => {
    if (!keys.includes(k) && keys.length >= MAX_HIGHLIGHT_ITEMS) return setErr(`A highlight can hold ${MAX_HIGHLIGHT_ITEMS} posts and stories.`);
    setErr("");
    setKeys(keys.includes(k) ? keys.filter((x) => x !== k) : [...keys, k]);
    if (cover === k) setCover(null);
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  const save = () => run(async () => {
    const data = { title, items: keys, cover };
    await (h ? call(`/api/highlights/${h.id}`, data, "PATCH") : call("/api/highlights", data));
    onDone("Highlight saved");
  });
  if (crop) {
    return <PhotoCrop file={crop} ratio={1} width={480} round title="Cover photo" onClose={() => setCrop(null)} onDone={(f) => {
      setCrop(null);
      run(async () => { const { path } = await uploadFile(f); setCover({ path }); setCoverUrl(URL.createObjectURL(f)); });
    }} />;
  }
  const picked = keys.flatMap((k) => choices?.find((c) => c.key === k) ?? []);
  const onCover = typeof cover === "string" && cover !== "photo" ? cover : coverUrl && cover ? "photo" : keys[0];
  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal stack">
        <h2>{h ? "Edit highlight" : "New highlight"}</h2>
        <div className="field"><label htmlFor="hl-title">Name</label><input id="hl-title" value={title} maxLength={MAX_HIGHLIGHT_TITLE} onChange={(e) => setTitle(e.target.value)} placeholder="Coffee spots, Summer 2026" /></div>
        <div>
          <label>Posts and stories{keys.length ? ` (${keys.length} picked)` : ""}</label>
          {!choices ? <p className="muted small">Loading…</p> : choices.length === 0 ? <p className="muted small">Share a post or a story first, then you can keep it here.</p> : (
            <div className="hl-choices">
              {choices.map((c) => {
                const n = keys.indexOf(c.key);
                return (
                  <button key={c.key} className={`tile ${n >= 0 ? "picked" : ""}`} aria-pressed={n >= 0} aria-label={`${c.postId ? "Post" : "Story"}: ${c.caption.slice(0, 60) || "no caption"}`} onClick={() => toggle(c.key)}>
                    <Media url={c.url} kind={c.kind} />
                    {!c.postId && <span className="tile-hidden">{c.closeOnly ? "Close friends story" : c.friendsOnly ? "Friends story" : "Story"}</span>}
                    {n >= 0 && <span className="hl-n">{n + 1}</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {picked.length > 0 && (
          <div>
            <label>Cover</label>
            <div className="hl-covers">
              {coverUrl && <button className={`hl-ring ${onCover === "photo" ? "on" : ""}`} aria-label="Your cover photo" aria-pressed={onCover === "photo"} onClick={() => setCover(typeof cover === "object" && cover ? cover : "photo")}><img src={coverUrl} alt="" /></button>}
              {picked.map((c) => <button key={c.key} className={`hl-ring ${onCover === c.key ? "on" : ""}`} aria-label={`Use as cover: ${c.caption.slice(0, 40) || "photo"}`} aria-pressed={onCover === c.key} onClick={() => { setCover(c.key); setCoverUrl(""); }}><Media url={c.url} kind={c.kind} /></button>)}
              {uploads && <label className="hl-ring add" aria-label="Upload a cover photo" style={{ margin: 0 }}><Icon name="camera" size={20} /><input type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e, setCrop, setErr)} /></label>}
            </div>
          </div>
        )}
        <p className="muted small" style={{ margin: 0 }}>Anyone who can see your profile can see your highlights. Stories for friends or close friends stay that way.</p>
        {err && <p className="error">{err}</p>}
        <div className="row">
          <button className="btn primary" disabled={busy || !title.trim() || !keys.length} onClick={save}>{busy ? "Saving…" : "Save"}</button>
          <button className="btn" onClick={onClose}>Cancel</button>
          {h && <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)" }} disabled={busy} onClick={() => (sure ? run(async () => { await call(`/api/highlights/${h.id}`, undefined, "DELETE"); onDone("Highlight removed. Your posts are still on your profile."); }) : setSure(true))}>{sure ? "Tap again to remove" : "Remove"}</button>}
        </div>
      </div>
    </div>
  );
}
