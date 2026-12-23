"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { call, uploadFile } from "@/lib/client";
import { canShrink, openVideo, prepareVideo } from "@/lib/videoFile";
import { MAX_PICK, MAX_UPLOAD } from "@/lib/videoPlan";
import { FILTERS, filterCss } from "@/lib/postMedia";
import { BACKDROPS, edgeColors, fillSize, fitSize, H, paintStory, smallPhoto, W, type Art, type Filled, type Stroke, type View } from "@/lib/storyPhoto";
import { cleanLink, COLORS, FONT_LABEL, FONTS, MAX_BATCH, MAX_STICKERS, MAX_STORY_SECONDS, type Audience, type Sticker, type TextSticker } from "@/lib/storyStickers";
import { CENTRED, gridFor, inkFor, isGrid, pctText, slide, templateById, wordId, wordsFor, type Template } from "@/lib/storyTemplates";
import { apart, takenDay, type AlbumPhoto } from "@/lib/albums";
import type { StorySettings } from "@/lib/stories";
import Icon from "../Icon";
import PeoplePicker, { type Person } from "../messages/PeoplePicker";
import { place, StickerFace } from "./StickerLayer";
import TemplateArt, { TemplatePreview } from "./TemplateArt";
import { BoardPhotos, fromAlbum, TemplateSheet } from "./TemplatePicker";

// The story maker, Instagram style: pick up to 10 photos or videos (or just write), move and pinch them, add
// text, drawings, filters and stickers, then share to followers, friends or close friends. Each one becomes its own story.

interface Item {
  key: string; kind: "image" | "video" | "blank" | "art"; file?: File; url?: string; w: number; h: number;
  view: View; back: [string, string]; filter: string; strokes: Stroke[]; stickers: Sticker[];
  fit: "cover" | "contain"; duration: number; start: number; end: number; // videos
  /** A template and the photos in it. It can hold more photos than the template has room for, so switching back loses nothing. */
  art?: Art; /** Suggested words nobody has filled in. They're never shared. */ hints?: string[];
}
export interface MakerStart { url?: string; kind?: "image" | "video"; stickers?: Record<string, unknown>[]; text?: string;
  /** Your own photo, so it's shown like any other photo you pick. */ own?: boolean;
  /** Straight into a template, with these photos from your Life Board. */ template?: string; photos?: string[];
  /** Pick from this album first. */ album?: string;
  /** Why what they wanted to share can't be. */ problem?: string }
type Kind = "mention" | "place" | "link" | "poll" | "question";
type Tool = null | "draw" | "filters" | "stickers" | "trim" | "back" | "pct" | Kind;

const KIND_LABEL: Record<Kind, string> = { mention: "Mention", place: "Location", link: "Link", poll: "Poll", question: "Question" };
const KIND_ICON: Record<Kind, string> = { mention: "user", place: "pin", link: "link", poll: "trend", question: "chat" };
const VIDEO_TYPES: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" };
let made = 0;
const newId = () => `k${Date.now().toString(36).slice(-5)}${(made++).toString(36)}`;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const blank = (): Item => ({ key: newId(), kind: "blank", w: W, h: H, view: { size: 1, x: 50, y: 50, rot: 0 }, back: BACKDROPS[0], filter: "none", strokes: [], stickers: [], fit: "contain", duration: 0, start: 0, end: 0 });
const words = (text: string, more: Partial<TextSticker> = {}): TextSticker => ({ id: newId(), kind: "text", text, font: "modern", color: COLORS[0], box: false, x: 50, y: 45, scale: 1, rot: 0, ...more });
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

async function open(file: File, url: string): Promise<Item> {
  const video = file.type.startsWith("video/");
  if (video) {
    if (file.size > MAX_UPLOAD && (file.size > MAX_PICK || !(await canShrink()))) throw new Error("That video is too big to send from this device. Try a shorter clip, up to 50 MB.");
    const v = await openVideo(file, url).catch((e: Error) => { throw new Error(`That video ${e.message}`); });
    const end = Math.min(v.duration || 0, MAX_STORY_SECONDS);
    return { ...blank(), kind: "video", file, url, w: v.w || W, h: v.h || H, back: ["#000", "#000"], fit: (v.w || 1) / (v.h || 1) < 0.7 ? "cover" : "contain", duration: v.duration || 0, end };
  }
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => { throw new Error("That photo can't be opened here. Try a JPG or PNG, or a screenshot of it."); });
  const w = img.naturalWidth, h = img.naturalHeight;
  // A tall phone photo fills the screen; anything else shows whole, on its own colours.
  return { ...blank(), kind: "image", file, url, w, h, back: edgeColors(img), view: { size: w / h < 0.8 ? fillSize(w, h) : 1, x: 50, y: 50, rot: 0 } };
}

/** Fill a template: the words already written stay, and so does everything else on the story. */
function dress(x: Item, t: Template, photos: (Filled | null)[]): Item {
  const pct = x.art?.pct && t.pct !== undefined ? x.art.pct : t.pct ?? 0;
  const hinted = new Set(x.hints ?? []);
  const was = x.art ? wordsFor(x.art.t, x.back, x.art.pct).stickers : [];
  const wrote = x.stickers.filter((s): s is TextSticker => s.kind === "text" && /^w[a-z]+$/.test(s.id) && !hinted.has(s.id) && !was.some((w) => w.id === s.id && w.text === s.text));
  // Words with no place in this template wait out of sight, in case you switch back.
  const kept = [...wrote, ...(x.art?.kept ?? []).filter((k) => !wrote.some((w) => w.id === k.id))];
  const made = wordsFor(t, t.back, pct, kept);
  const other = x.stickers.filter((s) => !/^w[a-z]+$/.test(s.id));
  return inTime({ ...x, kind: "art", file: undefined, url: undefined, back: t.back, art: { t, photos, pct, kept }, hints: made.hints, stickers: [...made.stickers, ...other].slice(0, MAX_STICKERS) });
}
/** Then before now: when we know the days, put the photos in order and say how far apart they are. */
function inTime(x: Item): Item {
  const a = x.art!, n = a.t.slots.length, set = a.photos.slice(0, n);
  if (!a.t.inOrder || set.length < n || !set.every((p) => p?.day)) return x;
  const sorted = [...(set as Filled[])].sort((p, q) => p.day!.localeCompare(q.day!));
  const first = sorted[0].day!, last = sorted[n - 1].day!, sub = wordId("sub");
  const tell = a.t.id === "thennow" && first !== last && x.hints?.includes(sub);
  return { ...x, art: { ...a, photos: [...sorted, ...a.photos.slice(n)] }, ...(tell ? { hints: x.hints!.filter((h) => h !== sub), stickers: x.stickers.map((s) => (s.id === sub && s.kind === "text" ? { ...s, text: apart(first, last) } : s)) } : {}) };
}

export default function StoryMaker({ uploads, start, onClose, onDone }: { uploads: boolean; start?: MakerStart; onClose: () => void; onDone: () => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [cur, setCur] = useState(0);
  const [tool, setTool] = useState<Tool>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [writing, setWriting] = useState<TextSticker | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [overBin, setOverBin] = useState(false);
  const [pen, setPen] = useState({ color: COLORS[0] as string, width: 1.6 });
  const [who, setWho] = useState<null | "choose" | "close">(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [leaving, setLeaving] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  const it = items[cur];
  // Templates: the list of them, the photo picked inside one, and your Life Board photos.
  const [gallery, setGallery] = useState(false);
  const [merge, setMerge] = useState(true);
  const [pic, setPic] = useState<number | null>(null);
  const [swapping, setSwapping] = useState(false);
  const [album, setAlbum] = useState<AlbumPhoto[]>([]);
  const [boardFor, setBoardFor] = useState<null | "new" | "slots">(null);
  const [waiting, setWaiting] = useState<AlbumPhoto[]>([]);
  const slotInput = useRef<HTMLInputElement>(null);
  const slotAt = useRef<number | null>(null);
  const tapped = useRef<number | null>(null);

  const patch = (p: Partial<Item> | ((x: Item) => Partial<Item>)) => setItems((xs) => xs.map((x, n) => (n === cur ? { ...x, ...(typeof p === "function" ? p(x) : p) } : x)));
  const patchSticker = (id: string, p: Partial<Sticker>) => patch((x) => ({ stickers: x.stickers.map((s) => (s.id === id ? ({ ...s, ...p } as Sticker) : s)) }));
  const addSticker = (s: Sticker) => { if ((it?.stickers.length ?? 0) >= MAX_STICKERS) return setErr(`A story can hold ${MAX_STICKERS} stickers.`); patch((x) => ({ stickers: [...x.stickers, s] })); setSel(s.id); };

  useEffect(() => {
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    root.current?.focus({ preventScroll: true });
    const made = urls.current;
    return () => { document.documentElement.style.overflow = was; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);
  useEffect(() => { setPic(null); setSwapping(false); }, [cur, items.length, tool, sel]);
  // Started from a post, a story that mentions you, or an answer to your question.
  const started = useRef(false);
  useEffect(() => {
    if (!start || started.current) return;
    started.current = true;
    if (start.template || start.album !== undefined) return;
    if (start.text) return setItems([{ ...blank(), stickers: [words(start.text.slice(0, 300), { box: true })] }]);
    if (start.problem) setErr(start.problem);
    if (!start.url) return;
    setBusy(true);
    (async () => {
      try {
        const b = await (await fetch(start.url!)).blob();
        const url = URL.createObjectURL(b);
        urls.current.push(url);
        const x = await open(new File([b], "shared", { type: b.type || (start.kind === "video" ? "video/mp4" : "image/jpeg") }), url);
        const extra = (start.stickers ?? []).map((s) => ({ id: newId(), x: 50, y: 90, scale: 1, rot: 0, ...s }) as Sticker);
        setItems([start.own ? x : { ...x, view: { ...x.view, size: 0.86 }, fit: "contain", stickers: extra }]);
      } catch {
        setErr("Couldn't open that. Pick a photo instead.");
      }
      setBusy(false);
    })();
  }, [start]);

  // Your Life Board photos, offered next to your phone's. Without them the rest works as usual.
  useEffect(() => {
    if (!uploads) return;
    let live = true;
    call<{ photos: AlbumPhoto[] }>("/api/board/photos", undefined, "GET").then(({ photos }) => {
      if (!live) return;
      setAlbum(photos);
      if (start?.album !== undefined && photos.length) setBoardFor("new");
      const t = templateById(start?.template);
      if (t) setItems((xs) => (xs.length ? xs : [dress(blank(), t, (start?.photos ?? []).map((id) => photos.find((p) => p.id === id)).filter((p): p is AlbumPhoto => !!p).map(fromAlbum))]));
    }, () => {});
    return () => { live = false; };
  }, [uploads, start]);

  // ---------- templates ----------
  const holes = it?.art ? it.art.t.slots.flatMap((_, i) => (it.art!.photos[i] ? [] : [i])) : [];
  const images = items.filter((x) => x.kind === "image");
  const joining = it?.kind === "image" && images.length > 1;
  const patchArt = (f: (a: Art) => Partial<Art>) => patch((x) => (x.art ? { art: { ...x.art, ...f(x.art) } } : {}));
  async function small(f: Blob): Promise<Filled> {
    const day = takenDay(new Uint8Array(await f.slice(0, 131072).arrayBuffer()));
    const { blob, w, h } = await smallPhoto(f);
    const url = URL.createObjectURL(blob);
    urls.current.push(url);
    return { url, w, h, crop: CENTRED, day };
  }
  async function pickTemplate(t: Template) {
    setErr("");
    setGallery(false);
    setTool(null);
    setSel(null);
    if (waiting.length) { setItems((xs) => [...xs, dress(blank(), t, waiting.map(fromAlbum))]); setCur(items.length); setWaiting([]); return; }
    if (!it) { setItems([dress(blank(), t, [])]); return setCur(0); }
    if (it.kind === "video") { setItems((xs) => [...xs, dress(blank(), t, [])]); return setCur(items.length); }
    if (it.kind !== "image") return patch((x) => dress(x, t, (x.art?.photos ?? []).filter(Boolean)));
    // Separate photos become one story. Any that don't fit stay as they are.
    setBusy(true);
    try {
      const use = joining && merge ? [it, ...images.filter((x) => x !== it)].slice(0, t.slots.length).sort((a, b) => items.indexOf(a) - items.indexOf(b)) : [it];
      const photos: Filled[] = [];
      for (const x of use) photos.push(await small(x.file!));
      const made = dress(it, t, photos);
      const next = items.flatMap((x) => (x === it ? [{ ...made, stickers: [...made.stickers, ...use.filter((o) => o !== it).flatMap((o) => o.stickers)].slice(0, MAX_STICKERS) }] : use.includes(x) ? [] : [x]));
      setItems(next);
      setCur(next.findIndex((x) => x.key === it.key));
      if (joining && merge && images.length > use.length) setErr(`${t.name} holds ${t.slots.length === 1 ? "1 photo" : `${t.slots.length} photos`}. The others are still separate stories.`);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  /** Put photos in the space that was tapped, then in the empty ones. A plain collage grows to fit. */
  function fill(list: Filled[]) {
    if (!it?.art || !list.length) return;
    const from = slotAt.current;
    slotAt.current = null;
    const photos = it.art.t.slots.map((_, i) => it.art!.photos[i] ?? null);
    const spots = [...new Set([...(from !== null ? [from] : []), ...holes.filter((i) => from === null || i > from), ...holes])];
    list.slice(0, spots.length).forEach((p, i) => { photos[spots[i]] = p; });
    const extra = list.slice(spots.length);
    const key = it.key;
    const put = (f: (x: Item) => Item) => setItems((xs) => xs.map((x) => (x.key === key ? f(x) : x)));
    if (extra.length && isGrid(it.art.t)) {
      const all = [...photos.filter((p): p is Filled => !!p), ...extra];
      const t = gridFor(all.length);
      if (all.length > t.slots.length) setErr(`A collage holds ${t.slots.length} photos, so we used the first ${t.slots.length}.`);
      return put((x) => dress(x, t, all.slice(0, t.slots.length)));
    }
    if (extra.length) setErr(`This template holds ${photos.length === 1 ? "1 photo" : `${photos.length} photos`}, so we left the rest out.`);
    put((x) => { const next = { ...x, art: { ...x.art!, photos } }; return list.length > 1 || !holes.length || photos.every(Boolean) ? inTime(next) : next; });
  }
  async function addToSlots(list: FileList | null) {
    setErr("");
    const all = Array.from(list ?? []), files = all.filter((f) => !f.type.startsWith("video/"));
    if (files.length < all.length) setErr("Templates take photos only. A video can be its own story.");
    setBusy(true);
    const got: Filled[] = [];
    for (const f of files.slice(0, 9)) { try { got.push(await small(f)); } catch (e) { setErr((e as Error).message); } }
    setBusy(false);
    fill(got);
  }
  const openSlots = (i: number | null) => { slotAt.current = i; slotInput.current?.click(); };
  function tapSlot(i: number) {
    if (!it?.art || busy) return;
    if (swapping && pic !== null) { const from = pic; patchArt((a) => { const photos = a.t.slots.map((_, n) => a.photos[n] ?? null); [photos[from], photos[i]] = [photos[i], photos[from]]; return { photos }; }); setSwapping(false); return setPic(null); }
    if (!it.art.photos[i]) return openSlots(i);
    setPic(pic === i ? null : i);
  }
  const zoom = (i: number, k: number) => patchArt((a) => ({ photos: a.photos.map((p, n) => (n === i && p ? { ...p, crop: { ...p.crop, zoom: clamp(p.crop.zoom * k, 1, 5) } } : p)) }));
  async function boardPicked(list: AlbumPhoto[]) {
    const to = boardFor;
    setErr("");
    setBoardFor(null);
    if (to === "slots") return fill(list.map(fromAlbum));
    setWaiting(list);
    setGallery(true);
  }
  /** Life Board photos with no template: each is its own story. */
  async function apartStories() {
    const list = waiting;
    setGallery(false);
    setWaiting([]);
    setBusy(true);
    const files: File[] = [];
    for (const p of list) { const b = await fetch(fromAlbum(p).url).then((r) => (r.ok ? r.blob() : null)).catch(() => null); if (b) files.push(new File([b], `${p.id}.jpg`, { type: "image/jpeg" })); }
    if (files.length < list.length) setErr("Some photos couldn't be opened.");
    await add(files);
    setBusy(false);
  }
  /** Words in a template follow the background, so they can always be read. */
  const paintBack = (b: [string, string]) => patch((x) => ({ back: b, ...(x.art ? { stickers: x.stickers.map((s) => (s.kind === "text" && !s.box && x.art!.t.words.some((w) => wordId(w.role) === s.id) && (s.color === "#ffffff" || s.color === "#164A3A") ? { ...s, color: inkFor(b) } : s)) } : {}) }));
  const setPct = (pct: number) => patch((x) => ({ art: { ...x.art!, pct }, stickers: x.stickers.map((s) => (s.id === wordId("pct") && s.kind === "text" && /^(\d+% there|Done!)$/.test(s.text) ? { ...s, text: pctText(pct) } : s)) }));
  const write = (s: TextSticker) => setWriting(it?.hints?.includes(s.id) ? { ...s, text: "" } : s);

  async function add(list: FileList | File[] | null) {
    setErr("");
    const files = Array.from(list ?? []).map((f) => {
      const type = f.type || VIDEO_TYPES[f.name.split(".").pop()?.toLowerCase() ?? ""] || "image/jpeg";
      return f.type ? f : new File([f], f.name, { type });
    });
    if (!files.length) return;
    const room = MAX_BATCH - items.length;
    if (files.length > room) setErr(`You can add ${MAX_BATCH} at a time, so we took the first ${room}.`);
    setBusy(true);
    const fresh: Item[] = [];
    for (const f of files.slice(0, room)) {
      const url = URL.createObjectURL(f);
      urls.current.push(url);
      try {
        fresh.push(await open(f, url));
      } catch (e) {
        setErr((e as Error).message);
      }
    }
    if (fresh.length) { setItems((xs) => [...xs, ...fresh]); setCur(items.length); setSel(null); setTool(null); }
    setBusy(false);
  }
  function drop(n: number) {
    setItems((xs) => xs.filter((_, i) => i !== n));
    setCur((c) => Math.max(0, c >= n ? c - 1 : c));
    setSel(null);
  }

  // ---------- fingers ----------
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const hold = useRef<{ id: string | null; slot: number | null; moved: number; t: number; wasSel: boolean } | null>(null);
  const at = (e: React.PointerEvent) => { const b = stage.current!.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * 100, y: ((e.clientY - b.top) / b.height) * 100 }; };
  function down(e: React.PointerEvent) {
    if (!it || writing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = at(e);
    if (tool === "draw") { if (fingers.current.size) return; fingers.current.set(e.pointerId, p); patch((x) => ({ strokes: [...x.strokes, { ...pen, points: [[p.x, p.y]] }] })); return; }
    fingers.current.set(e.pointerId, p);
    if (fingers.current.size > 1) return;
    const id = (e.target as Element).closest<HTMLElement>("[data-s]")?.dataset.s ?? null;
    const spot = (e.target as Element).closest<HTMLElement>("[data-slot]")?.dataset.slot;
    hold.current = { id, slot: spot !== undefined && !id ? Number(spot) : null, moved: 0, t: performance.now(), wasSel: !!id && sel === id };
    if (id) setSel(id);
  }
  function move(e: React.PointerEvent) {
    const was = fingers.current.get(e.pointerId);
    if (!was || !it) return;
    const p = at(e);
    if (tool === "draw") {
      if (Math.hypot(p.x - was.x, p.y - was.y) < 0.3) return;
      fingers.current.set(e.pointerId, p);
      return patch((x) => ({ strokes: x.strokes.map((s, i) => (i === x.strokes.length - 1 ? { ...s, points: [...s.points, [p.x, p.y]] } : s)) }));
    }
    const h = hold.current;
    if (!h) return;
    h.moved += Math.hypot(p.x - was.x, p.y - was.y);
    const other = [...fingers.current].find(([k]) => k !== e.pointerId)?.[1];
    let grow = 1, turn = 0, dx = p.x - was.x, dy = p.y - was.y;
    if (other) {
      const k = H / W; // percent of height is a bigger step than percent of width
      const a = [was.x - other.x, (was.y - other.y) * k], b = [p.x - other.x, (p.y - other.y) * k];
      const la = Math.hypot(a[0], a[1]);
      if (la > 0) grow = Math.hypot(b[0], b[1]) / la;
      turn = ((Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0])) * 180) / Math.PI;
      if (turn > 180) turn -= 360; else if (turn < -180) turn += 360;
      dx /= 2; dy /= 2;
    }
    fingers.current.set(e.pointerId, p);
    if (h.id) {
      if (h.moved > 1.5) setDragging(h.id);
      patch((x) => ({ stickers: x.stickers.map((s) => (s.id === h.id ? { ...s, x: clamp(s.x + dx, 0, 100), y: clamp(s.y + dy, 0, 100), scale: clamp(s.scale * grow, 0.3, 5), rot: (s.rot + turn) % 360 } : s)) }));
      setOverBin(!other && p.y > 88 && Math.abs(p.x - 50) < 16);
    } else if (h.slot !== null) {
      const n = h.slot;
      patchArt((a) => ({ photos: a.photos.map((p, i) => (i === n && p ? { ...p, crop: slide(a.t.slots[n], p.w, p.h, { ...p.crop, zoom: clamp(p.crop.zoom * grow, 1, 5) }, dx * (W / 100), dy * (H / 100)) } : p)) }));
    } else if (it.kind === "image") patch((x) => ({ view: { size: clamp(x.view.size * grow, 0.2, 6), x: clamp(x.view.x + dx, -50, 150), y: clamp(x.view.y + dy, -50, 150), rot: (x.view.rot + turn) % 360 } }));
  }
  function up(e: React.PointerEvent) {
    fingers.current.delete(e.pointerId);
    if (tool === "draw" || fingers.current.size) return;
    const h = hold.current;
    hold.current = null;
    setDragging(null);
    if (h?.id && overBin) { patch((x) => ({ stickers: x.stickers.filter((s) => s.id !== h.id) })); setSel(null); }
    else if (h && h.moved < 1.5 && performance.now() - h.t < 400) {
      const s = it?.stickers.find((x) => x.id === h.id);
      if (s?.kind === "text" && (h.wasSel || it?.hints?.includes(s.id))) write(s);
      else if (h.slot !== null) { if (sel || tool) { setSel(null); setTool(null); } else tapped.current = h.slot; }
      else if (!h.id) { if (sel || tool || pic !== null) { setSel(null); setTool(null); setPic(null); setSwapping(false); } else setWriting(words("")); }
    }
    setOverBin(false);
  }

  function finishText() {
    if (!writing) return;
    const t = writing.text.trim();
    const old = it?.stickers.some((s) => s.id === writing.id), hint = it?.hints?.includes(writing.id);
    if (hint && t) patch((x) => ({ hints: x.hints!.filter((h) => h !== writing.id) }));
    if (!t && hint) { /* still just a suggestion */ }
    else if (!t) patch((x) => ({ stickers: x.stickers.filter((s) => s.id !== writing.id) }));
    else if (old) patchSticker(writing.id, { ...writing, text: t });
    else addSticker({ ...writing, text: t });
    setWriting(null);
  }

  async function share(audience: Audience) {
    setWho(null);
    setErr("");
    const gap = items.findIndex((x) => x.art && x.art.t.slots.some((_, i) => !x.art!.photos[i]));
    if (gap >= 0) { setCur(gap); return setErr("Some spaces still need a photo. Fill them, or pick a template with fewer."); }
    let left = items;
    const total = items.length;
    try {
      while (left.length) {
        const x = left[0];
        const n = total - left.length + 1;
        const say = (pct: number) => setProgress(total > 1 ? `Sharing ${n} of ${total}... ${pct}%` : `Sharing... ${pct}%`);
        say(0);
        const file = x.kind === "video" ? await prepareVideo(x.file!, { end: x.end, onProgress: (pct) => setProgress(`Getting your video ready... ${pct}%`) }) : await paintStory({ url: x.url, w: x.w, h: x.h, view: x.view, filter: x.filter, back: x.back, strokes: x.strokes, art: x.art });
        const up = await uploadFile(file, say);
        await call("/api/stories", {
          path: up.path, audience, stickers: x.stickers.filter((s) => !x.hints?.includes(s.id)),
          look: x.kind === "video" ? { fit: x.fit, filter: x.filter, start: x.start, end: x.end < x.duration - 0.2 ? x.end : undefined } : undefined,
        });
        // What's already up leaves the list, so trying again never shares it twice.
        left = left.slice(1);
        setItems(left);
        setCur(0);
      }
      onDone();
    } catch (e) {
      setErr(`${total - left.length ? `${total - left.length} shared. ` : ""}${(e as Error).message}`);
      setProgress(null);
    }
  }
  async function shareClose() {
    setBusy(true);
    const s = await call<StorySettings>("/api/stories/settings", undefined, "GET").catch(() => null);
    setBusy(false);
    if (s && !s.close.length) setWho("close"); else share("close");
  }

  const close = () => (items.length && (items.length > 1 || it.stickers.length || it.strokes.length || it.file || it.art) ? setLeaving(true) : onClose());
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || root.current?.querySelector(".modal-back")) return;
      if (boardFor) setBoardFor(null); else if (gallery) { setGallery(false); setWaiting([]); } else if (writing) finishText(); else if (pic !== null) { setPic(null); setSwapping(false); } else if (tool) setTool(null); else if (who) setWho(null); else if (progress === null) close();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });

  const inputs = (
    <>
      <input ref={library} type="file" accept="image/*,video/*" multiple hidden aria-label="Photos and videos" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      <input ref={slotInput} type="file" accept="image/*" multiple hidden aria-label="Photos for this template" onChange={(e) => { void addToSlots(e.target.files); e.target.value = ""; }} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Camera" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
    </>
  );
  const picked = it?.stickers.find((s) => s.id === sel);
  const fit = it ? fitSize(it.w, it.h) : { w: 0, h: 0 };
  const shut = () => setTool(null);

  return createPortal(
    <div className="st-root st-maker" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Add to your story">
      {inputs}
      {!it ? (
        <div className="st-start">
          <button className="st-x" onClick={onClose} aria-label="Close"><Icon name="x" size={26} /></button>
          <h2>Add to your story</h2>
          {!uploads ? <p>Photo and video uploads switch on once the site&apos;s storage keys are added.</p> : (
            <>
              <p>It disappears for everyone else after 24 hours.</p>
              <button className="st-big" disabled={busy} onClick={() => library.current?.click()}><Icon name="image" size={28} /><span><b>{busy ? "Opening..." : "Photos and videos"}</b><small>Up to {MAX_BATCH} at once</small></span></button>
              <button className="st-big phone-only" disabled={busy} onClick={() => camera.current?.click()}><Icon name="camera" size={28} /><span><b>Take a photo</b><small>Opens your camera</small></span></button>
              <button className="st-big" disabled={busy} onClick={() => setGallery(true)}><Icon name="grid" size={28} /><span><b>Use a template</b><small>Collage, progress, birthday, trip</small></span></button>
              {album.length > 0 && <button className="st-big" disabled={busy} onClick={() => setBoardFor("new")}><Icon name="board" size={28} /><span><b>From your Life Board</b><small>Photos in your albums</small></span></button>}
              <button className="st-big" disabled={busy} onClick={() => { const b = blank(); setItems([b]); setCur(0); setWriting(words("")); }}><Icon name="note" size={28} /><span><b>Just write something</b><small>Words on a colour</small></span></button>
              <p className="st-fine">Only share what you made or have permission to share. Lively never adds your location.</p>
            </>
          )}
          {err && <p className="st-err" role="alert">{err}</p>}
        </div>
      ) : (
        <div className="st-col">
          <div ref={stage} className={`st-stage making ${tool === "draw" ? "drawing" : ""}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            onClick={() => { const i = tapped.current; tapped.current = null; if (i !== null) tapSlot(i); }}
            onWheel={(e) => { const k = e.deltaY < 0 ? 1.05 : 0.95; if (picked) patchSticker(picked.id, { scale: clamp(picked.scale * k, 0.3, 5) }); else if (pic !== null) zoom(pic, k); else if (it.kind === "image") patch((x) => ({ view: { ...x.view, size: clamp(x.view.size * k, 0.2, 6) } })); }}
            style={{ background: `linear-gradient(${it.back[0]}, ${it.back[1]})` }}>
            {it.kind === "image" && <img key={it.key} src={it.url} alt="" draggable={false} className="st-photo" style={{ width: `${(fit.w / W) * 100}%`, height: `${(fit.h / H) * 100}%`, left: `${it.view.x}%`, top: `${it.view.y}%`, transform: `translate(-50%, -50%) rotate(${it.view.rot}deg) scale(${it.view.size})`, filter: filterCss(it.filter) }} />}
            {it.art && <TemplateArt t={it.art.t} back={it.back} pct={it.art.pct} photos={it.art.photos} filter={it.filter} picked={pic} swapping={swapping} onKey={tapSlot} />}
            {it.kind === "video" && <video key={it.key} src={it.url} muted loop autoPlay playsInline className={`st-media ${it.fit === "cover" ? "cover" : ""}`} style={{ filter: filterCss(it.filter) }}
              onTimeUpdate={(e) => { const v = e.currentTarget; if (v.currentTime > it.end || v.currentTime < it.start - 0.3) v.currentTime = it.start; }} />}
            {it.strokes.length > 0 && (
              <svg className="st-ink" viewBox="0 0 1080 1920" aria-hidden>
                {it.strokes.map((s, i) => <polyline key={i} points={(s.points.length > 1 ? s.points : [s.points[0], [s.points[0][0] + 0.01, s.points[0][1]]]).map(([x, y]) => `${x * 10.8},${y * 19.2}`).join(" ")} fill="none" stroke={s.color} strokeWidth={s.width * 10.8} strokeLinecap="round" strokeLinejoin="round" />)}
              </svg>
            )}
            <div className="st-layer">
              {it.stickers.filter((s) => s.id !== writing?.id).map((s) => (
                <div key={s.id} data-s={s.id} className={`st-item ${sel === s.id ? "sel" : ""} ${it.hints?.includes(s.id) ? "hint" : ""}`} style={place(s)} tabIndex={0} role="group" aria-label={`${s.kind} sticker`} onFocus={() => setSel(s.id)}
                  onKeyDown={(e) => {
                    const step = ({ ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] } as Record<string, number[]>)[e.key];
                    if (step) { e.preventDefault(); patchSticker(s.id, { x: clamp(s.x + step[0], 0, 100), y: clamp(s.y + step[1], 0, 100) }); }
                    else if (e.key === "Delete" || e.key === "Backspace") { patch((x) => ({ stickers: x.stickers.filter((k) => k.id !== s.id) })); setSel(null); }
                    else if (e.key === "Enter" && s.kind === "text") { e.preventDefault(); write(s); }
                  }}><StickerFace s={s} /></div>
              ))}
            </div>
            {dragging ? <div className={`st-bin ${overBin ? "on" : ""}`}><Icon name="x" size={22} /></div> : !writing && (
              <div className="st-tools" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
                {tool === "draw" ? (
                  <><button onClick={() => patch((x) => ({ strokes: x.strokes.slice(0, -1) }))} disabled={!it.strokes.length}>Undo</button><span className="grow" /><button onClick={shut}><b>Done</b></button></>
                ) : (
                  <>
                    <button onClick={close} aria-label="Close"><Icon name="x" size={26} /></button><span className="grow" />
                    <button onClick={() => { shut(); setWriting(words("")); }} aria-label="Text"><span className="st-aa">Aa</span></button>
                    <button onClick={() => { setSel(null); setTool("stickers"); }} aria-label="Stickers"><Icon name="note" size={24} /></button>
                    {it.kind !== "video" && <button onClick={() => { setSel(null); setTool("draw"); }} aria-label="Draw"><Icon name="brush" size={24} /></button>}
                    {it.kind !== "blank" && <button onClick={() => setTool(tool === "filters" ? null : "filters")} aria-label="Filters"><Icon name="spark" size={24} /></button>}
                    {it.art?.t.pct !== undefined && <button onClick={() => setTool(tool === "pct" ? null : "pct")} aria-label="How far along"><Icon name="trend" size={24} /></button>}
                    {it.kind === "video"
                      ? <><button onClick={() => patch({ fit: it.fit === "cover" ? "contain" : "cover" })} aria-label={it.fit === "cover" ? "Show the whole video" : "Fill the screen"}><Icon name="crop" size={24} /></button><button onClick={() => setTool(tool === "trim" ? null : "trim")} aria-label="Trim"><Icon name="reels" size={24} /></button></>
                      : it.kind === "image" && <button onClick={() => patch({ view: { size: it.view.size === 1 && !it.view.rot ? fillSize(it.w, it.h) : 1, x: 50, y: 50, rot: 0 } })} aria-label={it.view.size === 1 && !it.view.rot ? "Fill the screen" : "Show the whole photo"}><Icon name="crop" size={24} /></button>}
                    {it.kind !== "video" && <button onClick={() => setTool(tool === "back" ? null : "back")} aria-label="Background colour"><span className="st-swatch" style={{ background: `linear-gradient(${it.back[0]}, ${it.back[1]})` }} /></button>}
                  </>
                )}
              </div>
            )}
            {picked && !dragging && !writing && !tool && (
              <div className="st-adjust" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
                <button onClick={() => patchSticker(picked.id, { scale: clamp(picked.scale / 1.15, 0.3, 5) })} aria-label="Smaller">Smaller</button>
                <button onClick={() => patchSticker(picked.id, { scale: clamp(picked.scale * 1.15, 0.3, 5) })} aria-label="Bigger">Bigger</button>
                <button onClick={() => patchSticker(picked.id, { rot: (picked.rot + 10) % 360 })}>Turn</button>
                {picked.kind === "text" && <button onClick={() => write(picked)}>Edit</button>}
                <button onClick={() => { patch((x) => ({ stickers: x.stickers.filter((s) => s.id !== picked.id) })); setSel(null); }}>Remove</button>
              </div>
            )}
            {pic !== null && it.art?.photos[pic] && !dragging && !writing && !tool && (
              <div className="st-adjust" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
                {swapping ? <><span>Tap the space to swap with</span><button onClick={() => setSwapping(false)}>Cancel</button></> : (
                  <>
                    <button onClick={() => zoom(pic, 1 / 1.15)} aria-label="Smaller"><Icon name="minus" size={18} /></button>
                    <button onClick={() => zoom(pic, 1.15)} aria-label="Bigger"><Icon name="plus" size={18} /></button>
                    <button onClick={() => openSlots(pic)}>Change</button>
                    {it.art.t.slots.length > 1 && <button onClick={() => setSwapping(true)}>Swap</button>}
                    <button onClick={() => { const n = pic; patchArt((a) => ({ photos: a.photos.map((p, i) => (i === n ? null : p)) })); setPic(null); }}>Remove</button>
                  </>
                )}
              </div>
            )}
            {it.art && holes.length > 0 && pic === null && !sel && !tool && !writing && !dragging && (
              <div className="st-adjust fillup" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
                <button disabled={busy} onClick={() => openSlots(null)}>{busy ? "Opening..." : holes.length > 1 ? "Add photos" : "Add a photo"}</button>
                {album.length > 0 && <button disabled={busy} onClick={() => { slotAt.current = null; setBoardFor("slots"); }}>Life Board</button>}
              </div>
            )}
            {(tool === "pct" || tool === "draw" || tool === "filters" || tool === "back" || tool === "trim") && (
              <div className="st-strip" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
                {tool === "draw" && <><Colors value={pen.color} onPick={(color) => setPen({ ...pen, color })} /><label className="st-range">Brush<input type="range" min={0.5} max={6} step={0.1} value={pen.width} onChange={(e) => setPen({ ...pen, width: Number(e.target.value) })} /></label></>}
                {tool === "filters" && <div className="st-filters">{FILTERS.map((f) => <button key={f.id} className={it.filter === f.id ? "on" : ""} aria-pressed={it.filter === f.id} onClick={() => patch({ filter: f.id })}>{it.kind === "image" || it.art?.photos[0] ? <img src={it.url ?? it.art!.photos[0]!.url} alt="" style={{ filter: filterCss(f.id) }} /> : <i style={{ filter: filterCss(f.id) }} />}{f.label}</button>)}</div>}
                {tool === "pct" && it.art && <label className="st-range">{pctText(it.art.pct)}<input type="range" min={0} max={100} step={5} value={it.art.pct} aria-label="How far along" onChange={(e) => setPct(Number(e.target.value))} /></label>}
                {tool === "back" && <div className="st-colors">{BACKDROPS.map((b) => <button key={b[0]} aria-label="Background" className={it.back[0] === b[0] ? "on" : ""} style={{ background: `linear-gradient(${b[0]}, ${b[1]})` }} onClick={() => paintBack(b)} />)}</div>}
                {tool === "trim" && (
                  <>
                    <label className="st-range">Start {mmss(it.start)}<input type="range" min={0} max={it.duration} step={0.1} value={it.start} onChange={(e) => { const s = Math.min(Number(e.target.value), it.duration - 1); patch({ start: Math.max(0, s), end: clamp(it.end, s + 1, Math.min(it.duration, s + MAX_STORY_SECONDS)) }); }} /></label>
                    <label className="st-range">End {mmss(it.end)}<input type="range" min={0} max={it.duration} step={0.1} value={it.end} onChange={(e) => { const n = Math.max(Number(e.target.value), 1); patch({ end: n, start: clamp(it.start, Math.max(0, n - MAX_STORY_SECONDS), Math.max(0, n - 1)) }); }} /></label>
                    <small>Stories play up to {MAX_STORY_SECONDS} seconds.</small>
                  </>
                )}
              </div>
            )}
            {writing && <Writer s={writing} hint={it.hints?.includes(writing.id) ? it.art?.t.words.find((w) => wordId(w.role) === writing.id)?.text : undefined} onChange={setWriting} onDone={finishText} />}
            {err && !writing && <p className="st-err" role="alert">{err}</p>}
            {progress !== null && <div className="st-busy" role="status"><span className="st-wait" />{progress}</div>}
          </div>
          <div className="st-footer">
            <div className="st-thumbs">
                {items.map((x, n) => (
                  <span key={x.key} className={n === cur ? "on" : ""}>
                    <button onClick={() => { setCur(n); setSel(null); setTool(null); }} aria-label={`Story ${n + 1}`} aria-pressed={n === cur} style={{ background: `linear-gradient(${x.back[0]}, ${x.back[1]})` }}>{x.kind === "image" ? <img src={x.url} alt="" /> : x.kind === "video" ? <video src={`${x.url}#t=0.1`} muted playsInline preload="metadata" /> : x.art ? <TemplatePreview t={x.art.t} photos={x.art.photos} bare /> : null}</button>
                    {n === cur && items.length > 1 && <button className="x" aria-label="Remove this one" onClick={() => drop(n)}><Icon name="x" size={11} /></button>}
                  </span>
                ))}
                {items.length < MAX_BATCH && <button className="add" onClick={() => library.current?.click()} disabled={busy} aria-label="Add more photos"><Icon name="plus" size={20} /></button>}
                <button className="tpl" disabled={busy} onClick={() => { setMerge(true); setGallery(true); }}><Icon name="grid" size={18} />{it.art ? "Change template" : joining ? "Make a collage" : "Templates"}</button>
            </div>
            <div className="st-share">
              <button className="main" disabled={busy || progress !== null} onClick={() => share("followers")}><Icon name="user" size={16} />Your story</button>
              <button className="close" disabled={busy || progress !== null} onClick={shareClose}><Icon name="star" size={16} />Close friends</button>
              <button className="more" disabled={busy || progress !== null} onClick={() => setWho("choose")} aria-label="More ways to share"><Icon name="right" size={20} /></button>
            </div>
          </div>
          {(tool === "stickers" || (tool && tool in KIND_LABEL)) && <button className="st-dim" aria-label="Close" onClick={shut} />}
          {tool === "stickers" && (
            <div className="st-sheet stack">
              <b>Stickers</b>
              <div className="st-kinds">{(Object.keys(KIND_LABEL) as Kind[]).map((k) => <button key={k} onClick={() => setTool(k)}><Icon name={KIND_ICON[k]} size={22} />{KIND_LABEL[k]}</button>)}</div>
            </div>
          )}
          {tool && tool in KIND_LABEL && <StickerForm kind={tool as Kind} onAdd={(s) => { addSticker({ id: newId(), x: 50, y: 35 + (it.stickers.length % 5) * 12, scale: 1, rot: 0, ...s } as Sticker); setTool(null); }} onClose={shut} />}
          {who && <button className="st-dim" aria-label="Close" onClick={() => setWho(null)} />}
          {who === "choose" && (
            <div className="st-sheet stack">
              <b>Who can see it?</b>
              <button className="st-choice" onClick={() => share("followers")}><b>Followers</b><small>Everyone who follows you</small></button>
              <button className="st-choice" onClick={() => share("friends")}><b>Friends</b><small>People you follow who follow you back</small></button>
              <button className="st-choice" onClick={shareClose}><b>Close friends</b><small>Only the people on your list</small></button>
              <button className="linkish" onClick={() => setWho("close")}>Edit your close friends list</button>
            </div>
          )}
          {who === "close" && <CloseFriends onCancel={() => setWho(null)} onShare={() => share("close")} />}
          {leaving && (
            <><button className="st-dim" aria-label="Keep editing" onClick={() => setLeaving(false)} />
              <div className="st-sheet sheet-list"><p className="center"><b>Discard this story?</b></p><button className="bad" onClick={onClose}>Discard</button><button onClick={() => setLeaving(false)}>Keep editing</button></div></>
          )}
        </div>
      )}
      {gallery && <TemplateSheet photos={waiting.length ? waiting.map(fromAlbum) : it?.art ? it.art.photos.filter((p): p is Filled => !!p) : (joining && merge ? images : it?.kind === "image" ? [it] : []).map((x) => ({ url: x.url!, w: x.w, h: x.h, crop: CENTRED }))}
        now={waiting.length ? undefined : it?.art?.t.id} merge={joining && !waiting.length ? { count: images.length, on: merge } : undefined} onMerge={setMerge}
        onApart={waiting.length ? apartStories : undefined} onPick={pickTemplate} onClose={() => { setGallery(false); setWaiting([]); }} />}
      {boardFor && <BoardPhotos photos={album} start={start?.album} most={boardFor === "slots" ? (it?.art && isGrid(it.art.t) ? 9 : Math.max(1, holes.length)) : 9} onPick={boardPicked} onClose={() => setBoardFor(null)} />}
    </div>,
    document.body,
  );
}

function Colors({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return <div className="st-colors">{COLORS.map((c) => <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={value === c} className={value === c ? "on" : ""} style={{ background: c }} onClick={() => onPick(c)} />)}</div>;
}

function Writer({ s, hint, onChange, onDone }: { s: TextSticker; hint?: string; onChange: (s: TextSticker) => void; onDone: () => void }) {
  return (
    <div className="st-writer" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="st-tools"><button aria-pressed={s.box} onClick={() => onChange({ ...s, box: !s.box })}>{s.box ? "Plain" : "Box"}</button><span className="grow" /><button onClick={onDone}><b>Done</b></button></div>
      <div className="st-fonts">{FONTS.map((f) => <button key={f} className={`st-f-${f} ${s.font === f ? "on" : ""}`} aria-pressed={s.font === f} onClick={() => onChange({ ...s, font: f })}>{FONT_LABEL[f]}</button>)}</div>
      <Colors value={s.color} onPick={(color) => onChange({ ...s, color })} />
      <textarea autoFocus value={s.text} maxLength={300} rows={4} onChange={(e) => onChange({ ...s, text: e.target.value })} className={`st-f-${s.font}`} style={{ color: s.box ? "#fff" : s.color }} placeholder={hint ?? "Type something"} aria-label="Text on your story" />
    </div>
  );
}

function StickerForm({ kind, onAdd, onClose }: { kind: Kind; onAdd: (s: Record<string, unknown>) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ id: string; label: string; sub: string; image?: string }[] | null>(null);
  const [label, setLabel] = useState("");
  const [options, setOptions] = useState(["Yes", "No"]);
  const [err, setErr] = useState("");
  const search = kind === "mention" || kind === "place";
  useEffect(() => {
    if (!search) return;
    let live = true;
    const t = setTimeout(() => call(`/api/stories/search?kind=${kind === "place" ? "places" : "people"}&q=${encodeURIComponent(q)}`, undefined, "GET").then((r) => live && setFound(r), (e) => live && setErr(e.message)), q ? 220 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [q, kind, search]);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (search) return;
    if (kind === "link") { const url = cleanLink(q); return url ? onAdd({ kind, url, label: label.trim() || new URL(url).hostname.replace(/^www\./, "") }) : setErr("That doesn't look like a web address."); }
    if (kind === "poll") { const o = options.map((x) => x.trim()).filter(Boolean); return o.length >= 2 ? onAdd({ kind, question: q.trim(), options: o }) : setErr("Give people at least two answers."); }
    onAdd({ kind, prompt: q.trim() || "Ask me anything" });
  }
  return (
    <form className="st-sheet stack" onSubmit={submit}>
      <div className="row between"><b>{KIND_LABEL[kind]}</b><button type="button" className="linkish" onClick={onClose}>Cancel</button></div>
      <input autoFocus value={q} maxLength={kind === "link" ? 500 : 80} onChange={(e) => { setQ(e.target.value); setErr(""); }} inputMode={kind === "link" ? "url" : undefined} autoCapitalize={kind === "link" ? "none" : undefined}
        placeholder={{ mention: "Search people", place: "Search places and ideas", link: "Paste a link", poll: "Ask a question", question: "Ask me anything" }[kind]} aria-label={KIND_LABEL[kind]} />
      {kind === "link" && <input value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} placeholder="Name it (optional)" aria-label="Name for the link" />}
      {kind === "poll" && options.map((o, i) => <input key={i} value={o} maxLength={30} onChange={(e) => setOptions(options.map((x, n) => (n === i ? e.target.value : x)))} placeholder={`Answer ${i + 1}`} aria-label={`Answer ${i + 1}`} />)}
      {kind === "poll" && options.length < 4 && <button type="button" className="linkish" onClick={() => setOptions([...options, ""])}>Add an answer</button>}
      {search && (
        <div className="st-found">
          {found?.map((f) => <button type="button" key={f.id} onClick={() => onAdd(kind === "place" ? { kind, activityId: f.id, title: f.label } : { kind, username: f.id })}>{f.image && <img src={f.image} alt="" />}<span><b>{f.label}</b><small className="muted">{f.sub}</small></span></button>)}
          {found?.length === 0 && <p className="muted small">{q.length > 1 ? "Nothing found." : kind === "place" ? "Type a place, like Covent Garden Market." : "You can mention friends (people you follow who follow you back), creators and businesses."}</p>}
        </div>
      )}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
      {!search && <button className="btn primary block">Add</button>}
    </form>
  );
}

function CloseFriends({ onCancel, onShare }: { onCancel: () => void; onShare: () => void }) {
  const [was, setWas] = useState<Person[] | null>(null);
  const [now, setNow] = useState<Person[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { call<StorySettings>("/api/stories/settings", undefined, "GET").then((s) => { setWas(s.close); setNow(s.close); }, (e) => { setWas([]); setErr(e.message); }); }, []);
  async function save(share: boolean) {
    setBusy(true);
    try {
      await saveList("close", was ?? [], now);
      if (share) onShare(); else onCancel();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <div className="st-sheet stack">
      <div className="row between"><b>Close friends</b><button className="linkish" onClick={onCancel}>Cancel</button></div>
      <p className="muted small" style={{ margin: 0 }}>Pick who sees these stories. Nobody is told when you add or remove them.</p>
      {was && <PeoplePicker multi picked={now} onPick={setNow} />}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
      <div className="row"><button className="btn primary" disabled={busy || !now.length} onClick={() => save(true)}>Share to close friends</button><button className="btn" disabled={busy} onClick={() => save(false)}>Save list</button></div>
    </div>
  );
}

/** Save the difference between two versions of a private list. */
export async function saveList(list: "close" | "hidden" | "muted", was: { username: string }[], now: { username: string }[]) {
  const has = (xs: { username: string }[], u: string) => xs.some((x) => x.username === u);
  for (const p of now) if (!has(was, p.username)) await call("/api/stories/settings", { username: p.username, list, on: true });
  for (const p of was) if (!has(now, p.username)) await call("/api/stories/settings", { username: p.username, list, on: false });
}
