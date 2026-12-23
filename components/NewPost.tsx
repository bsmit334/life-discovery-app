"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { call, uploadFile } from "@/lib/client";
import { canShrink, openVideo, prepareVideo, stillFile, stillFromFile, Stopped, within } from "@/lib/videoFile";
import { MAX_LONG_SECONDS, MAX_PICK, MAX_UPLOAD } from "@/lib/videoPlan";
import FriendPicker from "./FriendPicker";
import MoreEditor, { useMoreOptions } from "./more/MoreEditor";
import { BLANK_MORE, inputOf, isBlank, type MoreDraft } from "@/lib/moreKinds";
import SkillPicker, { useSkills, type SkillPick } from "./skills/SkillPicker";
import {
  ASPECT_LABEL, ASPECT_RATIO, FILTERS, MAX_SLIDES, POST_ASPECTS, REEL_ASPECT, filterCss, isHeic, takePhotos,
  type Aspect, type PostFormat,
} from "@/lib/postMedia";
import { POST_TOPICS } from "@/lib/postTopics";
import type { Profile } from "@/lib/types";
import Avatar from "./Avatar";
import Icon from "./Icon";

// Instagram-style create flow: choose Post or Reel, pick photos or a video, crop (drag to
// frame, zoom), add a filter and trim, then write the caption and share. Photos have the
// crop and filter baked in here before upload. Videos are made smaller while you edit
// (lib/videoFile.ts); their crop, filter and trim are saved with the post and applied when it plays.

type Kind = "image" | "video";
interface Item {
  key: string;
  file: File;
  url: string;
  kind: Kind;
  w: number;
  h: number;
  zoom: number; // photos only, 1 to 3
  x: number; // 0-100, where the crop sits horizontally
  y: number;
  filter: string;
  duration: number; // videos
  start: number;
  end: number;
  thumb: string; // still for the strip and the filter previews
}
type Step = "pick" | "crop" | "edit" | "caption";

const IMAGE_OK = /^image\/(jpeg|png|webp|gif|avif|bmp)$/;
const VIDEO_OK = /^video\/(mp4|quicktime|webm)$/;
const OUT_W = 1080;

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const bakeable = (it: Item) => it.kind === "image" && it.file.type !== "image/gif";

/** Where the media sits inside a crop box of size W x H (the same rule as CSS object-position). */
function placement(it: Item, W: number, H: number) {
  if (!it.w || !it.h) return { left: 0, top: 0, dw: W, dh: H };
  const s = Math.max(W / it.w, H / it.h) * (it.kind === "image" ? it.zoom : 1);
  const dw = it.w * s, dh = it.h * s;
  return { left: (W - dw) * (it.x / 100), top: (H - dh) * (it.y / 100), dw, dh };
}

/** A video being made smaller in the background. */
interface Prep { stop: AbortController; done: Promise<File>; pct: number; onPct?: (pct: number) => void; /** Already uploaded, so trying again doesn't send it twice. */ path?: string }
/** What we're doing right now, and which files to try again if it doesn't work. */
interface Opening { video: boolean; slow: boolean }

function loadInfo(file: File, url: string, signal: AbortSignal): Promise<{ w: number; h: number; duration: number; thumb: string }> {
  if (file.type.startsWith("video/")) return openVideo(file, url, signal);
  return within(new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight, duration: 0, thumb: url });
    img.onerror = () => reject(new Error("can't be opened in this browser. Try a JPG or PNG, or a screenshot of it."));
    img.src = url;
  }), 20_000, "is taking too long to open.", signal);
}

/** Crop and filter a photo into a JPEG at 1080 px wide. */
async function bake(it: Item, aspect: Aspect): Promise<{ file: File; filterBaked: boolean }> {
  const img = new Image();
  img.src = it.url;
  await img.decode();
  const W = OUT_W, H = Math.round(OUT_W / ASPECT_RATIO[aspect]);
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const css = filterCss(it.filter);
  const filterBaked = typeof (ctx as { filter?: unknown }).filter === "string";
  if (css && filterBaked) ctx.filter = css;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  const p = placement(it, W, H);
  ctx.drawImage(img, p.left, p.top, p.dw, p.dh);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("Couldn't prepare that photo. Try again.");
  return { file: new File([blob], "photo.jpg", { type: "image/jpeg" }), filterBaked };
}

export default function NewPost({ ideas, me, enabled, skill, place = "" }: { /** Came from a skill's page to share a video of it. */ skill?: { id: string; name: string }; ideas: { id: string; title: string }[]; me: Profile; /** Tagged to this place from the start. */ place?: string; enabled: boolean }) {
  const router = useRouter();
  const [format, setFormat] = useState<PostFormat>(skill ? "reel" : "post");
  const [step, setStep] = useState<Step>("pick");
  const [items, setItems] = useState<Item[]>([]);
  const [cur, setCur] = useState(0);
  const [aspect, setAspect] = useState<Aspect>("4:5");
  const [caption, setCaption] = useState("");
  const [idea, setIdea] = useState(place);
  const [topic, setTopic] = useState("");
  const [pick, setPick] = useState<SkillPick>({ skills: skill ? [skill.id] : [], kind: "" });
  const skillData = useSkills();
  const [placeQ, setPlaceQ] = useState("");
  const [rights, setRights] = useState(false);
  const [sponsored, setSponsored] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [more, setMore] = useState<MoreDraft>(BLANK_MORE);
  const [moreOpen, setMoreOpen] = useState(false);
  const [morePhoto, setMorePhoto] = useState(false); // a product photo is still uploading
  const moreOptions = useMoreOptions();
  const [tagOpen, setTagOpen] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  const [opening, setOpening] = useState<Opening | null>(null);
  const [again, setAgain] = useState<File[]>([]);
  const [readying, setReadying] = useState(false); // sharing, but the video isn't small enough yet
  const job = useRef<AbortController>(undefined); // the opening or sharing that Cancel stops
  const preps = useRef(new Map<string, Prep>());

  useEffect(() => {
    const kept = preps.current, made = urls.current;
    return () => { job.current?.abort(); kept.forEach((p) => p.stop.abort()); made.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);

  /** Starts as soon as a video is picked, so it's usually done by the time the caption is. */
  function prepare(key: string, file: File) {
    const p: Prep = { stop: new AbortController(), pct: 0, done: Promise.resolve(file) };
    p.done = prepareVideo(file, { signal: p.stop.signal, onProgress: (n) => { p.pct = n; p.onPct?.(n); } });
    p.done.catch(() => {}); // told when they share
    preps.current.set(key, p);
    return p;
  }
  const forget = (key: string) => { preps.current.get(key)?.stop.abort(); preps.current.delete(key); };

  const it = items[cur];
  // Skills are for videos, once tagging is switched on.
  const skillsOn = !!skillData?.on && items[0]?.kind === "video";
  const tagged = skillsOn && pick.skills.length > 0;
  // It has to be about something: a place, a topic or a skill.
  const ready = rights && !morePhoto && !!(idea || topic || tagged) && (!tagged || !!pick.kind);
  const box = format === "reel" ? REEL_ASPECT : aspect;
  const patch = useCallback((p: Partial<Item>, i = cur) => setItems((xs) => xs.map((x, n) => (n === i ? { ...x, ...p } : x))), [cur]);

  async function add(list: FileList | File[] | null | undefined) {
    setErr("");
    let files = Array.from(list ?? []);
    if (input.current) input.current.value = ""; // so the same photo can be picked again
    if (!files.length) return;
    const all = [...items.map((x) => x.file), ...files];
    const videos = all.filter((f) => f.type.startsWith("video/"));
    if (files.some((f) => !IMAGE_OK.test(f.type) && !isHeic(f) && !VIDEO_OK.test(f.type))) return setErr("Pick photos (JPG, PNG, WebP) or a video (MP4, MOV, WebM).");
    if (files.some((f) => !f.type.startsWith("video/") && f.size > MAX_UPLOAD)) return setErr("Each photo can be up to 50 MB.");
    if (format === "reel" && (all.length > 1 || !videos.length)) return setErr("A reel is one video. To share photos, choose Post.");
    if (videos.length && all.length > 1) return setErr("Share one video on its own, or up to 10 photos together.");
    const { keep, note } = takePhotos(items.length, files);
    files = keep;
    setAgain([]);
    setBusy(true);
    setOpening({ video: videos.length > 0, slow: false });
    const stop = (job.current = new AbortController());
    const slow = setTimeout(() => setOpening((o) => o && { ...o, slow: true }), 6000);
    try {
      const big = files.find((f) => f.type.startsWith("video/") && f.size > MAX_UPLOAD);
      if (big && (big.size > MAX_PICK || !(await canShrink()))) return setErr("That video is too big to send from this device. Try a shorter clip, up to 50 MB.");
      const fresh: Item[] = [];
      const bad: string[] = [];
      for (const f of files) {
        const url = URL.createObjectURL(f);
        urls.current.push(url);
        // One photo that won't open doesn't lose the others.
        const info = await loadInfo(f, url, stop.signal).catch((e: Error) => { if (e instanceof Stopped) throw e; bad.push(e.message); return null; });
        if (!info) continue;
        if (f === big && info.duration > MAX_LONG_SECONDS) return setErr(`Videos this big can be up to ${MAX_LONG_SECONDS / 60} minutes long. Trim it in Photos first, then pick it again.`);
        if (f.type.startsWith("video/")) prepare(url, f);
        fresh.push({
          key: url, file: f, url, kind: f.type.startsWith("video/") ? "video" : "image", ...info,
          zoom: 1, x: 50, y: 50, filter: "none", start: 0, end: info.duration,
        });
      }
      const one = files[0]?.type.startsWith("video/") ? "That video" : "That photo";
      setErr([note, bad.length ? (files.length === 1 ? `${one} ${bad[0]}` : `${bad.length} of those photos ${bad[0]}`) : ""].filter(Boolean).join(" "));
      if (!fresh.length) return setAgain(files);
      setItems((xs) => [...xs, ...fresh]);
      if (!items.length) {
        setCur(0);
        // A single tall video in Post mode starts in portrait; a reel is always full screen.
        setStep("crop");
      } else setCur(items.length);
    } catch (e) {
      if (!(e instanceof Stopped)) setErr((e as Error).message);
    } finally {
      clearTimeout(slow);
      setOpening(null);
      setBusy(false);
    }
  }

  function remove(i: number) {
    forget(items[i].key);
    const next = items.filter((_, n) => n !== i);
    setItems(next);
    setCur((c) => Math.max(0, Math.min(c > i ? c - 1 : c, next.length - 1)));
    if (!next.length) setStep("pick");
  }

  function reset() {
    items.forEach((x) => forget(x.key));
    setItems([]);
    setCur(0);
    setStep("pick");
    setCaption("");
    setIdea(place);
    setTopic("");
    setPick({ skills: [], kind: "" });
    setRights(false);
    setSponsored(false);
    setMore(BLANK_MORE);
    setMoreOpen(false);
    setDiscard(false);
    setErr("");
  }

  async function share() {
    if (!items.length || !ready) return;
    setErr("");
    const stop = (job.current = new AbortController());
    try {
      setProgress(0);
      const slides: Record<string, unknown>[] = [];
      for (let n = 0; n < items.length; n++) {
        const x = items[n];
        const report = (pct: number) => !stop.signal.aborted && setProgress(Math.round(((n + pct / 100) / items.length) * 100));
        if (bakeable(x)) {
          const b = await bake(x, box);
          const up = await uploadFile(b.file, report, stop.signal);
          slides.push({ path: up.path, ...(b.filterBaked ? {} : { filter: x.filter }) });
        } else {
          const { path, poster } = x.kind === "video" ? await sendVideo(x, report, stop.signal) : { ...(await uploadFile(x.file, report, stop.signal)), poster: undefined };
          slides.push({
            path, poster, filter: x.filter, x: x.x, y: x.y,
            ...(x.kind === "video" ? { start: x.start, end: x.end < x.duration - 0.2 ? x.end : undefined } : {}),
          });
        }
      }
      if (stop.signal.aborted) throw new Stopped();
      setProgress(100);
      const post = await call<{ id: string }>("/api/posts", {
        path: slides[0].path, slides, format, aspect: box, caption, activityId: idea || undefined, topic: topic || undefined, rightsConfirmed: rights, sponsored, more: isBlank(more) ? undefined : inputOf(more),
      });
      if (tagged) await call(`/api/posts/${post.id}/skills`, pick).catch(() => {});
      // Tag friends after the post exists (a failed tag never loses the post).
      if (tags.length) await call(`/api/posts/${post.id}/tags`, { usernames: tags }).catch(() => {});
      router.push(`/p/${post.id}`);
      router.refresh();
    } catch (e) {
      setErr(stop.signal.aborted ? "Stopped. Nothing was posted." : (e as Error).message);
      setReadying(false);
      setProgress(null);
    }
  }

  /** Waits for the smaller copy, then sends it with a still to show before it plays. */
  async function sendVideo(x: Item, report: (pct: number) => void, signal: AbortSignal): Promise<{ path: string; poster?: string }> {
    const p = preps.current.get(x.key) ?? prepare(x.key, x.file);
    if (!p.path) {
      setReadying(true);
      report(p.pct);
      p.onPct = report;
      const file = await within(p.done, 15 * 60_000, "That video is taking too long to get ready. Try a shorter clip.", signal)
        .catch((e) => { if (!(e instanceof Stopped)) forget(x.key); throw e; }) // Share again starts it over
        .finally(() => { p.onPct = undefined; });
      setReadying(false);
      report(0);
      p.path = (await uploadFile(file, report, signal)).path;
    }
    const url = x.start > 0 ? await within(stillFromFile(x.file, x.start), 4000, "late", signal).catch(() => "") : x.thumb;
    const still = await stillFile(url);
    const poster = still ? await within(uploadFile(still, undefined, signal), 15_000, "late", signal).then((u) => u.path, () => undefined) : undefined;
    return { path: p.path, poster };
  }

  if (!enabled) {
    return (
      <div className="panel center stack">
        <h2>Posting is almost ready</h2>
        <p className="muted">Photo and video uploads switch on once the site&apos;s storage keys are added. Until then you can still browse Reels and profiles.</p>
      </div>
    );
  }

  const fileInput = (
    <input ref={input} type="file" hidden multiple={format === "post"} accept={format === "reel" ? "video/mp4,video/quicktime,video/webm" : "image/*,video/mp4,video/quicktime,video/webm"} onChange={(e) => add(e.target.files)} />
  );

  // ---------- step 1: choose Post or Reel, then pick files ----------
  if (step === "pick") {
    return (
      <div className="ce ce-pick">
        <div className="ce-head"><span /><h1>Create new {format === "reel" ? "reel" : "post"}</h1><span /></div>
        <div
          className={`ce-drop ${over ? "over" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        >
          <Icon name={format === "reel" ? "reels" : "stack"} size={64} />
          {skill && <p className="ce-label">For {skill.name}</p>}
          <p className="ce-drop-title"><span className="drag-word">{format === "reel" ? "Drag a video here" : "Drag photos and videos here"}</span><span className="tap-word">{format === "reel" ? "Pick a video to share" : "Pick up to 10 photos, or a video"}</span></p>
          <p className="muted small" style={{ margin: 0 }}>
            {format === "reel" ? "Vertical videos fill the screen in Reels. Up to 5 minutes works best." : "People swipe through your photos in one post. You can add more after you pick."}
          </p>
          {opening ? (
            <div className="ce-wait" role="status">
              <span className="ce-spin" aria-hidden />
              <p><b>Opening your {opening.video ? "video" : "photos"}...</b></p>
              {opening.slow && <p className="muted small">Still working on it. {opening.video ? "Low Power Mode, or a video that's still in iCloud, can slow this down." : "Big photos take a little longer."}</p>}
              <button className="btn" onClick={() => job.current?.abort()}>Cancel</button>
            </div>
          ) : <button className="btn primary" disabled={busy} onClick={() => input.current?.click()}>Select from your device</button>}
          {fileInput}
          {err && <p className="error">{err}</p>}
          {!busy && again.length > 0 && <button className="btn" onClick={() => add(again)}>Try again</button>}
        </div>
        <div className="ce-modes" role="tablist" aria-label="What are you making?">
          {(["post", "reel"] as PostFormat[]).map((f) => (
            <button key={f} role="tab" aria-selected={format === f} className={format === f ? "on" : ""} disabled={busy} onClick={() => { setFormat(f); setErr(""); setAgain([]); }}>
              {f === "post" ? "Post" : "Reel"}
            </button>
          ))}
          <button role="tab" aria-selected={false} onClick={() => router.push("/stories/new")}>Story</button>
        </div>
      </div>
    );
  }

  const canAdd = format === "post" && items[0]?.kind === "image" && items.length < MAX_SLIDES;
  const title = step === "crop" ? "Crop" : step === "edit" ? (it?.kind === "video" ? "Edit" : "Filters") : format === "reel" ? "New reel" : "Create new post";
  const back = () => (step === "crop" ? setDiscard(true) : setStep(step === "caption" ? "edit" : "crop"));
  const next = () => { setErr(""); setStep(step === "crop" ? "edit" : "caption"); };

  return (
    <div className={`ce ce-${step}`}>
      <div className="ce-head">
        <button className="icon-btn" aria-label="Back" onClick={back} disabled={progress !== null}><Icon name="back" size={22} /></button>
        <b>{title}</b>
        {step === "caption"
          ? <button className="ce-next" disabled={!ready || progress !== null} onClick={share}>{progress === null ? "Share" : "Sharing..."}</button>
          : <button className="ce-next" disabled={busy} onClick={next}>Next</button>}
      </div>
      <div className="ce-body">
        <div className="ce-left">
          <Stage it={it} aspect={box} editable={step === "crop"} onChange={(p) => patch(p)} />
          {items.length > 1 && (
            <>
              {cur > 0 && <button className="pm-arrow left" aria-label="Previous" onClick={() => setCur(cur - 1)}><Icon name="left" size={16} /></button>}
              {cur < items.length - 1 && <button className="pm-arrow right" aria-label="Next" onClick={() => setCur(cur + 1)}><Icon name="right" size={16} /></button>}
              <div className="pm-dots">{items.map((_, n) => <span key={n} className={n === cur ? "on" : ""} />)}</div>
            </>
          )}
          {/* On the photo itself, so it's in view on a phone without scrolling. */}
          {step === "crop" && format === "post" && items[0]?.kind === "image" && (
            <div className="ce-more">
              {canAdd && <button type="button" disabled={busy} onClick={() => input.current?.click()}><Icon name="plus" size={16} /> {busy ? "Opening..." : "Add photos"}</button>}
              <span aria-label={`${items.length} of ${MAX_SLIDES} photos`}>{items.length}/{MAX_SLIDES}</span>
            </div>
          )}
          {step === "crop" && err && <p className="ce-note" role="status">{err}</p>}
        </div>
        <div className="ce-right">
          {step === "crop" && (
            <div className="stack">
              {format === "post" ? (
                <div>
                  <p className="ce-label">Shape</p>
                  <div className="row" style={{ gap: 6 }}>
                    {POST_ASPECTS.map((a) => (
                      <button key={a} className={`chip ${aspect === a ? "on" : ""}`} onClick={() => setAspect(a)}>{ASPECT_LABEL[a]} {a}</button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="muted small" style={{ margin: 0 }}>Reels are full screen (9:16). Drag the video to choose what stays in frame.</p>
              )}
              {it && bakeable(it) && (
                <label className="ce-label">Zoom
                  <input type="range" min={1} max={3} step={0.01} value={it.zoom} onChange={(e) => patch({ zoom: Number(e.target.value) })} />
                </label>
              )}
              <p className="muted small" style={{ margin: 0 }}>Drag the {it?.kind === "video" ? "video" : "photo"} to frame it.{items.length > 1 ? " The shape applies to every photo." : ""}</p>
              <Strip items={items} cur={cur} setCur={setCur} remove={remove} canAdd={canAdd} onAdd={() => input.current?.click()} />
              {fileInput}
            </div>
          )}
          {step === "edit" && it && (
            <div className="stack">
              {it.kind === "video" && it.duration > 0 && <Trim it={it} onChange={(p) => patch(p)} />}
              <p className="ce-label">Filters{items.length > 1 ? ` (photo ${cur + 1} of ${items.length})` : ""}</p>
              <div className="ce-filters">
                {FILTERS.map((f) => (
                  <button key={f.id} className={`ce-filter ${it.filter === f.id ? "on" : ""}`} onClick={() => patch({ filter: f.id })}>
                    {it.thumb ? <img src={it.thumb} alt="" style={{ filter: f.css }} /> : <span className="ce-filter-blank" style={{ filter: f.css }} />}
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>
              {items.length > 1 && <button className="btn sm" onClick={() => setItems((xs) => xs.map((x) => ({ ...x, filter: it.filter })))}>Use this filter on every photo</button>}
            </div>
          )}
          {step === "caption" && (
            <div className="stack">
              <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                <Avatar p={me} size={28} />
                <b className="small">{me.username}</b>
              </div>
              <div className="ce-cap">
                <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={2200} placeholder="Write a caption... What is it? Where? Would you recommend it to a first-timer?" autoFocus />
                <span className="muted small">{caption.length.toLocaleString()}/2,200</span>
              </div>
              {skillsOn && (
                <div>
                  <p className="ce-label">What skill does it show?</p>
                  <SkillPicker value={pick} onChange={setPick} caption={caption} options={skillData.skills} />
                  <p className="muted small skill-note">It shows on that skill&apos;s page, so people learning it can find you. Up to 5.</p>
                </div>
              )}
              <div className="ce-row">
                <span className="ce-row-label"><Icon name="pin" size={20} /> {idea ? ideas.find((i) => i.id === idea)?.title : "Add location"}</span>
                {idea && <button className="btn sm" onClick={() => setIdea("")}>Remove</button>}
              </div>
              {!idea && (
                <div>
                  <input aria-label="Search places and ideas" placeholder="Search places and ideas, e.g. Covent Garden Market" value={placeQ} onChange={(e) => setPlaceQ(e.target.value)} />
                  {placeQ.trim().length >= 2 && (
                    <div className="ce-results">
                      {ideas.filter((i) => i.title.toLowerCase().includes(placeQ.trim().toLowerCase())).slice(0, 8).map((i) => (
                        <button key={i.id} onClick={() => { setIdea(i.id); setPlaceQ(""); }}>{i.title}</button>
                      ))}
                      {!ideas.some((i) => i.title.toLowerCase().includes(placeQ.trim().toLowerCase())) && (
                        <p className="muted small">We don&apos;t have that one. Name it in your caption, or <a href="/add?kind=place" target="_blank" rel="noreferrer">add it to Lively</a> (opens a new tab, so your post stays here).</p>
                      )}
                    </div>
                  )}
                  <p className="muted small" style={{ margin: "6px 0 0 4px" }}>Tagged posts show on that place&apos;s page, so people can see what it&apos;s really like.</p>
                </div>
              )}
              {!idea && !tagged && (
                <div>
                  <p className="ce-label" id="ce-topic">What&apos;s it about?</p>
                  <div className="row" role="group" aria-labelledby="ce-topic" style={{ gap: 6 }}>
                    {Object.entries(POST_TOPICS).map(([k, label]) => (
                      <button key={k} type="button" className={`chip ${topic === k ? "on" : ""}`} aria-pressed={topic === k} onClick={() => setTopic(topic === k ? "" : k)}>{label}</button>
                    ))}
                  </div>
                  <p className="muted small" style={{ margin: "6px 0 0 4px" }}>Lively is for things people really do. Memes, clips and reposts don&apos;t belong here. <a className="linkish" href="/guidelines" target="_blank">See the guidelines</a></p>
                </div>
              )}
              <div className="ce-row">
                <span className="ce-row-label"><Icon name="people" size={20} /> {tags.length ? `With ${tags.join(", ")}` : "Tag friends"}</span>
                <button className="btn sm" onClick={() => setTagOpen(!tagOpen)}>{tagOpen ? "Done" : tags.length ? "Edit" : "Add"}</button>
              </div>
              {tagOpen && <FriendPicker value={tags} onChange={setTags} />}
              {moreOptions?.on && (
                <>
                  <div className="ce-row">
                    <span className="ce-row-label"><Icon name="note" size={20} /> <span>See more{isBlank(more) ? "" : " added"}<span className="muted small" style={{ display: "block" }}>A recipe, notes, or where to buy things. People open it from your {format === "reel" ? "reel" : "post"}.</span></span></span>
                    <button className="btn sm" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>{moreOpen ? "Done" : isBlank(more) ? "Add" : "Edit"}</button>
                  </div>
                  {/* Kept in the page while closed, so a photo that's still uploading isn't lost. */}
                  <div hidden={!moreOpen}><MoreEditor value={more} onChange={setMore} options={moreOptions} onBusy={setMorePhoto} /></div>
                </>
              )}
              <label className="ce-row ce-switch">
                <span><b className="small">Paid partnership</b><span className="muted small" style={{ display: "block" }}>You were paid, gifted something or got a discount for this. We&apos;ll label it, as Canadian advertising rules require.</span></span>
                <input type="checkbox" role="switch" checked={sponsored} onChange={(e) => setSponsored(e.target.checked)} />
              </label>
              <label className="row" style={{ flexWrap: "nowrap", fontWeight: 400, alignItems: "flex-start" }}>
                <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} style={{ width: 20, marginTop: 2 }} />
                <span className="small">I made this or have permission to post it, including any music or audio, and anyone shown is OK with it being shared.</span>
              </label>
              {err && <p className="error">{err}</p>}
              <button className="btn primary block" disabled={!ready || progress !== null} onClick={share}>
                {progress === null ? "Share" : readying ? `Getting your video ready... ${progress}%` : progress < 100 ? `Uploading... ${progress}%` : "Posting..."}
              </button>
              {readying && <p className="muted small" style={{ margin: 0 }}>We&apos;re making it smaller so it uploads and plays faster. Keep Lively open.</p>}
              {progress !== null && (readying || progress < 100) && <button className="btn block" onClick={() => job.current?.abort()}>Cancel</button>}
              {tagged && !pick.kind ? <p className="muted small" style={{ margin: 0 }}>Say what kind of video it is to share.</p> : !(idea || topic || tagged) ? <p className="muted small" style={{ margin: 0 }}>{skillsOn ? "Tag a skill or a place, or pick what it's about, to share." : "Tag a place or pick what it's about to share."}</p> : !rights && <p className="muted small" style={{ margin: 0 }}>Tick the box above to share.</p>}
              <p className="muted small" style={{ margin: 0 }}>Posts are public to everyone signed in and appear on @{me.username}{format === "reel" ? " and in Reels" : ""}. If your account is new, a curator has a quick look before your posts reach Reels. Anyone can report a post; curators can remove it.</p>
            </div>
          )}
        </div>
      </div>
      {discard && (
        <div className="modal-back" onClick={() => setDiscard(false)}>
          <div className="modal center stack" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <h2>Discard post?</h2>
            <p className="muted" style={{ margin: 0 }}>If you leave, your edits won&apos;t be saved.</p>
            <button className="btn danger block" onClick={reset}>Discard</button>
            <button className="btn block" onClick={() => setDiscard(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The crop box: shows the photo or video framed, filtered and (for videos) trimmed. Drag to reposition. */
function Stage({ it, aspect, editable, onChange }: { it?: Item; aspect: Aspect; editable: boolean; onChange: (p: Partial<Item>) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [drag, setDrag] = useState<{ px: number; py: number; x: number; y: number } | null>(null);
  const r = ASPECT_RATIO[aspect];

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => {
      const W = el.clientWidth, H = el.clientHeight;
      const w = Math.min(W, H * r);
      setSize({ w, h: w / r });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [r]);

  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = vid.current;
    if (v && it?.kind === "video" && (v.currentTime < it.start || v.currentTime > it.end)) v.currentTime = it.start;
  }, [it?.kind, it?.start, it?.end]);

  if (!it) return <div className="ce-stage" ref={wrap} />;
  const p = placement(it, size.w, size.h);
  const look = { filter: filterCss(it.filter) };
  const mediaStyle = { position: "absolute" as const, left: p.left, top: p.top, width: p.dw, height: p.dh, maxWidth: "none", ...look };

  return (
    <div className="ce-stage" ref={wrap}>
      <div
        className={`ce-box ${editable ? "editable" : ""} ${drag ? "dragging" : ""}`}
        style={{ width: size.w, height: size.h }}
        onPointerDown={(e) => {
          if (!editable) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrag({ px: e.clientX, py: e.clientY, x: it.x, y: it.y });
        }}
        onPointerMove={(e) => {
          if (!drag) return;
          const spareX = size.w - p.dw, spareY = size.h - p.dh;
          const clamp = (v: number) => Math.max(0, Math.min(100, v));
          onChange({
            x: spareX < -0.5 ? clamp(drag.x + ((e.clientX - drag.px) / spareX) * 100) : 50,
            y: spareY < -0.5 ? clamp(drag.y + ((e.clientY - drag.py) / spareY) * 100) : 50,
          });
        }}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
      >
        {it.kind === "video"
          ? <video
              ref={vid} key={it.key} src={it.url} poster={it.thumb || undefined} style={mediaStyle} muted autoPlay loop playsInline
              onTimeUpdate={(e) => { const v = e.currentTarget; if (v.currentTime >= it.end || v.currentTime < it.start - 0.25) v.currentTime = it.start; }}
            />
          : <img key={it.key} src={it.url} alt="" draggable={false} style={mediaStyle} />}
        {editable && <div className="ce-grid" aria-hidden />}
      </div>
    </div>
  );
}

function Strip({ items, cur, setCur, remove, canAdd, onAdd }: { items: Item[]; cur: number; setCur: (n: number) => void; remove: (n: number) => void; canAdd: boolean; onAdd: () => void }) {
  return (
    <div className="ce-strip">
      {items.map((x, n) => (
        <div key={x.key} className={`ce-thumb ${n === cur ? "on" : ""}`}>
          <button className="ce-thumb-pick" onClick={() => setCur(n)} aria-label={`Photo ${n + 1}`}>
            {x.thumb ? <img src={x.thumb} alt="" /> : <span className="ce-filter-blank" />}
          </button>
          <button className="ce-thumb-x" onClick={() => remove(n)} aria-label="Remove"><Icon name="x" size={12} /></button>
        </div>
      ))}
      {canAdd && <button className="ce-thumb ce-add" onClick={onAdd} aria-label="Add photos"><Icon name="plus" size={24} /></button>}
    </div>
  );
}

function Trim({ it, onChange }: { it: Item; onChange: (p: Partial<Item>) => void }) {
  const d = it.duration;
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p className="ce-label" style={{ marginBottom: 0 }}>Trim</p>
      <div className="ce-trim">
        <div className="ce-trim-bar"><span style={{ left: `${(it.start / d) * 100}%`, right: `${100 - (it.end / d) * 100}%` }} /></div>
        <label>Start {fmt(it.start)}
          <input type="range" min={0} max={d} step={0.1} value={it.start} onChange={(e) => onChange({ start: Math.min(Number(e.target.value), it.end - 1) })} />
        </label>
        <label>End {fmt(it.end)}
          <input type="range" min={0} max={d} step={0.1} value={it.end} onChange={(e) => onChange({ end: Math.max(Number(e.target.value), it.start + 1) })} />
        </label>
      </div>
      <p className="muted small" style={{ margin: 0 }}>Plays {fmt(it.start)} to {fmt(it.end)} ({Math.round(it.end - it.start)} seconds) of {fmt(d)}.</p>
    </div>
  );
}
