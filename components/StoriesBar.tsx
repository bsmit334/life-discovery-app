"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import type { Story, StoryRing } from "@/lib/stories";
import type { Profile } from "@/lib/types";
import Avatar from "./Avatar";
import AddToHighlight from "./AddToHighlight";
import Icon from "./Icon";

const REACTIONS: [string, string][] = [["love", "Love this"], ["in", "I'm in"], ["jealous", "So jealous"], ["fun", "Have fun"]];
const IMAGE_MS = 5000;

function ago(iso: string) {
  const m = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h`;
}

/** "Out now": 24-hour stories from people you follow, as rings at the top of Home. */
export default function StoriesBar({ initial, me, uploads, children }: { initial: StoryRing[]; me: Profile; uploads: boolean; /** More circles for the same row, after the stories. */ children?: React.ReactNode }) {
  const [rings, setRings] = useState(initial);
  const [open, setOpen] = useState<{ ring: number; story: number } | null>(null);
  const [compose, setCompose] = useState(false);
  const mine = rings.find((r) => r.isMe);
  const others = rings.filter((r) => !r.isMe);
  const ordered = mine ? [mine, ...others] : others;

  async function refresh() {
    const r = await fetch("/api/stories").then((x) => x.json()).catch(() => null);
    if (r?.rings) setRings(r.rings);
  }

  return (
    <>
      <nav className={`out-now ${children ? "with-sections" : ""}`} aria-label={children ? "Stories and sections" : "Out now"}>
        <div className="story">
          <button className="story-ring-btn" onClick={() => (mine ? setOpen({ ring: 0, story: 0 }) : setCompose(true))} aria-label={mine ? "Your story" : "Add to your story"}>
            <span className={`story-ring ${mine ? "live seen" : "add"}`}><Avatar p={me} size={60} /></span>
          </button>
          <button className="story-plus" onClick={() => setCompose(true)} aria-label="Add to your story"><Icon name="plus" size={14} /></button>
          <span className="story-label">Your story</span>
        </div>
        {others.map((r) => (
          <button key={r.user.id} className="story" onClick={() => setOpen({ ring: ordered.indexOf(r), story: Math.max(0, r.stories.findIndex((s) => !s.seen)) })}>
            <span className={`story-ring live ${r.seen ? "seen" : ""}`}><Avatar p={r.user} size={60} /></span>
            <span className="story-label">{r.user.username}</span>
          </button>
        ))}
        {others.length === 0 && !children && (
          <div className="out-now-hint muted small">
            Out somewhere or trying something new? Share it for 24 hours. <Link href="/feed" className="linkish">Find friends</Link>
          </div>
        )}
        {children}
      </nav>
      {open && (
        <Viewer
          rings={ordered}
          at={open}
          onMove={setOpen}
          onClose={() => { setOpen(null); refresh(); }}
          onDeleted={() => { setOpen(null); refresh(); }}
        />
      )}
      {compose && <Composer uploads={uploads} onClose={() => setCompose(false)} onDone={() => { setCompose(false); refresh(); }} />}
    </>
  );
}

function Viewer({ rings, at, onMove, onClose, onDeleted }: {
  rings: StoryRing[]; at: { ring: number; story: number }; onMove: (a: { ring: number; story: number } | null) => void; onClose: () => void; onDeleted: () => void;
}) {
  const ring = rings[at.ring];
  const story: Story | undefined = ring?.stories[at.story];
  const [paused, setPaused] = useState(false);
  const [reaction, setReaction] = useState<string | undefined>(story?.myReaction);
  const [viewers, setViewers] = useState<{ profile: Profile; reaction?: string }[] | null>(null);
  const [keeping, setKeeping] = useState(false);
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function next() {
    if (!ring) return onClose();
    if (at.story < ring.stories.length - 1) onMove({ ring: at.ring, story: at.story + 1 });
    else if (at.ring < rings.length - 1) onMove({ ring: at.ring + 1, story: 0 });
    else onClose();
  }
  function prev() {
    if (at.story > 0) onMove({ ring: at.ring, story: at.story - 1 });
    else if (at.ring > 0) onMove({ ring: at.ring - 1, story: rings[at.ring - 1].stories.length - 1 });
  }

  useEffect(() => {
    if (!story) return;
    setReaction(story.myReaction);
    setViewers(null);
    setKeeping(false);
    setMsg("");
    if (!ring.isMe) call(`/api/stories/${story.id}/view`).catch(() => {});
  }, [story?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!story || paused || story.mediaKind === "video" || viewers || keeping) return;
    timer.current = setTimeout(next, IMAGE_MS);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!story) return null;
  async function pick(r: string) {
    const value = reaction === r ? null : r;
    setReaction(value ?? undefined);
    try {
      await call("/api/reactions", { kind: "story", id: story!.id, reaction: value });
      if (value) setMsg(`Sent "${REACTIONS.find(([k]) => k === value)![1]}" to ${ring.user.username}`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  return (
    <div className="story-view" role="dialog" aria-label={`Story by ${ring.user.username}`}>
      <div className="story-frame">
        <div className="story-bars">
          {ring.stories.map((s, i) => (
            <span key={s.id} className="story-bar"><i className={i < at.story ? "full" : i === at.story && !paused && story.mediaKind === "image" && !viewers && !keeping ? "run" : ""} key={`${s.id}-${at.story}`} /></span>
          ))}
        </div>
        <div className="story-top">
          <Link href={`/u/${ring.user.username}`} className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
            <Avatar p={ring.user} size={32} /><b>{ring.user.username}</b><span className="story-time">{ago(story.createdAt)}</span>
          </Link>
          {story.audience === "friends" && <span className="story-time">Friends</span>}
          <button className="story-close" onClick={onClose} aria-label="Close"><Icon name="x" size={22} /></button>
        </div>
        {story.mediaKind === "video"
          ? <video key={story.id} src={story.mediaUrl} autoPlay playsInline muted={false} onEnded={next} className="story-media" onPause={() => setPaused(true)} onPlay={() => setPaused(false)} />
          : <img key={story.id} src={story.mediaUrl} alt="" className="story-media" />}
        <button className="story-tap left" aria-label="Previous" onClick={prev} onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} />
        <button className="story-tap right" aria-label="Next" onClick={next} onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} />
        <div className="story-bottom">
          {story.caption && <p className="story-caption">{story.caption}</p>}
          {story.activityId && story.activityTitle && <Link href={`/activity/${story.activityId}`} className="story-place">{story.activityTitle}</Link>}
          {ring.isMe ? (
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm white" onClick={async () => setViewers(await fetch(`/api/stories/${story.id}/viewers`).then((r) => r.json()).catch(() => []))}>Seen by</button>
              <button className="btn sm white" onClick={() => setKeeping(true)}>Highlight</button>
              <button className="btn sm white" onClick={async () => { await call(`/api/stories/${story.id}`, undefined, "DELETE").catch(() => {}); onDeleted(); }}>Delete</button>
            </div>
          ) : (
            <div className="story-reacts">
              {REACTIONS.map(([k, label]) => <button key={k} className={reaction === k ? "on" : ""} onClick={() => pick(k)}>{label}</button>)}
              <button onClick={async () => { try { await call(`/api/stories/${story.id}`); setMsg("Reported. A curator will review it."); } catch (e) { setMsg((e as Error).message); } }}>Report</button>
            </div>
          )}
          {msg && <p className="small" style={{ margin: 0 }}>{msg}</p>}
        </div>
        {keeping && <AddToHighlight itemKey={`story:${story.id}`} friendsOnly={story.audience === "friends"} onClose={() => setKeeping(false)} onDone={(m) => { setKeeping(false); setMsg(m); }} />}
        {viewers && (
          <div className="story-viewers" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><b>Seen by {viewers.length}</b><button className="linkish" onClick={() => setViewers(null)}>Close</button></div>
            {viewers.length === 0 && <p className="muted small">Nobody yet.</p>}
            {viewers.map((v) => (
              <Link key={v.profile.id} href={`/u/${v.profile.username}`} className="list-row">
                <Avatar p={v.profile} size={32} /><b>{v.profile.username}</b>
                {v.reaction && <span className="muted small" style={{ marginLeft: "auto" }}>{REACTIONS.find(([k]) => k === v.reaction)?.[1]}</span>}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Composer({ uploads, onClose, onDone }: { uploads: boolean; onClose: () => void; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState<"followers" | "friends">("followers");
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  async function share() {
    if (!file) return setErr("Pick a photo or video first.");
    setBusy(true);
    setErr("");
    try {
      const up = await uploadFile(file, setPct);
      await call("/api/stories", { path: up.path, caption, audience });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal stack" onClick={(e) => e.stopPropagation()}>
        <h2>Add to your story</h2>
        {!uploads ? (
          <p className="muted">Photo and video uploads switch on once the site&apos;s storage keys are added.</p>
        ) : (
          <>
            <p className="muted small" style={{ margin: 0 }}>Where you are or what you just tried. It disappears after 24 hours.</p>
            <label className="story-pick">
              {preview
                ? file?.type.startsWith("video/") ? <video src={preview} muted playsInline autoPlay loop /> : <img src={preview} alt="" />
                : <span className="muted">Tap to pick a photo or video</span>}
              <input type="file" accept="image/*,video/*" hidden onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setFile(f);
                setPreview(URL.createObjectURL(f));
              }} />
            </label>
            <input placeholder="Say something (optional)" value={caption} maxLength={200} onChange={(e) => setCaption(e.target.value)} />
            <div className="cchips">
              <button className={`chip ${audience === "followers" ? "on" : ""}`} onClick={() => setAudience("followers")}>Followers</button>
              <button className={`chip ${audience === "friends" ? "on" : ""}`} onClick={() => setAudience("friends")}>Friends only</button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>Only share what you made or have permission to share. Lively never adds your location.</p>
          </>
        )}
        {err && <p className="error">{err}</p>}
        <div className="row">
          {uploads && <button className="btn primary" disabled={busy || !file} onClick={share}>{busy ? `Sharing ${pct}%` : "Share to story"}</button>}
          <button className="btn" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
