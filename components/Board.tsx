"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call, uploadFile } from "@/lib/client";
import Icon from "./Icon";
import BarTint from "./BarTint";
import ReflectionForm from "./ReflectionForm";
import PlaceField from "./PlaceField";
import { addressLine, NO_PLACE, placeMap, type OwnPlace } from "@/lib/place";
import PhotoPicker from "./board/PhotoPicker";
import Canvas, { type Arrival, type CanvasHandle } from "./board/Canvas";
import FreeBoard, { type FreeHandle } from "./board/FreeBoard";
import ArrangeBar, { type Picked } from "./board/ArrangeBar";
import Colours, { type ColourPatch } from "./board/Colours";
import { measureBoard } from "./board/measure";
import { BOARD_ID, SQUARE_SHAPES, TITLE_ID, boardWidth, freeScope, freeWidth } from "@/lib/freeBoard";
import ReelsBoard from "./board/ReelsBoard";
import CardComposer from "./board/CardComposer";
import { CardFace, CoverLayout, ScrapbookLayout, VisionLayout, type Piece } from "./board/Looks";
import { CollageLayout, intoSpreads } from "./board/Collage";
import Pieces, { PlansOverview } from "./board/Pieces";
import { usePieces } from "./board/usePieces";
import PieceSheet from "./board/PieceSheet";
import { AddPhotos, CompareView, PhotoView, photoDate } from "./board/Album";
import { cityToday } from "@/lib/dates";
import { albums, comparesPhotos, photoDay, photoSrc, thenAndNow, type AlbumPhoto } from "@/lib/albums";
import { pieceTitle } from "./board/PlanFace";
import { isVideo, PIECE_KINDS, type Piece as PlanPiece, type PieceKind } from "@/lib/boardPieces";
import PlanIt, { niceDay } from "./board/PlanIt";
import { isOff as takenOffBoard } from "@/lib/boardTheme";
import { isFolder as folds, lookIn, placesIn, SHOWN_PIECES } from "@/lib/boardView";
import ShareAlbum from "./board/ShareAlbum";
import RenameBoard, { useAskRename } from "./board/RenameBoard";
import WhoSees, { type Shown, useAskInvite, useWhoSees, visIcon, visName } from "./board/WhoSees";
import { boardVars, themeVars } from "./board/vars";
import { labelOf, TileMedia, photoOf, themeLabel, openHref, fmtDate, countdown, daysUntil, tilt, type Item, sheetSize, spokenTitle } from "./board/media";
import { LABEL_MAX, shortName } from "@/lib/shortName";
import type { JourneyPhoto } from "@/lib/journey";
import { BOARD_STATES, BOARD_STATE_LABELS, CATEGORY_LABELS, type BoardItem, type BoardState, type Reflection } from "@/lib/types";
import {
  BOARD_FONTS, newCardId, BOARD_LAYOUTS, MAX_SECTION_DEPTH, BOARD_SHAPES, OVERLAP_LEVELS, isCollageLayout, type ShapeId, type OverlapLevel, BOARD_LOOKS, BOARD_THEMES, REELS_KEY, SECTION_PRESETS, TILE_SIZES, sectionKey, TILE_SIZE_LABELS, arrange, weave, autoSize, cleanStyle, sectionTileId,
  type BoardCard, type BoardFontId, type BoardLayoutId, type BoardLookId, type BoardSection, type BoardStyle, type BoardThemeId, type TileSize,
} from "@/lib/boardTheme";
import { SECTION_PHOTOS, sectionPhoto } from "@/lib/photos";

/** The then-and-now tile's place on the board. */
const PAIR_ID = "then-and-now";
const sortPhotos = (xs: AlbumPhoto[]) => [...xs].sort((a, b) => photoDay(b).localeCompare(photoDay(a)) || b.createdAt.localeCompare(a.createdAt));
/** The board's name as each layout draws it: tapping it renames the board. */
const TITLES = `[data-pid="${TITLE_ID}"], .mc-title, .bc-name`;
const LOCAL_KEY = "lively.boardStyle";
const STEPS: BoardState[] = ["curious", "want_to_try", "planning", "tried"];
const done = (s: BoardState) => s === "tried" || s === "ongoing";
/** Set while moving between your boards, so the next one picks up the zoom where this one left it. */
let crossing: Arrival | null = null;
type Tab = "board" | "plan" | "journey" | "design";
const TAB_NAMES: Record<Tab, string> = { board: "Board", plan: "Plan", journey: "Journey", design: "Design your life" };
/** One of your other boards (personal is the default, with every save). */
export interface BoardPerson { id: string; name: string; username: string | null }
export interface OtherBoard {
  id: string; name: string; visibility: "private" | "friends" | "public"; itemIds: string[];
  /** "editor" when a friend invited you to edit their board. */
  role?: "owner" | "editor"; owner?: BoardPerson; editors?: BoardPerson[];
  /** A shared album: only photos, only for the people in it. */
  album?: boolean;
  /** Its newest photo and how many there are. */
  peek?: { id: string; count: number } | null;
}
const VIS_LABEL: Record<OtherBoard["visibility"], string> = { private: "Only you", friends: "Friends can see this", public: "Anyone on Lively can see this" };
type Picking = { kind: "item"; item: Item } | { kind: "cover" } | { kind: "draft" } | { kind: "bg" } | { kind: "section" } | null;

function Stamp({ date, small }: { date: string; small?: boolean }) {
  return (
    <span className={`stamp ${small ? "sm" : ""}`} aria-label={`Tried ${fmtDate(date)}`}>
      <b>Tried</b>
      <span>{fmtDate(date)}</span>
    </span>
  );
}

const NO_DRAFT = { title: "", theme: "", notes: "", photo: "", place: NO_PLACE, planDate: "", link: "" };

export default function Board({
  placesOn = false,
  initial, name, style: savedStyle, styleSaved, reflections: initialReflections, journeyPhotos = {}, uploads, design, journey, starter, share, initialTab = "board",
  boards: initialBoards = [], current = null, boardsOn = false, personalVisibility = "private", username = "", others: initialOthers = [], me = "", pieces: initialPieces = [], piecesOn = false, album: initialAlbum = [], albumOn = false, initialSection = null, askInvite = false, askDesign = false, askWho = false, askLook = false,
}: {
  /** Plan pieces (flow charts, bookings, links...) you can see on this board. Off until their table exists. */
  pieces?: PlanPiece[];
  /** Whether a save can carry a place of its own yet. */
  placesOn?: boolean;
  piecesOn?: boolean;
  /** Your own photos on this board, and whether adding them is switched on. */
  album?: AlbumPhoto[];
  albumOn?: boolean;
  /** A new couple or friends board opens on inviting the others. */
  askInvite?: boolean;
  /** Opens on who can see it (from your profile). */
  askWho?: boolean;
  /** ...with the way you designed it already picked. */
  askLook?: boolean;
  /** Opens ready to arrange: a board you're starting from scratch. */
  askDesign?: boolean;
  /** The section to open first (from a link like /board?s=travel). */
  initialSection?: string | null;
  /** Your user id (to tell your saves from friends' on a shared board). */
  me?: string;
  /** On a board shared with friends: the saves they put on it. */
  others?: Item[];
  /** Your other boards, and the one you're looking at (null = your personal board). */
  boards?: OtherBoard[];
  current?: string | null;
  boardsOn?: boolean;
  personalVisibility?: OtherBoard["visibility"];
  /** For the link to how others see your board. */
  username?: string;
  /** Share my board: a public link anyone can open. */
  share?: ReactNode;
  /** Your Journey (things you've tried, with your own photos), shown as a tab of the board. */
  journey?: ReactNode;
  /** First-visit picks ("save 3 things to start your board"), shown while the board is nearly empty. */
  starter?: ReactNode;
  initialTab?: Tab;
  journeyPhotos?: Record<string, JourneyPhoto[]>;
  initial: Item[];
  name: string;
  style: BoardStyle;
  styleSaved: boolean;
  reflections: Reflection[];
  uploads: boolean;
  design?: ReactNode;
}) {
  const router = useRouter();
  const [allItems, setItems] = useState(initial);
  const [boards, setBoards] = useState(initialBoards);
  const board = current ? boards.find((b) => b.id === current) ?? null : null;
  const items = board ? [...allItems, ...initialOthers].filter((i) => board.itemIds.includes(i.id)) : allItems;
  const isOwner = !board || board.role !== "editor";
  const [mainVis, setMainVis] = useState(personalVisibility);
  const [who, setWho] = useState(askWho);
  useWhoSees(() => setWho(true));
  const vis = board ? board.visibility : mainVis;
  const invited = board?.editors?.length ?? 0;
  const together = !!board && (board.role === "editor" || (board.editors?.length ?? 0) > 0);
  const [invite, setInvite] = useState<BoardPerson[] | null>(null);
  /** Starting a shared album: from one of your own, or an empty one. */
  const [sharing, setSharing] = useState<{ key: string; name: string; photos: number } | "new" | null>(null);
  const [composing, setComposing] = useState<BoardCard | "new" | null>(null);
  const [boardSettings, setBoardSettings] = useState(false);
  /** The kind of plan piece you're making, the one you have open, and the one to move the board to. */
  const [newPiece, setNewPiece] = useState<PieceKind | "video" | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [showing, setShowing] = useState<string | null>(null);
  /** Your own photos: all of them on this board, the section you're adding to, and the one (or the comparison) you have open. */
  const [album, setAlbum] = useState(initialAlbum);
  const [addPhotos, setAddPhotos] = useState<string | null>(null);
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [style, setStyle] = useState(savedStyle);
  const [reflections, setReflections] = useState(initialReflections);
  const [tab, openTab] = useState<Tab>(initialTab);
  /** The tools stay folded away until asked for, so the board is what you see. */
  const [tools, setTools] = useState(false);
  const [sheet, setSheet] = useState<"add" | "more" | null>(null);
  /** The board being deleted: a section by its key, or this whole board (null). */
  const [deleting, setDeleting] = useState<{ key: string | null } | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const canvas = useRef<CanvasHandle>(null);
  const tapped = useRef<Element | null>(null);
  const [arrival, setArrival] = useState<Arrival | null>(() => { const c = crossing; crossing = null; return c; });
  const [state, setState] = useState<BoardState | "all">("all");
  const [collection, openCollection] = useState<string | null>(initialSection);
  const plan = usePieces(initialPieces, current);
  // Each section and each part of the page has its own address, so the phone's back button goes
  // back to the board and a section can be linked to.
  /** Which way the zoom goes between two sections: into one, or back out to the one it sits in. */
  const wayTo = (k: string | null): Arrival | null => {
    if (k === collection) return null;
    if (k && !(collection && pathOf(collection).includes(k))) return { way: "in", photo: null };
    const path = collection ? pathOf(collection) : [];
    return { way: "out", from: path[k ? path.indexOf(k) + 1 : 0] ?? collection ?? "" };
  };
  function go(k: string | null, t: Tab, photo?: string | null) {
    if (k === collection && t === tab) return;
    const w = t === "board" ? wayTo(k) : null;
    setArrival(w?.way === "in" ? { ...w, photo: photo ?? null } : w);
    openCollection(k);
    openTab(t);
    setArranging(false);
    const u = new URL(window.location.href);
    if (k) u.searchParams.set("s", k); else u.searchParams.delete("s");
    if (t !== "board") u.searchParams.set("tab", t); else u.searchParams.delete("tab");
    window.history.pushState(null, "", u);
    window.scrollTo(0, 0);
  }
  const setCollection = (k: string | null) => go(k, tab === "plan" ? "plan" : "board");
  const setTab = (t: Tab) => go(t === "journey" || t === "design" ? null : collection, t);
  const latest = useRef(wayTo);
  useEffect(() => { latest.current = wayTo; });
  useEffect(() => {
    const back = () => {
      const q = new URL(window.location.href).searchParams, t = q.get("tab") ?? "";
      const k = q.get("s");
      setArrival(latest.current(k));
      openCollection(k);
      openTab(t in TAB_NAMES ? (t as Tab) : "board");
      setState("all");
      setArranging(false);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const [sectionModal, setSectionModal] = useState<"new" | "edit" | null>(null);
  const [newSec, setNewSec] = useState<{ name: string; key: string; theme: BoardThemeId | null; layout: BoardLayoutId | null; moveId?: string; parent: string | null }>({ name: "", key: "", theme: null, layout: null, parent: null });
  const [filling, setFilling] = useState(false);
  const [arranging, setArranging] = useState(askDesign);
  // Arranging a board freely: the piece you picked, what to go back to on Undo, and the look before you began.
  const [picked, setPicked] = useState<string | null>(null);
  const [past, setPast] = useState<BoardStyle[]>([]);
  const [colouring, setColouring] = useState(false);
  const [askFree, setAskFree] = useState(false);
  const before = useRef<BoardStyle | null>(null);
  const lastChange = useRef(0);
  const freeRef = useRef<FreeHandle>(null);
  const [customizing, setCustomizing] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [reflecting, setReflecting] = useState<Item | null>(null);
  const [planning, setPlanning] = useState<Item | null>(null);
  const [lastReflection, setLastReflection] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [celebrate, setCelebrate] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);
  const [picking, setPicking] = useState<Picking>(null);
  const [draft, setDraft] = useState(NO_DRAFT);
  const [more, setMore] = useState(false);
  // Editing where a save is, or what it's called, on its sheet.
  const [placing, setPlacing] = useState<OwnPlace | null>(null);
  const [naming, setNaming] = useState<string | null>(null);
  // One line at the bottom: what was just saved, what went wrong, or a way to take a removal back.
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  useEffect(() => { setPlacing(null); setNaming(null); }, [editing?.id]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 8000 : 2600);
    return () => clearTimeout(t);
  }, [toast]);
  const [dragId, setDragId] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Before the database table exists online, keep the look on this device.
  useEffect(() => {
    if (styleSaved) return;
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) setStyle(cleanStyle(JSON.parse(raw)));
    } catch {}
  }, [styleSaved]);

  const sendStyle = (next: BoardStyle) => (board ? call(`/api/boards/${board.id}`, { style: next }, "PATCH") : call("/api/board/style", next, "PUT"));
  /** Saves right away and says so if it didn't work, unlike saveStyle. */
  async function saveStyleNow(patch: Partial<BoardStyle>) {
    const next = cleanStyle(patch, style);
    if (!styleSaved) return saveStyle(patch);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    await sendStyle(next);
    setStyle((cur) => cleanStyle(patch, cur));
  }
  function saveStyle(patch: Partial<BoardStyle>) {
    setStyle((cur) => {
      const next = cleanStyle(patch, cur);
      if (!styleSaved) {
        try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch {}
      } else {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => sendStyle(next).catch(() => {}), 350);
      }
      return next;
    });
  }

  const ordered = useMemo(() => arrange(items, style.order), [items, style.order]);
  const firstName = name.trim().split(/\s+/)[0] || "My";
  const usualTitle = `${firstName === "My" ? "My" : `${firstName}'s`} Life Board`;
  const title = (board ? board.name : style.title) || usualTitle;
  const sharedAlbum = !!board?.album;
  /** Everyone else in it, by first name. */
  const others = board ? [board.owner, ...(board.editors ?? [])].filter((p): p is BoardPerson => !!p && p.id !== me).map((p) => p.name.split(" ")[0]) : [];
  const inIt = others.length < 4 ? others.join(", ").replace(/, ([^,]*)$/, " and $1") : `${others.slice(0, 2).join(", ")} and ${others.length - 2} more`;
  const tagline = sharedAlbum ? [album.length ? `${album.length} ${album.length === 1 ? "photo" : "photos"}` : "", inIt ? `You, ${inIt}`.replace(/^You, ([^,]*)$/, others.length === 1 ? "You and $1" : "You, $1") : "Just you so far"].filter(Boolean).join(" · ") : style.tagline || "Everything I want to try, plan and remember.";
  const triedAt = (i: Item) => reflections.find((r) => r.boardItemId === i.id)?.createdAt ?? i.updatedAt;

  // ---------- sections ----------
  const secConf = (k: string | null): BoardSection | undefined => (k ? style.sections.find((x) => x.key === k) : undefined);
  const secLabel = (k: string) => (k === REELS_KEY ? "Saved reels" : secConf(k)?.name ?? SECTION_PRESETS.find((x) => x.key === k)?.name ?? themeLabel(k));
  /** Subsections sit inside sections, like folders. */
  const childrenOf = (k: string) => style.sections.filter((x) => x.parent === k).map((x) => x.key);
  const familyOf = (k: string): Set<string> => {
    const out = new Set([k]);
    const walk = (x: string) => { for (const c of childrenOf(x)) if (!out.has(c)) { out.add(c); walk(c); } };
    walk(k);
    return out;
  };
  const pathOf = (k: string): string[] => {
    const out: string[] = [];
    let p: string | null | undefined = k;
    while (p && out.length < 4) { out.unshift(p); p = secConf(p)?.parent; }
    return out;
  };
  const pathLabel = (k: string) => pathOf(k).map(secLabel).join(" / ");
  const scopeKeys = collection && collection !== REELS_KEY ? familyOf(collection) : null;
  const scoped = collection ? items.filter((i) => (collection === REELS_KEY ? !!i.cover : scopeKeys!.has(i.theme))) : items;
  const counts = Object.fromEntries(BOARD_STATES.map((s) => [s, scoped.filter((i) => i.state === s).length])) as Record<BoardState, number>;
  const triedCount = counts.tried + counts.ongoing;
  const pct = scoped.length ? Math.round((triedCount / scoped.length) * 100) : 0;

  const keyFor = (label: string) => {
    const v = label.trim();
    if (!v) return "my ideas";
    const low = v.toLowerCase();
    return style.sections.find((x) => x.name.toLowerCase() === low)?.key
      ?? Object.entries(CATEGORY_LABELS).find(([, l]) => l.toLowerCase() === low)?.[0]
      ?? sectionKey(v);
  };
  const savedReels = ordered.filter((i) => i.cover);
  const sections = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const x of style.sections) m.set(x.key, []);
    for (const i of ordered) m.set(i.theme, [...(m.get(i.theme) ?? []), i]);
    // A section with only a plan in it still shows.
    for (const p of plan.pieces) if (p.section && !m.has(p.section)) m.set(p.section, []);
    for (const p of album) if (p.section && !m.has(p.section)) m.set(p.section, []);
    const mine = style.sections.map((x) => x.key);
    const rest = [...m.keys()].filter((k) => !mine.includes(k)).sort((a, b) => m.get(b)!.length - m.get(a)!.length);
    return [...mine, ...rest].map((k) => [k, m.get(k)!] as [string, Item[]]);
  }, [ordered, style.sections, plan.pieces, album]);
  const inSection = (i: Item) => !collection || (collection === REELS_KEY ? !!i.cover : scopeKeys!.has(i.theme));
  const countIn = (k: string) => { const f = familyOf(k); return ordered.filter((i) => f.has(i.theme)); };
  /** The same, without what was taken off that section: what you'd see on opening it. */
  const seenIn = (k: string) => countIn(k).filter((i) => !style.off.includes(`${freeScope(k)}.${i.id}`));
  const topSections = sections.filter(([k]) => !secConf(k)?.parent);
  const sec = secConf(collection);
  const scopeItems = ordered.filter(inSection);
  // A section can have its own look; otherwise it follows the board.
  // Freeform spots are kept per section, so each section can be arranged on its own.
  const scope = collection ? freeScope(collection) : null;
  const view: BoardStyle = lookIn(style, collection);
  const scopedFree = placesIn(style, collection);
  function saveFree(next: Record<string, typeof scopedFree[string]>) {
    saveStyle({ free: { ...style.free, ...Object.fromEntries(Object.entries(next).map(([k, v]) => [scope ? `${scope}.${k}` : k, v])) } });
  }
  function openNewSection(moveId?: string, asChild = false) {
    setNewSec({ name: "", key: "", theme: null, layout: null, moveId, parent: asChild && collection && collection !== REELS_KEY ? collection : null });
    setSectionModal("new");
  }
  const ALBUMS = albums(Number(cityToday().slice(0, 4)));
  async function createSection() {
    const name = newSec.name.trim();
    if (!name) return;
    const key = newSec.key || keyFor(name);
    const rest = style.sections.filter((x) => x.key !== key);
    saveStyle({ sections: [...rest, { key, name, theme: newSec.theme, layout: newSec.layout, cover: null, parent: newSec.parent }] });
    if (newSec.moveId) await patch(newSec.moveId, { theme: key });
    setSectionModal(null);
    setEditing(null);
    if (arranging && view.layout === "free") remember();
    else setCollection(key);
    setState("all");
    const kind = ALBUMS.find((x) => x.key === key);
    if (kind?.checklist && piecesOn && !plan.pieces.some((p) => p.section === key)) void plan.add("list", key, { title: kind.checklist, items: [] }).catch(() => {});
    if (kind && albumOn) setAddPhotos(key);
  }
  function sectionsWith(p: Partial<BoardSection>): BoardSection[] {
    if (!collection || collection === REELS_KEY) return style.sections;
    const cur = secConf(collection) ?? { key: collection, name: secLabel(collection), theme: null, layout: null, cover: null };
    const next = { ...cur, ...p };
    return style.sections.some((x) => x.key === collection) ? style.sections.map((x) => (x.key === collection ? next : x)) : [...style.sections, next];
  }
  const updateSection = (p: Partial<BoardSection>) => saveStyle({ sections: sectionsWith(p) });
  // Deleting a board inside this one. Its saves either stay (moved out onto the board above) or go with it.
  function askDelete(key: string | null) {
    setSheet(null);
    setSectionModal(null);
    setCustomizing(false);
    setDeleteError("");
    setDeleting({ key });
  }
  async function deleteSection(key: string, withSaves: boolean) {
    setBusyDelete(true);
    setDeleteError("");
    try {
      const up = secConf(key)?.parent ?? null, inside = familyOf(key);
      const minePieces = plan.pieces.filter((x) => x.mine && (withSaves ? inside.has(x.section) : x.section === key));
      const minePhotos = album.filter((x) => x.mine && (withSaves ? inside.has(x.section) : x.section === key));
      for (const p of minePhotos) {
        if (withSaves) { await call(`/api/board/photos/${p.id}`, undefined, "DELETE"); setAlbum((xs) => xs.filter((x) => x.id !== p.id)); }
        else { const moved = await call<AlbumPhoto>(`/api/board/photos/${p.id}`, { section: up ?? "" }, "PATCH"); setAlbum((xs) => xs.map((x) => (x.id === p.id ? moved : x))); }
      }
      if (withSaves) {
        for (const i of items.filter((x) => inside.has(x.theme) && !x.addedBy)) await remove(i.id);
        for (const p of minePieces) await plan.remove(p.id);
      } else {
        // On another board the save itself isn't changed, because your Life Board files it by the same section.
        if (!board) for (const i of items.filter((x) => x.theme === key)) await patch(i.id, { theme: up ?? "my ideas" });
        for (const p of minePieces) plan.change(p.id, { section: up ?? "" });
      }
      const gone = (k?: string | null) => !!k && (withSaves ? inside.has(k) : k === key);
      saveStyle({
        sections: style.sections.filter((x) => !gone(x.key)).map((x) => (x.parent === key ? { ...x, parent: up } : x)),
        cards: withSaves ? style.cards.filter((c) => !gone(c.section)) : style.cards.map((c) => (c.section === key ? { ...c, section: up } : c)),
        flat: board && !withSaves ? [...style.flat, key] : style.flat,
      });
      setDeleting(null);
      setArranging(false);
      if (collection && inside.has(collection)) setCollection(up);
    } catch (e) {
      setDeleteError((e as Error).message);
    } finally {
      setBusyDelete(false);
    }
  }

  const shown = ordered.filter((i) => (state === "all" || i.state === state) && inSection(i));

  // ---------- sections as photos on the board ----------
  const secPhotos: Record<string, string> = {};
  /** The first of these saves with a real photo (not a map). */
  const firstPhoto = (xs: Item[]) => xs.filter((i) => style.photos[i.id] || !(i.activity?.media as { mapTile?: boolean } | undefined)?.mapTile).map((i) => photoOf(i, style.photos, true)).find((u): u is string => !!u) ?? null;
  const tileFor = (id: string, title: string, photo: string | null, section: NonNullable<Item["section"]>): Item => {
    if (photo) secPhotos[id] = photo;
    return { id, userId: me, title, theme: section.key, state: "curious", notes: "", links: [], isPrivate: true, createdAt: "", updatedAt: "", activity: null, cover: null, section } as Item;
  };
  const sectionTile = (k: string): Item => {
    const xs = k === REELS_KEY ? savedReels : seenIn(k);
    const inside = familyOf(k), mineIn = album.filter((p) => inside.has(p.section));
    const photo = secConf(k)?.cover ?? (mineIn[0] ? photoSrc(mineIn[0].id, "full") : null) ?? SECTION_PHOTOS[k] ?? firstPhoto(xs) ?? sectionPhoto(k, secLabel(k));
    return tileFor(sectionTileId(k), secLabel(k), photo, { key: k, count: xs.length, plan: plan.pieces.some((p) => inside.has(p.section)), photos: mineIn.length });
  };
  // A part of your life becomes a section once you make it one or plan it. On a fuller board, kinds of
  // saves gather into sections by themselves; a small board just shows everything.
  const isFolder = (k: string) => folds(style, k, items, plan.pieces.some((p) => p.section === k) || album.some((p) => p.section === k));
  const folderKeys = collection === REELS_KEY ? [] : collection ? childrenOf(collection) : [...topSections.map(([k]) => k).filter(isFolder), ...(savedReels.length > 1 ? [REELS_KEY] : [])];
  const linkTiles = plan.pieces.flatMap((p) => {
    const to = p.kind === "board" && p.section === (collection ?? "") ? boards.find((b) => b.id === p.data.boardId) : undefined;
    if (!to) return [];
    const photo = to.peek ? photoSrc(to.peek.id, "full") : firstPhoto(allItems.filter((i) => to.itemIds.includes(i.id))) ?? sectionPhoto(to.album ? "memories" : "", to.name);
    return [tileFor(sectionTileId(`board ${to.id}`), to.name, photo, { key: "", href: `/board?b=${to.id}`, count: to.itemIds.length, plan: false, photos: to.peek?.count })];
  });
  const folders = state === "all" && collection !== REELS_KEY ? [...folderKeys.map(sectionTile), ...linkTiles] : [];
  const tucked = new Set(state === "all" && !style.showAll ? folderKeys.flatMap((k) => (k === REELS_KEY ? [] : [...familyOf(k)])) : []);
  const loose = shown.filter((i) => !tucked.has(i.theme));
  // Flow charts, bookings and lists sit on the board too, unless you took them off it. Only you see them.
  const planTiles = state === "all" && collection !== REELS_KEY && view.layout !== "reels"
    ? plan.pieces.filter((p) => p.kind !== "board" && p.section === (collection ?? "")).map((of): Item => ({
      id: of.id, userId: me, title: pieceTitle(of), theme: of.section, state: "curious", notes: "", links: [], isPrivate: true, createdAt: "", updatedAt: "", activity: null, cover: null,
      piece: { of, photo: of.kind === "flow" ? firstPhoto([...allItems, ...initialOthers].filter((i) => of.data.saves.includes(i.id)).sort((x, y) => of.data.saves.indexOf(x.id) - of.data.saves.indexOf(y.id))) : null },
    } as Item))
    : [];
  // Your own photos, newest first, and the first and latest side by side where that's the point.
  const here = album.filter((p) => p.section === (collection ?? ""));
  const photoCount = here.length > 1 ? `${here.length} photos` : "";
  const albumShown = state === "all" && collection !== REELS_KEY && view.layout !== "reels";
  const pair = comparesPhotos(collection) ? thenAndNow(here) : null;
  const blank = { userId: me, theme: collection ?? "", state: "curious", notes: "", links: [], isPrivate: true, createdAt: "", updatedAt: "", activity: null, cover: null };
  const photoTiles = albumShown ? here.map((own) => ({ ...blank, id: own.id, title: own.caption || (pair ? photoDate(own) : ""), own } as unknown as Item)) : [];
  const pairTiles = albumShown && pair ? [{ ...blank, id: PAIR_ID, title: "Then and now", pair } as unknown as Item] : [];
  // Your own words and photos sit among your saves. In a section, only the ones you put there.
  const scopedCards = state === "all" && collection !== REELS_KEY ? style.cards.filter((c) => (!collection || (!!c.section && scopeKeys!.has(c.section))) && !(c.section && tucked.has(c.section))) : [];
  // Taken off this board without being deleted. A plan piece or photo is only ever on one board, so its id is enough.
  const offKey = (id: string) => (scope && !plan.pieces.some((p) => p.id === id) && !album.some((p) => p.id === id) ? `${scope}.${id}` : id);
  const isOff = (id: string) => style.off.includes(offKey(id));
  const could = [...folders, ...pairTiles, ...planTiles, ...photoTiles, ...loose];
  const onBoard = arrange(could.filter((i) => !isOff(i.id)), style.order);
  const takenOff = [
    ...(isOff(TITLE_ID) ? [{ id: TITLE_ID, name: "The title" }] : []),
    ...could.filter((i) => isOff(i.id)).map((i) => ({ id: i.id, name: i.title || "A photo" })),
    ...scopedCards.filter((c) => isOff(c.id)).map((c) => ({ id: c.id, name: c.text || (c.kind === "photo" ? "Your photo" : "A shape") })),
  ];
  const photos = { ...style.photos, ...secPhotos };
  const pieces: Piece[] = weave<Piece>(
    onBoard.map((i): Piece => ({ kind: "item", id: i.id, item: style.labels[i.id] ? { ...i, label: style.labels[i.id] } : i })),
    scopedCards.filter((c) => !isOff(c.id)).map((c): Piece => ({ kind: "card", id: c.id, card: c })),
    style.order,
  );
  const everyTile = [...sections.map(([k]) => sectionTileId(k)), sectionTileId(REELS_KEY), ...linkTiles.map((x) => x.id), ...plan.pieces.map((x) => x.id), PAIR_ID, ...album.map((x) => x.id)].map((id) => ({ id }));
  const allIds = weave<{ id: string }>([...everyTile, ...ordered], style.cards, style.order).map((x) => x.id);
  const seen = openPhoto ? album.find((p) => p.id === openPhoto) : undefined;
  const viewed = viewing ? plan.pieces.find((p) => p.id === viewing) : undefined;
  // Something you just added: the board moves to it once it's laid out.
  useEffect(() => {
    if (!showing || tab !== "board") return;
    const t = setTimeout(() => {
      const el = document.querySelector(`.bc-world [data-piece="${showing}"]`);
      if (el) canvas.current?.show(el);
      setShowing(null);
    }, 350);
    return () => clearTimeout(t);
  }, [showing, tab]);
  const onlyFolders = folders.length > 0 && pieces.length === folders.length;
  /** Tap a section and the board moves into its photo, then it opens. Anything else opens its details. */
  function openPiece(i: Item) {
    if (i.piece) return setViewing(i.id);
    if (i.own) return setOpenPhoto(i.own.id);
    if (i.pair) return setComparing(true);
    if (!i.section) return setEditing(i);
    const open = () => {
      if (i.section!.href) { crossing = { way: "in", photo: secPhotos[i.id] ?? null }; router.push(i.section!.href); }
      else { go(i.section!.key, "board", secPhotos[i.id]); setState("all"); }
    };
    if (tapped.current && canvas.current) canvas.current.flyTo(tapped.current, open);
    else open();
  }
  /** Zooming out of a section goes back to the board it sits on; out of a separate board, to your Life Board. */
  function stepBack() {
    if (collection) { setCollection(collection !== REELS_KEY ? secConf(collection)?.parent ?? null : null); setState("all"); }
    else if (board) { crossing = { way: "out", from: sectionTileId(`board ${board.id}`) }; router.push("/board"); }
  }
  const stepOut = () => { if (!canvas.current?.stepOut()) stepBack(); };
  /** Make a separate board part of your Life Board. */
  async function foldIn() {
    if (!board) return;
    setBusyDelete(true);
    setDeleteError("");
    try {
      const { section } = await call<{ section: string }>(`/api/boards/${board.id}/fold`, {});
      window.location.href = `/board?s=${encodeURIComponent(section)}`;
    } catch (e) {
      setDeleteError((e as Error).message);
      setBusyDelete(false);
    }
  }
  // ---------- arranging freely ----------
  /** Keeps what Undo goes back to. Changes that come in a burst (a colour being dragged about) count as one. */
  function remember() {
    const t = Date.now();
    if (t - lastChange.current > 500) setPast((xs) => [...xs.slice(-39), style]);
    lastChange.current = t;
  }
  function undo() {
    const last = past[past.length - 1];
    if (!last) return;
    setPast(past.slice(0, -1));
    lastChange.current = 0;
    setPicked(null);
    saveStyle(last);
  }
  function beginArranging() {
    setPast([]);
    setPicked(null);
    setTools(false);
    setCustomizing(false);
    setSectionModal(null);
    setAskFree(false);
    setState("all");
    setArranging(true);
  }
  /** Switch this board (or this section) to your own arrangement, starting from these places. */
  function goFree(places: Record<string, typeof scopedFree[string]>, more: Partial<BoardStyle> = {}) {
    before.current = style;
    const free = { ...Object.fromEntries(Object.entries(style.free).filter(([k]) => (scope ? !k.startsWith(`${scope}.`) : k.includes(".")))), ...Object.fromEntries(Object.entries(places).map(([k, v]) => [scope ? `${scope}.${k}` : k, v])) };
    if (scope) {
      const cur = secConf(collection) ?? { key: collection!, name: secLabel(collection!), theme: null, layout: null, cover: null };
      saveStyle({ ...more, free, sections: [...style.sections.filter((x) => x.key !== collection), { ...cur, layout: "free" as const }] });
    } else saveStyle({ ...more, free, layout: "free", sections: style.sections.map((x) => (x.parent || x.layout ? x : { ...x, layout: style.layout === "free" ? null : style.layout })) });
    beginArranging();
  }
  const freshWidth = () => boardWidth(window.innerWidth < 700 ? 600 : 1100);
  /** Everything stays where it is on screen, and now you can move it. */
  const freeHere = () => goFree(measureBoard(canvas.current?.scale() ?? 1) ?? { [BOARD_ID]: freshWidth() });
  function moveFreely() {
    if (view.layout === "free") { before.current = null; beginArranging(); }
    else if (scopedFree[BOARD_ID]) { setCustomizing(false); setSectionModal(null); setAskFree(true); }
    else freeHere();
  }
  /** A clear board. What was on it is only taken off, and can be put back from Add. */
  function startBlank() {
    goFree({ [BOARD_ID]: freshWidth() }, { off: [...new Set([...style.off, ...pieces.map((p) => offKey(p.id))])] });
    setPast([style]);
    before.current = null;
  }
  function doneArranging() {
    // Nothing changed: keep the template, so new things keep finding their own place.
    if (before.current && past.length === 0) saveStyle(before.current);
    before.current = null;
    setPicked(null);
    setArranging(false);
  }
  /** Where everything is, including what you haven't moved yet. */
  const places = () => ({ ...scopedFree, ...(freeRef.current?.places() ?? {}) });
  function adjust(id: string, p: Partial<typeof scopedFree[string]>) {
    remember();
    const all = places();
    saveFree({ ...all, [id]: { ...all[id], ...p } });
  }
  function layer(id: string, front: boolean) {
    remember();
    const all = places(), rest = Object.keys(all).filter((k) => k !== id && k !== BOARD_ID).sort((a, b) => all[a].z - all[b].z);
    saveFree({ ...all, ...Object.fromEntries((front ? [...rest, id] : [id, ...rest]).map((k, z) => [k, { ...all[k], z }])) });
  }
  function takeOff(id: string) {
    remember();
    setPicked(null);
    if (style.cards.some((c) => c.id === id)) saveStyle({ cards: style.cards.filter((c) => c.id !== id) });
    else saveStyle({ off: [...style.off, offKey(id)] });
  }
  function putBack(id: string) {
    if (arranging) remember();
    saveStyle({ off: style.off.filter((x) => x !== offKey(id) && x !== id) });
    setSheet(null);
  }
  function addShape(shape: ShapeId) {
    remember();
    const n = style.cards.length;
    saveStyle({ cards: [{ id: newCardId(), kind: "shape", text: "", color: palette[n % palette.length], photo: null, section: collection, shape }, ...style.cards] });
    setSheet(null);
  }
  function copyCard(c: BoardCard) {
    remember();
    const all = places(), from = all[c.id], id = newCardId();
    saveStyle({ cards: [{ ...c, id }, ...style.cards] });
    saveFree({ ...all, [id]: { ...from, x: from.x + 4, y: from.y + 4, z: Math.max(...Object.values(all).map((q) => q.z)) + 1 } });
    setPicked(id);
  }
  function recolour(p: ColourPatch) {
    if (arranging) remember();
    if (!collection) return saveStyle(p);
    // A section keeps only what's different, so picking a combination also clears your own mix.
    updateSection(p.theme ? { ...p } : { theme: sec?.theme ?? view.theme, ...p });
  }
  const sameColours = { on: !sec?.theme && !sec?.bgColor && !sec?.inkColor && !sec?.accentColor && !sec?.paperColor, theme: style.theme, back: () => { if (arranging) remember(); updateSection({ theme: null, bgColor: null, inkColor: null, accentColor: null, paperColor: null }); } };
  const palette = [...new Set([view.accentColor ?? BOARD_THEMES[view.theme].accent, view.inkColor ?? BOARD_THEMES[view.theme].ink, "#f1b5a0", "#9ec5e8", "#f4d35e", view.paperColor ?? BOARD_THEMES[view.theme].card])];
  function pickedPiece(): Picked | null {
    if (!picked || !arranging) return null;
    const pos = scopedFree[picked] ?? freeRef.current?.places()[picked];
    if (!pos) return null;
    if (picked === TITLE_ID) return isOff(TITLE_ID) ? null : { id: picked, name: "the title", kind: "title", pos };
    const p = pieces.find((x) => x.id === picked);
    if (!p) return null;
    if (p.kind === "card") return { id: picked, name: p.card.text || "this piece", kind: "card", card: p.card, pos, shape: pos.s ?? "polaroid" };
    return { id: picked, name: p.item.title || "this photo", kind: p.item.section ? "section" : "item", pos, shape: pos.s ?? (sheetSize(p.item) ? "rect" : p.item.section ? "round" : "polaroid") };
  }
  function editPicked(p: Picked) {
    if (p.card) return setComposing(p.card);
    if (p.kind === "title") return canRename ? askName() : setCustomizing(true);
    const x = pieces.find((q) => q.id === p.id);
    if (x?.kind === "item") { tapped.current = null; if (x.item.section) doneArranging(); openPiece(x.item); }
  }
  useEffect(() => {
    if (!askDesign) return;
    window.history.replaceState(null, "", `/board?b=${current}`);
    if (!style.free[BOARD_ID]) saveFree({ [BOARD_ID]: freshWidth() });
  }, []);
  function saveCard(c: BoardCard) {
    if (arranging) remember();
    const exists = style.cards.some((x) => x.id === c.id);
    saveStyle({ cards: exists ? style.cards.map((x) => (x.id === c.id ? c : x)) : [c, ...style.cards] });
    setComposing(null);
  }
  function deleteCard(id: string) {
    if (arranging) remember();
    setPicked(null);
    saveStyle({ cards: style.cards.filter((x) => x.id !== id), order: style.order.filter((x) => x !== id) });
    setComposing(null);
  }
  async function toggleMember(boardId: string, itemId: string, on: boolean) {
    const b = await call<OtherBoard>(`/api/boards/${boardId}`, on ? { add: itemId } : { remove: itemId }, "PATCH");
    setBoards((xs) => xs.map((x) => (x.id === boardId ? { ...x, itemIds: b.itemIds } : x)));
  }
  // Renaming the board you're on, or the one inside it that's open. Only its owner renames a separate board.
  const canRename = collection ? collection !== REELS_KEY : isOwner;
  const askName = () => { if (canRename) { setSheet(null); setRenaming(true); } };
  useAskRename(askName);
  async function rename(name: string) {
    if (collection) await saveStyleNow({ sections: sectionsWith({ name }) });
    else if (!board) await saveStyleNow({ title: name });
    else {
      const b = await call<OtherBoard>(`/api/boards/${board.id}`, { name }, "PATCH");
      setBoards((xs) => xs.map((x) => (x.id === board.id ? { ...x, name: b.name } : x)));
    }
    setToast({ text: "Name saved" });
    router.refresh(); // the board names above
  }
  async function saveVisibility(v: OtherBoard["visibility"], alone: boolean, shown: Shown) {
    if (board) {
      const b = await call<OtherBoard>(`/api/boards/${board.id}`, { visibility: v, alone, plans: shown.plans }, "PATCH");
      setBoards((xs) => xs.map((x) => (x.id === board.id ? { ...x, visibility: b.visibility, editors: b.editors, itemIds: b.itemIds } : x)));
    } else {
      await call("/api/me/board-visibility", { visibility: v, ...shown });
      setMainVis(v);
    }
    const on = v !== "private";
    setStyle((cur) => ({ ...cur, look: !board && on && shown.look ? true : undefined, plans: on && shown.plans ? true : undefined }));
    router.refresh(); // the board names above and the share link
  }
  async function deleteThisBoard() {
    if (!board) return;
    setBusyDelete(true);
    setDeleteError("");
    try {
      await call(`/api/boards/${board.id}`, undefined, "DELETE");
      window.location.href = "/board";
    } catch (e) {
      setDeleteError((e as Error).message);
      setBusyDelete(false);
    }
  }
  useAskInvite(() => void openInvite());
  async function openInvite() {
    if (!board) return;
    setInvite([]);
    const r = await call<{ friends: BoardPerson[] }>(`/api/boards/${board.id}/editors`, undefined, "GET").catch(() => ({ friends: [] }));
    setInvite(r.friends);
  }
  useEffect(() => {
    if (!askInvite) return;
    window.history.replaceState(null, "", `/board?b=${current}`);
    void openInvite();
  }, []);
  async function addEditor(p: BoardPerson) {
    if (!board) return;
    const b = await call<OtherBoard>(`/api/boards/${board.id}/editors`, { userId: p.id });
    setBoards((xs) => xs.map((x) => (x.id === board.id ? { ...x, editors: b.editors } : x)));
    setInvite((xs) => (xs ? xs.filter((x) => x.id !== p.id) : xs));
  }
  async function removeEditor(p: BoardPerson | null) {
    if (!board) return;
    if (!p && !window.confirm(`Leave "${board.name}"? ${board.album ? "Your photos leave with you and go back to your own board." : "Your saves come off it, and you can be invited again."}`)) return;
    await call(`/api/boards/${board.id}/editors`, p ? { userId: p.id } : {}, "DELETE");
    if (!p) { window.location.href = "/board"; return; }
    setBoards((xs) => xs.map((x) => (x.id === board.id ? { ...x, editors: (x.editors ?? []).filter((e) => e.id !== p.id) } : x)));
  }
  /** The words on its tile, which can be shorter than its title. */
  const nameField = (it: Item) => (
    <div className="field">
      <label htmlFor="is-label">Name on the board</label>
      <input id="is-label" key={`b${it.id}`} defaultValue={style.labels[it.id] ?? ""} maxLength={LABEL_MAX} placeholder={shortName(it.title)}
        onBlur={(e) => { const v = e.target.value.replace(/\s+/g, " ").trim(); if (v === (style.labels[it.id] ?? "")) return; const { [it.id]: _, ...rest } = style.labels; saveStyle({ labels: v ? { ...rest, [it.id]: v } : rest }); }} />
      <p className="muted small" style={{ margin: "6px 0 0" }}>{it.cover ? "Only the board changes. The post keeps its own caption." : "Only this board changes. Leave it empty for the usual name."}</p>
    </div>
  );
  const shapePicker = (editing: Item) => (
    <div className="field">
                  <label>Shape on the collage</label>
                  <div className="shape-pick" role="group" aria-label="Shape">
                    <button className={!style.shapes?.[editing.id] ? "on" : ""} aria-pressed={!style.shapes?.[editing.id]}
                      onClick={() => { const next = { ...(style.shapes ?? {}) }; delete next[editing.id]; saveStyle({ shapes: next }); }}>
                      <span className="sp-ico" style={{ background: "repeating-linear-gradient(45deg,#164a3a 0 5px,#c5dc58 5px 10px)", borderRadius: 6 }} />Mix
                    </button>
                    {(Object.keys(BOARD_SHAPES) as ShapeId[]).map((k) => (
                      <button key={k} className={style.shapes?.[editing.id] === k ? "on" : ""} aria-pressed={style.shapes?.[editing.id] === k}
                        onClick={() => saveStyle({ shapes: { ...(style.shapes ?? {}), [editing.id]: k } })}>
                        <span className={`sp-ico sh-${k}`} />
                        {BOARD_SHAPES[k]}
                      </button>
                    ))}
                  </div>
                </div>
  );
  // An album shows its own year (Trip 2027, My 2026), not the one you're planning for.
  const lookYear = sharedAlbum && album.length ? photoDay(album[0]).slice(0, 4) : collection && here.length > 0 ? (/\b20\d\d\b/.exec(secLabel(collection))?.[0] ?? cityToday().slice(0, 4)) : String(new Date().getMonth() >= 10 ? new Date().getFullYear() + 1 : new Date().getFullYear());
  const badge = (i: Item) => (done(i.state) ? <Stamp date={triedAt(i)} small /> : i.planDate && daysUntil(i.planDate) >= 0 ? <span className="bt-date"><Icon name="calendar" size={12} /> {countdown(i.planDate)}</span> : null);
  const lookOf = (s: BoardStyle): BoardLookId | null => (Object.keys(BOARD_LOOKS) as BoardLookId[]).find((k) => BOARD_LOOKS[k].theme === s.theme && BOARD_LOOKS[k].layout === s.layout) ?? null;
  const didYouGo = scoped.filter((i) => i.planDate && !done(i.state) && !i.addedBy && daysUntil(i.planDate) < 0 && daysUntil(i.planDate) > -30).slice(0, 6);
  const upNext = scoped.filter((i) => i.planDate && !done(i.state) && daysUntil(i.planDate) >= 0).sort((a, b) => a.planDate!.localeCompare(b.planDate!)).slice(0, 8);
  const moments = ordered.filter((i) => done(i.state)).sort((a, b) => triedAt(b).localeCompare(triedAt(a)));

  const coverItem = items.find((i) => i.id === style.coverId);
  const coverUrl = style.photos.__cover || (coverItem ? photoOf(coverItem, style.photos, true) : null);
  const mosaic = ordered.map((i) => photoOf(i, style.photos)).filter((u): u is string => !!u).slice(0, 5);
  const heroCover = collection ? (sec?.cover ?? null) : coverUrl;
  const heroMosaic = collection ? scopeItems.map((i) => photoOf(i, style.photos)).filter((u): u is string => !!u).slice(0, 5) : mosaic;
  const boardPhotos = [...new Set(ordered.map((i) => photoOf(i, style.photos, true)).filter((u): u is string => !!u))].slice(0, 12);

  // ---------- item changes ----------
  async function patch(id: string, p: Partial<Omit<BoardItem, "place">> & { place?: OwnPlace | null }, said?: string) {
    try {
      const updated = await call<BoardItem>(`/api/board/${id}`, p, "PATCH");
      // A cleared date or place isn't in the answer, so say so rather than keep the old one.
      const now = { ...updated, planDate: updated.planDate, place: updated.place };
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...now } : x)));
      setEditing((e) => (e && e.id === id ? { ...e, ...now } : e));
      if (said) setToast({ text: said });
      return true;
    } catch (e) {
      setToast({ text: (e as Error).message });
      return false;
    }
  }
  async function remove(id: string) {
    const gone = items.find((x) => x.id === id);
    if (!gone) return;
    const at = items.indexOf(gone), on = boards.filter((b) => b.itemIds.includes(id)).map((b) => b.id);
    setItems((xs) => xs.filter((x) => x.id !== id));
    setEditing(null);
    const back = () => setItems((xs) => (xs.some((x) => x.id === id) ? xs : [...xs.slice(0, at), gone, ...xs.slice(at)]));
    try {
      await call(`/api/board/${id}`, undefined, "DELETE");
    } catch (e) {
      back();
      return setToast({ text: (e as Error).message });
    }
    setToast({
      text: `Removed ${gone.title}`,
      undo: async () => {
        setToast(null);
        try {
          const { activity: _a, cover: _c, ...plain } = gone;
          await call("/api/board", { restore: plain });
          back();
          for (const b of on) await toggleMember(b, id, true);
          setToast({ text: "Back on your board" });
        } catch (e) {
          setToast({ text: (e as Error).message });
        }
      },
    });
  }
  async function addCustom() {
    if (!draft.title.trim()) return;
    try {
      const item = await call<BoardItem>("/api/board", {
        title: draft.title, theme: keyFor(draft.theme), notes: draft.notes, place: draft.place, planDate: draft.planDate || undefined,
        links: draft.link.trim() ? [draft.link] : undefined,
      });
      setItems((xs) => [{ ...item, activity: null }, ...xs]);
      if (draft.photo) saveStyle({ photos: { ...style.photos, [item.id]: draft.photo } });
      setDraft(NO_DRAFT);
      setMore(false);
      setAdding(false);
      setToast({ text: `Added ${item.title}` });
    } catch (e) {
      setToast({ text: (e as Error).message });
    }
  }

  // ---------- arranging ----------
  function move(id: string, to: number) {
    const ids = allIds.filter((x) => x !== id);
    ids.splice(Math.max(0, Math.min(ids.length, to)), 0, id);
    saveStyle({ order: ids });
  }
  function nudge(id: string, by: number) {
    // Swap with the piece you can see beside it, not one tucked inside a section.
    const seen = pieces.map((p) => p.id), to = seen[seen.indexOf(id) + by];
    if (to) move(id, allIds.indexOf(to));
  }
  function sizeOf(i: Item, n: number): TileSize {
    const k = i.piece?.of.kind;
    if (i.pair) return style.sizes[i.id] ?? "l";
    // Your photos keep roughly their own shape.
    if (i.own && view.layout !== "grid") return style.sizes[i.id] ?? (n % 5 === 0 ? "l" : i.own.h > i.own.w * 1.15 ? "t" : i.own.w > i.own.h * 1.15 ? "w" : "s");
    if (i.own) return style.sizes[i.id] ?? "s";
    return style.sizes[i.id] ?? (i.section || k === "flow" ? "l" : k ? (k === "list" || k === "note" ? "t" : k === "booking" ? "w" : "s") : autoSize(n));
  }
  function cycleSize(i: Item, n: number) {
    const cur = sizeOf(i, n);
    saveStyle({ sizes: { ...style.sizes, [i.id]: TILE_SIZES[(TILE_SIZES.indexOf(cur) + 1) % TILE_SIZES.length] } });
  }
  /** After you've done it: your own photo goes on your Journey and replaces the stock photo on the board. */
  async function addOwnPhoto(it: Item, files: FileList | null) {
    const f = files?.[0];
    if (!f || !lastReflection) return;
    setPhotoBusy(true);
    try {
      const up = await uploadFile(f);
      const p = await call<{ url: string }>("/api/journey/photos", { reflectionId: lastReflection, path: up.path });
      setPhoto(it.id, p.url);
    } catch (e) {
      window.alert((e as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  }
  function setPhoto(key: string, url: string | null) {
    const photos = { ...style.photos };
    if (url) photos[key] = url;
    else delete photos[key];
    saveStyle({ photos });
  }

  // ---------- pieces ----------
  function tile(i: Item, n: number) {
    const size = sizeOf(i, n);
    const layout = view.layout;
    const label = BOARD_STATE_LABELS[i.state];
    const isNote = !sheetSize(i) && !photoOf(i, photos) && i.cover?.kind !== "video";
    const save = !i.section && !sheetSize(i) && !i.own, named = save || (!!i.own && !!i.title);
    const body = (
      <>
        <div className="bt-media">
          <TileMedia i={i} photos={photos} large={size === "l"} />
          {layout === "collage" && !isNote && named && <span className="bt-shade" />}
          {i.cover?.kind === "video" && !style.photos[i.id] && <span className="bt-video"><Icon name="reels" size={16} /></span>}
          {save && !done(i.state) && <span className="bt-state">{label}</span>}
          {done(i.state) && <Stamp date={triedAt(i)} small={size === "s" || layout === "grid"} />}
          {i.planDate && !done(i.state) && daysUntil(i.planDate) >= 0 && <span className="bt-date"><Icon name="calendar" size={12} /> {countdown(i.planDate)}</span>}
          {layout === "collage" && !isNote && named && <span className="bt-title">{labelOf(i)}</span>}
        </div>
        {layout !== "collage" && named && !(isNote && layout === "pinned") && <span className="bt-caption">{labelOf(i)}</span>}

      </>
    );
    const wide = !!i.section && onlyFolders && folders.length % 2 === 1 && pieces[0].id === i.id && !style.sizes[i.id];
    const cls = `btile sz-${size} ${i.section ? "is-section" : ""} ${sheetSize(i) ? "is-piece" : ""} ${i.own ? "is-own" : ""} ${wide ? "sz-xl" : ""} ${isNote ? "is-note" : ""} ${done(i.state) ? "is-done" : ""} ${dragId === i.id ? "dragging" : ""}`;
    const rot = layout === "pinned" ? ({ "--tilt": `${tilt(i.id)}deg` } as CSSProperties) : undefined;
    if (!arranging) {
      return (
        <button key={i.id} data-pid={i.id} className={cls} style={rot} data-piece={i.piece || i.own ? i.id : undefined} onClick={() => openPiece(i)} aria-label={i.own ? spokenTitle(i) : !save ? `Open ${i.title}` : `${i.title}, ${label}`}>
          {layout === "pinned" && <span className="bt-pin" />}
          {body}
        </button>
      );
    }
    return (
      <div
        key={i.id}
        className={`${cls} arranging`}
        style={rot}
        draggable
        onDragStart={(e) => { setDragId(i.id); e.dataTransfer.effectAllowed = "move"; }}
        onDragEnd={() => setDragId(null)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); if (dragId && dragId !== i.id) move(dragId, allIds.indexOf(i.id)); setDragId(null); }}
      >
        {layout === "pinned" && <span className="bt-pin" />}
        {body}
        <div className="bt-tools">
          <button onClick={() => nudge(i.id, -1)} aria-label="Move earlier"><Icon name="left" size={16} /></button>
          {layout !== "grid" && <button onClick={() => cycleSize(i, n)} aria-label={`Size: ${TILE_SIZE_LABELS[size]}. Change size`}><Icon name="resize" size={15} /><span>{TILE_SIZE_LABELS[size]}</span></button>}
          {save && <button onClick={() => setPicking({ kind: "item", item: i })} aria-label="Change photo"><Icon name="image" size={15} /></button>}
          <button onClick={() => nudge(i.id, 1)} aria-label="Move later"><Icon name="right" size={16} /></button>
          {i.section?.key && i.section.key !== REELS_KEY && <button onClick={() => askDelete(i.section!.key)} aria-label={`Delete ${i.title}`}><Icon name="trash" size={13} /></button>}
        </div>
      </div>
    );
  }

  function cardTile(c: BoardCard) {
    const size: TileSize = style.sizes[c.id] ?? (c.kind === "photo" ? "t" : c.text.length > 60 ? "w" : "s");
    const rot = view.layout === "pinned" ? ({ "--tilt": `${tilt(c.id)}deg` } as CSSProperties) : undefined;
    if (!arranging) {
      return (
        <button key={c.id} data-pid={c.id} className={`btile bcard sz-${size}`} style={rot} onClick={() => setComposing(c)} aria-label={c.text || "Your photo"}>
          {view.layout === "pinned" && <span className="bt-pin" />}
          <CardFace card={c} />
        </button>
      );
    }
    return (
      <div key={c.id} className={`btile bcard sz-${size} arranging`} style={rot}>
        <CardFace card={c} />
        <div className="bt-tools">
          <button onClick={() => nudge(c.id, -1)} aria-label="Move earlier"><Icon name="left" size={16} /></button>
          <button onClick={() => saveStyle({ sizes: { ...style.sizes, [c.id]: TILE_SIZES[(TILE_SIZES.indexOf(size) + 1) % TILE_SIZES.length] } })} aria-label={`Size: ${TILE_SIZE_LABELS[size]}. Change size`}><Icon name="resize" size={15} /><span>{TILE_SIZE_LABELS[size]}</span></button>
          <button onClick={() => nudge(c.id, 1)} aria-label="Move later"><Icon name="right" size={16} /></button>
        </div>
      </div>
    );
  }
  const collageLayout = isCollageLayout(view.layout) ? view.layout : null;
  const looksLayout = view.layout === "vision" || view.layout === "scrapbook" || view.layout === "cover" || !!collageLayout;
  const coverSections = sections.filter(([, xs]) => xs.length > 0).map(([k, xs]) => ({ key: k, label: secLabel(k), count: xs.length, item: xs.find((x) => photoOf(x, style.photos)) ?? xs[0] }));

  const isAlbum = !!collection && albumOn && ALBUMS.some((x) => x.key === collection);
  // Your own album on your Life Board can become one your friends add to.
  const canShare = !board && !!collection && boardsOn && piecesOn && (isAlbum || here.length > 0);
  const { vars, dark } = boardVars(view);

  // Boards that aren't a surface to move around: saved reels, and boards with nothing (or almost nothing) on them yet.
  const free = view.layout === "free";
  const plain = view.layout === "reels" || (pieces.length === 0 && !(free && state === "all" && (arranging || !!board || !!collection))) || (!arranging && !!starter && !board && !collection && items.length < 3 && plan.pieces.length + album.length === 0);
  const planCount = plan.pieces.filter((p) => p.kind !== "board" && (collection ? familyOf(collection).has(p.section) : true)).length;
  const titled = view.layout !== "free" && !collageLayout && view.layout !== "vision" && view.layout !== "cover";
  const SQUARES: Record<TileSize, number> = { s: 1, t: 2, w: 2, l: 4 };
  let photoN = 0;
  const squares = pieces.reduce((n, p) => n + (p.kind === "card" ? 1.5 : SQUARES[sizeOf(p.item, p.item.section || sheetSize(p.item) ? 0 : photoN++)]), 0);
  const body = (
    <>
          {free && !plain && (
            <FreeBoard
              pieces={pieces} photos={photos} free={scopedFree} handle={freeRef} scale={() => canvas.current?.scale() ?? 1}
              title={isOff(TITLE_ID) ? undefined : collection ? secLabel(collection) : title} tagline={collection ? photoCount : board && !sharedAlbum ? style.tagline : tagline}
              arranging={arranging} picked={picked} onPick={setPicked} onChange={arranging ? (next) => { remember(); saveFree(next); } : undefined}
              onOpen={openPiece} onCard={setComposing} onTitle={() => (canRename ? askName() : setCustomizing(true))} badge={badge}
            />
          )}
          {pieces.length > 0 && looksLayout && !arranging && view.layout === "vision" && (
            <VisionLayout pieces={pieces} photos={photos} onOpen={openPiece} onCard={setComposing} badge={badge} title={collection ? secLabel(collection) : title} year={lookYear} />
          )}
          {pieces.length > 0 && looksLayout && !arranging && view.layout === "scrapbook" && (
            <ScrapbookLayout pieces={pieces} photos={photos} onOpen={openPiece} onCard={setComposing} badge={badge} />
          )}
          {pieces.length > 0 && !arranging && collageLayout && (
            <CollageLayout layout={collageLayout} pieces={pieces} photos={photos} shapes={style.shapes ?? {}} overlap={style.overlap ?? 1}
              onOpen={openPiece} onCard={setComposing} badge={badge} title={collection ? secLabel(collection) : title} tagline={collection ? photoCount : tagline} year={lookYear} />
          )}
          {pieces.length > 0 && looksLayout && !arranging && view.layout === "cover" && (
            <CoverLayout
              pieces={pieces} photos={photos} onOpen={openPiece} onCard={setComposing} badge={badge}
              title={collection ? secLabel(collection) : title} tagline={collection ? photoCount : tagline} year={lookYear} coverUrl={heroCover}
              planned={scoped.filter((i) => i.state === "planning").length}
              sections={[]} onSection={(k) => { setCollection(k); setState("all"); }} sectionLabel={secLabel}
            />
          )}
          {pieces.length > 0 && view.layout !== "free" && view.layout !== "reels" && (!looksLayout || arranging) && (
            <div className={`bcanvas layout-${looksLayout ? "grid" : view.layout}`}>
              {(() => { let n = 0; return pieces.map((p) => (p.kind === "item" ? tile(p.item, n++) : cardTile(p.card))); })()}
            </div>
          )}
    </>
  );

  return (
    <div className={`lboard ${tab === "board" ? "on-canvas" : "off-canvas"} theme-${view.theme} font-${view.font} ${dark ? "dark" : ""} ${view.bgColor || view.bgPhoto ? "custom-bg" : ""}`} style={vars}>
      {tab !== "board" && dark && <BarTint bg={view.bgColor || BOARD_THEMES[view.theme].bg} />}
      {/* ---------- the other parts of the page ---------- */}
      {tab !== "board" && (
        <header className="bpage-head">
          <button className="bpage-back" onClick={() => setTab("board")}><Icon name="back" size={16} /> {collection ? secLabel(collection) : title}</button>
          {!board && !collection && (
            <div className="btabs" role="tablist">
              {(Object.keys(TAB_NAMES) as Tab[]).map((id) => (
                <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{TAB_NAMES[id]}</button>
              ))}
            </div>
          )}
        </header>
      )}

      {tab === "design" && <div className="bdesign">{design}</div>}

      {/* ---------- journey (things you've tried) ---------- */}
      {tab === "journey" && (
        <section>
          {moments.some((i) => !reflections.some((r) => r.boardItemId === i.id)) && (
            <div className="jtodo">
              <b>How did these go?</b>
              <div className="row">
                {moments.filter((i) => !reflections.some((r) => r.boardItemId === i.id)).slice(0, 6).map((i) => (
                  <button key={i.id} className="chip" onClick={() => setReflecting(i)}>{i.title}</button>
                ))}
              </div>
            </div>
          )}
          {journey}
        </section>
      )}

      {/* ---------- plan: what's coming up, flow charts, bookings, lists ---------- */}
      {tab === "plan" && (
        <div className="bplan">
          {collection && <h1 className="bplan-title">{secLabel(collection)} plan</h1>}
          {didYouGo.length > 0 && !arranging && (
            <section className="didyougo">
              <h2 className="bh2">How did it go?</h2>
              <div className="dyg-row">
                {didYouGo.map((i) => (
                  <div key={i.id} className="dyg-card">
                    <span className="dyg-photo"><TileMedia i={i} photos={style.photos} /></span>
                    <span className="dyg-body">
                      <small>{niceDay(i.planDate!)}</small>
                      <b>{labelOf(i)}</b>
                      <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                        <button className="btn primary sm" onClick={() => setReflecting(i)}>I went</button>
                        <button className="btn sm" onClick={() => setPlanning(i)}>New night</button>
                        <button className="btn sm ghost" onClick={() => patch(i.id, { planDate: "" })} aria-label={`Didn't happen: ${i.title}`}>Skip</button>
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {upNext.length > 0 && !arranging && (
            <section className="upnext">
              <h2 className="bh2">Up next</h2>
              <div className="upnext-row">
                {upNext.map((i) => (
                  <button key={i.id} className="upnext-card" onClick={() => setEditing(i)}>
                    <TileMedia i={i} photos={style.photos} />
                    <span className="upnext-when">{countdown(i.planDate!)}</span>
                    <span className="upnext-title">{labelOf(i)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {piecesOn && !arranging && collection !== REELS_KEY && (
            <>
              {!collection && <PlansOverview pieces={plan.pieces} labelOf={(k) => (k ? pathLabel(k) : title)} onOpen={(k) => { if (k) { setCollection(k); setState("all"); } }} />}
              {(collection || items.length > 0 || plan.pieces.length > 0) && (
                <Pieces key={collection ?? ""} api={plan} section={collection ?? ""} label={collection ? secLabel(collection) : title} items={[...allItems, ...initialOthers]} sectionItems={scopeItems}
                  photos={style.photos} boards={boards} boardId={current} together={together} onOpenItem={setEditing} />
              )}
            </>
          )}

          {!piecesOn && didYouGo.length === 0 && upNext.length === 0 && <p className="bnone">Nothing planned yet. Open something on your board and pick a night for it.</p>}
        </div>
      )}

      {/* ---------- board: fills the screen, moves in every direction ---------- */}
      {tab === "board" && (
        <div onClickCapture={(e) => { tapped.current = (e.target as Element).closest(".bc-world button"); }}
          onClick={(e) => { if (canRename && !arranging && !free && (e.target as Element).closest(TITLES)) askName(); }} className={`bc-shell ${canRename && !arranging ? "can-rename" : ""} ${plain ? "plain" : ""} ${collection ? "in-section" : ""} ${free ? "is-free" : ""}`}>
          {collection && (
            <button className="bc-back" onClick={stepOut}>
              <Icon name="back" size={16} /> <span>{collection !== REELS_KEY && secConf(collection)?.parent ? pathLabel(secConf(collection)!.parent!) : title}</span>
            </button>
          )}
          {state !== "all" && <button className="bc-filter" onClick={() => setState("all")}>Only {BOARD_STATE_LABELS[state].toLowerCase()} <Icon name="x" size={13} /></button>}
          {arranging && !free && (
            <div className="arrange-tip">
              <Icon name="move" size={16} /> Drag photos to reorder, or use the arrows. Change a tile's size or photo with the buttons on it.
              <button className="btn dark" onClick={() => setArranging(false)}>Done</button>
            </div>
          )}

          {plain ? (
            <div className="bc-plain">
              {(collection || items.length > 0) && <h1 className="bc-name">{collection ? secLabel(collection) : title}</h1>}
          {!collection && (items.length > 0 || style.sections.length > 0 || plan.pieces.length > 0 || album.length > 0) && !arranging && (
            <section>
              <div className="row between" style={{ flexWrap: "nowrap" }}>
                <h2 className="bh2">Sections</h2>
                <button className="chip" onClick={() => openNewSection()}><Icon name="plus" size={12} /> New section</button>
              </div>
              <div className="collections">
                <button className={`coll ${!collection ? "on" : ""}`} onClick={() => setCollection(null)}>
                  <div className={`coll-cover n${Math.min(3, ordered.length) || 1}`}>{ordered.slice(0, 3).map((i) => <TileMedia key={i.id} i={i} photos={style.photos} />)}</div>
                  <b>Everything</b><span>{items.length} saved</span>
                </button>
                {topSections.map(([t]) => {
                  const xs = seenIn(t);
                  const conf = secConf(t);
                  const subs = childrenOf(t).length;
                  return (
                    <button key={t} className={`coll ${collection && pathOf(collection)[0] === t ? "on" : ""}`} onClick={() => { setCollection(collection === t ? null : t); setState("all"); }}>
                      <div className={`coll-cover n${conf?.cover ? 1 : Math.min(3, xs.length) || 1} ${xs.length || conf?.cover ? "" : "empty"}`}>
                        {conf?.cover ? <img className="tm" src={conf.cover} alt="" referrerPolicy="no-referrer" /> : xs.length ? xs.slice(0, 3).map((i) => <TileMedia key={i.id} i={i} photos={style.photos} />) : <span className="coll-empty"><Icon name="plus" size={18} /></span>}
                      </div>
                      <b>{secLabel(t)}</b><span>{plan.pieces.some((p) => familyOf(t).has(p.section)) ? "Plan · " : ""}{subs ? `${subs} ${subs === 1 ? "folder" : "folders"} · ` : ""}{xs.length} saved</span>
                    </button>
                  );
                })}
                {savedReels.length > 0 && (
                  <button className={`coll coll-saved-reels ${collection === REELS_KEY ? "on" : ""}`} onClick={() => setCollection(collection === REELS_KEY ? null : REELS_KEY)}>
                    <div className={`coll-cover n${Math.min(3, savedReels.length)}`}>{savedReels.slice(0, 3).map((i) => <TileMedia key={i.id} i={i} photos={style.photos} />)}<span className="coll-reel-badge"><Icon name="reels" size={14} /></span></div>
                    <b>Saved reels</b><span>{savedReels.length} saved</span>
                  </button>
                )}
                <button className="coll add" onClick={() => openNewSection()}>
                  <div className="coll-cover empty"><span className="coll-empty"><Icon name="plus" size={22} /></span></div>
                  <b>New section</b><span>Career, Food, Travel, Gym...</span>
                </button>
              </div>
            </section>
          )}

          {collection && collection !== REELS_KEY && !arranging && childrenOf(collection).length > 0 && (
            <section className="sub-folders">
              <div className="row between" style={{ flexWrap: "nowrap" }}>
                <h2 className="bh2">{pathOf(collection).length > 1 ? <span className="crumb">{pathLabel(collection)}</span> : <>Inside {secLabel(collection)}</>}</h2>
                {pathOf(collection).length < MAX_SECTION_DEPTH && <button className="chip" onClick={() => openNewSection(undefined, true)}><Icon name="plus" size={12} /> New folder</button>}
              </div>
              <div className="folders">
                {childrenOf(collection).map((k) => {
                  const xs = seenIn(k);
                  const conf = secConf(k);
                  const look = conf?.theme ? themeVars(conf.theme) : undefined;
                  return (
                    <button key={k} className="folder" style={look} onClick={() => { setCollection(k); setState("all"); }}>
                      <span className="folder-tab" />
                      <span className="folder-body">
                        <span className="folder-peek">{conf?.cover ? <img src={conf.cover} alt="" referrerPolicy="no-referrer" /> : xs.slice(0, 3).map((i) => <TileMedia key={i.id} i={i} photos={style.photos} />)}</span>
                        <b>{secLabel(k)}</b><span>{plan.pieces.some((p) => familyOf(k).has(p.section)) ? "Plan · " : ""}{xs.length} saved{childrenOf(k).length ? ` · ${childrenOf(k).length} inside` : ""}</span>
                      </span>
                    </button>
                  );
                })}
                {pathOf(collection).length < MAX_SECTION_DEPTH && (
                  <button className="folder add" onClick={() => openNewSection(undefined, true)}>
                    <span className="folder-tab" />
                    <span className="folder-body"><span className="coll-empty"><Icon name="plus" size={20} /></span><b>New folder</b><span>e.g. {secLabel(collection) === "Travel" ? "Europe, Road trips" : "Ideas, This month"}</span></span>
                  </button>
                )}
              </div>
            </section>
          )}

          {starter && !board && !collection && items.length < 3 && starter}

          {sharedAlbum && !collection && pieces.length === 0 && (
            <div className="bempty">
              <h2>Add the first photos</h2>
              <p>{others.length ? `Everyone in ${board!.name} sees what you add, and can add their own.` : "Invite the people who were there, and everyone adds their own."} Nobody else can see it.</p>
              <div className="row" style={{ justifyContent: "center" }}>
                <button className="btn primary" onClick={() => setAddPhotos("")}>Add photos</button>
                {isOwner && <button className="btn" onClick={() => void openInvite()}>Invite friends</button>}
              </div>
            </div>
          )}
          {board && !sharedAlbum && !collection && items.length === 0 && scopedCards.length === 0 && (
            <div className="bempty">
              <h2>Fill {board.name}</h2>
              <p>Pick saves from your personal board, then add your own words and photos. {board.visibility === "private" ? "Only you can see this board." : "Others see photos, titles and your words, never your notes, dates or Journey."}</p>
              <div className="row" style={{ justifyContent: "center" }}>
                {allItems.length > 0 && <button className="btn primary" onClick={() => setFilling(true)}>Add from my saves</button>}
                <button className="btn" onClick={() => setComposing("new")}>Add words or a photo</button>
              </div>
            </div>
          )}
          {!board && !collection && items.length === 0 && !starter && (
            <div className="bempty">
              <h2>Start your board</h2>
              <p>Save anything that sparks something. A class, a trip, a place to eat, a goal. Your board fills up as you go, and only you see it until you share it.</p>
              <div className="bempty-cards">
                <Link href="/discover" className="bempty-card"><b>Explore ideas</b><span>Hobbies, classes and firsts near you</span></Link>
                <Link href="/events" className="bempty-card"><b>What's on</b><span>Dated events worth planning around</span></Link>
                <button className="bempty-card" onClick={() => setAdding(true)}><b>Add my own</b><span>A dream trip, a goal, anything</span></button>
              </div>
            </div>
          )}

          {collection && collection !== REELS_KEY && pieces.length === 0 && state === "all" && (
            <div className="bempty">
              <h2>{isAlbum ? `Fill ${secLabel(collection)} with your photos` : `Nothing in ${secLabel(collection)} yet`}</h2>
              <p>{isAlbum ? `Add as many as you like at once. ${board ? "You choose whether the others see them." : "Only you can see them, unless you share the album."}` : "Move things in from your board, or find new ideas to save straight into it."}</p>
              <div className="row" style={{ justifyContent: "center" }}>
                {piecesOn && collection === "videos" && <button className="btn primary" onClick={() => setNewPiece("video")}><Icon name="play" size={16} /> Add a video</button>}
                {albumOn && <button className={`btn ${isAlbum ? "primary" : ""}`} onClick={() => setAddPhotos(collection)}>Add photos</button>}
                {canShare && <button className="btn" onClick={() => setSharing({ key: collection!, name: secLabel(collection!), photos: 0 })}>Share with friends</button>}
                {items.length > 0 && <button className={`btn ${isAlbum ? "" : "primary"}`} onClick={() => setFilling(true)}>Add from my board</button>}
                {!isAlbum && <Link href={SECTION_PRESETS.find((x) => x.key === collection)?.hub ?? "/discover"} className="btn">Find ideas</Link>}
              </div>
            </div>
          )}
          {items.length > 0 && scopeItems.length > 0 && pieces.length === 0 && <p className="bnone">Nothing here with that filter yet.</p>}

          {view.layout === "reels" && (collection === REELS_KEY || !collection) && <ReelsBoard items={shown} photos={style.photos} />}

          {view.layout === "reels" && collection && collection !== REELS_KEY && <ReelsBoard items={shown} photos={style.photos} />}

              {view.layout !== "reels" && body}
            </div>
          ) : (
            <Canvas key={`${collection ?? ""}|${view.layout}|${arranging && looksLayout}`} handle={canvas} locked={arranging} spot={`${board?.id ?? ""}|${collection ?? ""}`} arrival={arranging ? null : arrival} onArrived={() => setArrival(null)}
              onLeave={arranging || (!collection && !board) ? undefined : stepBack}
              onDeep={arranging ? undefined : (id, el) => { const i = folders.find((x) => (x.section!.key || x.id) === id); if (i) { tapped.current = el; openPiece(i); } }} name={collection ? secLabel(collection) : title}
              wide={free ? freeWidth(scopedFree) : undefined} layout={arranging && looksLayout ? "grid" : view.layout} pieces={collageLayout ? intoSpreads(pieces).length * 7 : pieces.length} squares={squares} blocks={onlyFolders && view.layout === "collage" ? folders.length + (folders.length % 2) : undefined}>
              {titled ? <header className="bc-title" data-pid={TITLE_ID}><h1>{collection ? secLabel(collection) : title}</h1>{!collection && <p>{tagline}</p>}</header> : <h1 className="sr-only">{collection ? secLabel(collection) : title}</h1>}
              {body}
            </Canvas>
          )}
          {free && !plain && pieces.length === 0 && <div className="fb-empty"><b>Your board is empty</b><p>{arranging ? "Tap Add for a shape, your own words, a photo or a section. Then drag it wherever you like." : "Open Customize to add shapes, words, photos and sections."}</p></div>}
          {arranging && free && (() => { const p = pickedPiece(); return (
            <ArrangeBar picked={p} palette={palette} canUndo={past.length > 0} onAdd={() => setSheet("add")} onColours={() => setColouring(true)} onUndo={undo} onDone={doneArranging} onUnpick={() => setPicked(null)}
              onEdit={() => editPicked(p!)} onFront={() => layer(p!.id, true)} onBack={() => layer(p!.id, false)} onCopy={() => copyCard(p!.card!)} onRemove={() => takeOff(p!.id)}
              onTape={() => adjust(p!.id, { t: p!.pos.t === 1 ? undefined : 1 })}
              onShape={(k) => {
                const h = p!.pos.h ?? p!.pos.w * 1.25;
                adjust(p!.id, { ...(p!.card?.kind === "shape" ? {} : { s: k }), ...(SQUARE_SHAPES.includes(k) ? { h: p!.pos.w } : { h }) });
                if (p!.card?.kind === "shape") saveStyle({ cards: style.cards.map((c) => (c.id === p!.id ? { ...c, shape: k } : c)) });
              }}
              onColour={(v) => {
                if (!p!.card || p!.card.kind === "photo") return adjust(p!.id, { b: v ?? undefined });
                remember();
                if (v) saveStyle({ cards: style.cards.map((c) => (c.id === p!.id ? { ...c, color: v } : c)) });
              }} />
          ); })()}
          {!arranging && !tools && (
            <div className="bc-two">
              {sharedAlbum && pieces.length > 0 && <button className="bc-open strong" onClick={() => setAddPhotos(collection ?? "")}><Icon name="plus" size={16} /> Add photos</button>}
              {canShare && here.length > 0 && <button className="bc-open strong" onClick={() => setSharing({ key: collection!, name: secLabel(collection!), photos: here.length })}><Icon name="adduser" size={16} /> Share album</button>}
              <button className="bc-open" aria-expanded={false} onClick={() => setTools(true)}><Icon name="brush" size={16} /> Customize</button>
            </div>
          )}
          {!arranging && tools && (
            <nav className="bc-bar" aria-label="Board tools">
              {collection !== REELS_KEY && <button className="main" onClick={() => setSheet("add")}><Icon name="plus" size={20} /><span>Add</span></button>}
              {collection !== REELS_KEY && <button onClick={() => setTab("plan")}><Icon name="flow" size={20} /><span>Plan</span>{planCount > 0 && <i className="bc-count" aria-label={`${planCount} in your plan`}>{planCount}</i>}</button>}
              {collection !== REELS_KEY && <button onClick={() => (collection ? setSectionModal("edit") : setCustomizing(true))}><Icon name="brush" size={20} /><span>Style</span></button>}
              {!plain && (free || pieces.length > 0) && <button onClick={moveFreely}><Icon name="move" size={20} /><span>Arrange</span></button>}
              <button onClick={() => setSheet("more")}><Icon name="dots" size={20} /><span>More</span></button>
              <button className="shut" onClick={() => setTools(false)} aria-label="Close tools"><Icon name="x" size={16} /></button>
            </nav>
          )}
        </div>
      )}

      {/* ---------- add ---------- */}
      {sheet === "add" && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-label="Add to this board" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>Add to {collection ? secLabel(collection) : board ? board.name : "your board"}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setSheet(null)}><Icon name="x" size={18} /></button>
            </div>
            {free && (
              <>
                <h3 className="ps-head">A shape</h3>
                <div className="fb-shapes">
                  {(Object.keys(BOARD_SHAPES) as ShapeId[]).filter((k) => k !== "polaroid").map((k) => <button key={k} onClick={() => addShape(k)}><span className={`sp-ico sh-${k}`} />{BOARD_SHAPES[k]}</button>)}
                </div>
              </>
            )}
            {takenOff.length > 0 && (
              <>
                <h3 className="ps-head">Put back on the board</h3>
                <div className="pills ps-wrap">{takenOff.slice(0, 60).map((x) => <button key={x.id} className="pill" onClick={() => putBack(x.id)}><Icon name="plus" size={12} /> {x.name}</button>)}</div>
              </>
            )}
            {piecesOn && (
              <>
                <h3 className="ps-head">To plan with</h3>
                <div className="ps-kinds short">
                  {(Object.keys(PIECE_KINDS) as PieceKind[]).filter((k) => k !== "board").map((k) => (
                    <button key={k} onClick={() => { setSheet(null); setNewPiece(k); }}><span><Icon name={PIECE_KINDS[k].icon} size={18} /></span><b>{PIECE_KINDS[k].label}</b><small>{PIECE_KINDS[k].hint}</small></button>
                  ))}
                  <button onClick={() => { setSheet(null); setNewPiece("video"); }}><span><Icon name="play" size={18} /></span><b>Video</b><small>From YouTube, TikTok or Instagram</small></button>
                </div>
                <h3 className="ps-head">To fill it with</h3>
              </>
            )}
            <div className="ps-kinds">
              {albumOn && <button onClick={() => { setSheet(null); setAddPhotos(collection ?? ""); }}><span><Icon name="image" size={18} /></span><b>{sharedAlbum ? "Photos" : "My photos"}</b><small>{sharedAlbum ? "Add a batch at once, for everyone in it" : together ? "Add a batch at once" : "Add a batch at once, private to you"}</small></button>}
              {albumOn && !board && boardsOn && <button onClick={() => { setSheet(null); setSharing(canShare ? { key: collection!, name: secLabel(collection!), photos: here.length } : "new"); }}><span><Icon name="people" size={18} /></span><b>{canShare ? "Share this album" : "A shared album"}</b><small>Friends add their photos too</small></button>}
              {here.some((p) => p.mine) && <Link href={`/stories/new?album=${encodeURIComponent(collection ?? "")}`}><span><Icon name="stack" size={18} /></span><b>Make a story</b><small>A collage or template with these photos</small></Link>}
              {albumOn && (!collection || pathOf(collection).length < MAX_SECTION_DEPTH) && <button onClick={() => { setSheet(null); openNewSection(undefined, !!collection); }}><span><Icon name="stack" size={18} /></span><b>A photo album</b><small>Memories, a trip, progress photos</small></button>}
              {(!collection || pathOf(collection).length < MAX_SECTION_DEPTH) && <button onClick={() => { setSheet(null); openNewSection(undefined, !!collection); }}><span><Icon name="board" size={18} /></span><b>A board inside this one</b><small>{collection ? "Its own photo, opens its own board" : "Career, Travel, Gym or your own, behind one photo"}</small></button>}
              {(board || collection) && <button onClick={() => { setSheet(null); setFilling(true); }}><span><Icon name="bookmark" size={18} /></span><b>Something I saved</b><small>Bring in saves from your {collection ? "board" : "personal board"}</small></button>}
              {!board && <button onClick={() => { setSheet(null); setDraft((d) => ({ ...d, theme: collection ? secLabel(collection) : d.theme })); setAdding(true); }}><span><Icon name="spark" size={18} /></span><b>My own idea</b><small>A goal, a dream trip, anything</small></button>}
              <button onClick={() => { setSheet(null); setComposing("new"); }}><span><Icon name="image" size={18} /></span><b>Words, photo or shape</b><small>A quote, a cut-out, a sticker</small></button>
              <Link href={(collection && SECTION_PRESETS.find((x) => x.key === collection)?.hub) || "/discover"}><span><Icon name="search" size={18} /></span><b>Find something new</b><small>Ideas and places near you</small></Link>
            </div>
          </div>
        </div>
      )}

      {newPiece && (
        <PieceSheet
          kind={newPiece === "video" ? "link" : newPiece} video={newPiece === "video"} section={collection ?? ""} together={together} items={[...allItems, ...initialOthers].filter((i) => !i.addedBy)} sectionItems={scopeItems} photos={style.photos}
          boards={boards.filter((b) => b.id !== current)} inspo={collection ? scopeItems.filter((i) => !i.addedBy && photoOf(i, style.photos)).slice(0, 4).map((i) => i.id) : []}
          onClose={() => setNewPiece(null)}
          onSave={async (kind, data, shared) => {
            const p = await plan.add(kind, collection ?? "", data, shared);
            setNewPiece(null);
            setTools(false);
            setState("all");
            setShowing(p.id);
          }}
          onRemove={async () => {}}
          makeBoard={async (n) => (await call<{ id: string }>("/api/boards", { name: n })).id}
        />
      )}

      {/* ---------- your own photos ---------- */}
      {addPhotos !== null && (
        <AddPhotos section={addPhotos} name={addPhotos ? secLabel(addPhotos) : board ? board.name : "your board"} boardId={current} together={together} album={sharedAlbum ? inIt || "the people you invite" : null}
          onAdded={(p) => { setAlbum((xs) => sortPhotos([p, ...xs])); setState("all"); setTools(false); }} onClose={() => setAddPhotos(null)} />
      )}
      {seen && (
        <PhotoView photo={seen} all={album.filter((p) => p.section === seen.section)} together={together} album={sharedAlbum} owner={!!board && isOwner}
          places={[{ key: "", name: board ? board.name : "The board itself" }, ...sections.map(([k]) => ({ key: k, name: pathLabel(k) }))]}
          onGo={setOpenPhoto} onChange={(p) => setAlbum((xs) => sortPhotos(xs.map((x) => (x.id === p.id ? p : x))))}
          onRemove={(id) => { setOpenPhoto(null); setAlbum((xs) => xs.filter((x) => x.id !== id)); }} onClose={() => setOpenPhoto(null)} />
      )}
      {sharing && <ShareAlbum from={sharing === "new" ? null : sharing} at={sharing === "new" && collection !== REELS_KEY ? collection ?? "" : ""} onClose={() => setSharing(null)} />}
      {comparing && pair && <CompareView photos={here.filter((p) => p.mine)} first={pair} onClose={() => setComparing(false)} />}

      {/* ---------- a plan piece, opened from the board ---------- */}
      {viewed && (
        <div className="modal-back" onClick={() => setViewing(null)}>
          <div className={`modal plan-view ${viewed.kind === "flow" ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={pieceTitle(viewed)} onClick={(e) => e.stopPropagation()} style={vars}>
            <div className="row between" style={{ flexWrap: "nowrap", marginBottom: 12 }}>
              <h2 className="bh2" style={{ margin: 0 }}>{viewed.kind === "link" && isVideo(viewed.data.url) ? "Video" : PIECE_KINDS[viewed.kind].label}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setViewing(null)}><Icon name="x" size={18} /></button>
            </div>
            <Pieces api={plan} only={viewed.id} section={viewed.section} label="" items={[...allItems, ...initialOthers]} sectionItems={scopeItems}
              photos={style.photos} boards={boards} boardId={current} together={together} onOpenItem={(i) => { setViewing(null); setEditing(i); }} />
            <label className="tick" style={{ marginTop: 14 }}><input type="checkbox" checked={!style.off.includes(viewed.id)} onChange={(e) => saveStyle({ off: e.target.checked ? style.off.filter((x) => x !== viewed.id) : [...style.off, viewed.id] })} /> <span>Show this on the board. {viewed.shared ? "Friends editing it see it too." : "Only you see it there."}</span></label>
          </div>
        </div>
      )}

      {/* ---------- more ---------- */}
      {sheet === "more" && (
        <div className="modal-back" onClick={() => setSheet(null)}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-label="More" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>{collection ? secLabel(collection) : title}{canRename && <> <button className="icon-btn isheet-rename" aria-label="Rename" onClick={askName}><Icon name="edit" size={16} /></button></>}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setSheet(null)}><Icon name="x" size={18} /></button>
            </div>
            <p className="muted small" style={{ margin: "2px 0 0" }}>{sharedAlbum ? tagline : <>{scoped.length} saved, {counts.planning} planning, {triedCount} tried. {board ? (isOwner ? (vis === "private" && invited ? "You and the people you picked" : VIS_LABEL[vis]) : `${board.owner?.name.split(" ")[0]}'s board, you can add to it`) : VIS_LABEL[mainVis]}.</>}</p>
            {items.length > 0 && view.layout !== "reels" && (
              <div className="field"><label>Show</label>
                <div className="pills ps-wrap">
                  <button className={`pill ${state === "all" ? "on" : ""}`} onClick={() => { setState("all"); setSheet(null); }}>Everything</button>
                  {BOARD_STATES.map((x) => counts[x] > 0 && <button key={x} className={`pill ${state === x ? "on" : ""}`} onClick={() => { setState(x); setSheet(null); }}>{BOARD_STATE_LABELS[x]} {counts[x]}</button>)}
                </div>
              </div>
            )}
            {collection !== REELS_KEY && folderKeys.length > 0 && (
              <label className="tick"><input type="checkbox" checked={style.showAll} onChange={(e) => saveStyle({ showAll: e.target.checked })} /> Also show the saves inside each section here</label>
            )}
            {!plain && !free && pieces.length > 1 && <button className="btn" style={{ justifySelf: "start" }} onClick={() => { setSheet(null); setArranging(true); }}><Icon name="grid" size={16} /> Change the order and sizes</button>}
            {isOwner && !collection && (
              <div className="row">
                <button className="btn" onClick={() => { setSheet(null); setWho(true); }}><Icon name={visIcon(vis, invited)} size={16} /> Who can see it</button>
                {board && <button className="btn" onClick={() => { setSheet(null); void openInvite(); }}><Icon name="plus" size={16} /> Invite friends</button>}
              </div>
            )}
            {!board && (
              <div className="ps-kinds">
                <button onClick={() => { setSheet(null); setTab("journey"); }}><span><Icon name="journey" size={18} /></span><b>Journey</b><small>Everything you've tried, with your photos</small></button>
                <button onClick={() => { setSheet(null); setTab("design"); }}><span><Icon name="star" size={18} /></span><b>Design your life</b><small>Vision, goals and roadmaps</small></button>
              </div>
            )}
            {share && !board && items.length > 0 && !collection && share}
            {collection && collection !== REELS_KEY && <button className="btn block bdel" onClick={() => askDelete(collection)}><Icon name="trash" size={16} /> Delete {secLabel(collection)}</button>}
            {!collection && board && isOwner && !(board.editors ?? []).length && (
              <div className="bfold">
                <b>{sharedAlbum ? "Make it private again" : "Make it part of my Life Board"}</b>
                <span>{sharedAlbum ? "It becomes one of your own albums on your Life Board, and only you see it." : "It becomes a photo on your main board that you zoom into. Its saves, words, plans and look move with it."}</span>
                {deleteError && <span className="error">{deleteError}</span>}
                <button className="btn primary" disabled={busyDelete} onClick={foldIn}>{busyDelete ? "Moving..." : "Move it in"}</button>
              </div>
            )}
            {!collection && board && isOwner && <button className="btn block bdel" onClick={() => askDelete(null)}><Icon name="trash" size={16} /> Delete this board</button>}
            {!collection && board && !isOwner && <button className="btn block bdel" onClick={() => removeEditor(null)}>Leave this {sharedAlbum ? "album" : "board"}</button>}
          </div>
        </div>
      )}

      {/* ---------- delete a board ---------- */}
      {deleting && (() => {
        const k = deleting.key, inside = k ? familyOf(k) : null;
        const own = k ? items.filter((x) => inside!.has(x.theme) && !x.addedBy) : [];
        const saves = k ? countIn(k).length : 0, boardsInside = inside ? inside.size - 1 : 0;
        const plans = k ? plan.pieces.filter((x) => x.mine && inside!.has(x.section)).length : 0;
        const pics = k ? album.filter((x) => x.mine && inside!.has(x.section)).length : 0;
        const up = k && secConf(k)?.parent ? secLabel(secConf(k)!.parent!) : board ? board.name : "your Life Board";
        const name = k ? secLabel(k) : board?.name ?? "";
        const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
        const also = [own.length && some(own.length, "save"), pics && some(pics, "photo"), plans && some(plans, "plan item"), boardsInside && `${some(boardsInside, "board")} inside it`].filter(Boolean).join(", ");
        return (
          <div className="modal-back" onClick={() => !busyDelete && setDeleting(null)}>
            <div className="modal stack" role="alertdialog" aria-modal="true" aria-label={`Delete ${name}`} onClick={(e) => e.stopPropagation()}>
              <h2 style={{ margin: 0 }}>Delete {name}?</h2>
              {k ? (
                <p className="muted" style={{ margin: 0 }}>{saves || plans || pics || boardsInside ? `What you saved and planned in it can stay. It moves to ${up}${boardsInside ? ", and so do the boards inside" : ""}.` : "There's nothing saved in it."}</p>
              ) : (
                <p className="muted" style={{ margin: 0 }}>Your saves and plans stay on your Life Board. The look, and any words and photos you added only here, are gone for good.{(board?.editors?.length ?? 0) > 0 ? ` ${some(board!.editors!.length, "friend")} will lose it too.` : ""}</p>
              )}
              {deleteError && <p className="error small">{deleteError}</p>}
              <button className="btn primary block" disabled={busyDelete} onClick={() => (k ? deleteSection(k, false) : deleteThisBoard())}>{busyDelete ? "Deleting..." : k && (saves || plans || pics || boardsInside) ? "Delete board, keep what's in it" : "Delete board"}</button>
              {/* Only on your own Life Board: elsewhere the saves belong to it, so they're never deleted from another board. */}
              {k && !board && also && <button className="btn block bdel" disabled={busyDelete} onClick={() => deleteSection(k, true)}>Delete everything in it too ({also})</button>}
              {k && !board && own.length + pics > 0 && <p className="muted small center" style={{ margin: 0 }}>Deleting everything can't be undone. {own.length > 0 && "It also comes off any other board you put it on. "}Your Journey stays.</p>}
              <button className="btn block" disabled={busyDelete} onClick={() => setDeleting(null)}>Cancel</button>
            </div>
          </div>
        );
      })()}

      {/* ---------- colours while arranging ---------- */}
      {colouring && (
        <div className="modal-back clear" onClick={() => setColouring(false)}>
          <div className="modal stack customize" role="dialog" aria-modal="true" aria-label="Colours" onClick={(e) => e.stopPropagation()}>
            <Colours look={view} onChange={recolour} same={collection ? sameColours : undefined} />
            <button className="btn primary block" onClick={() => setColouring(false)}>Done</button>
          </div>
        </div>
      )}
      {askFree && (
        <div className="modal-back" onClick={() => setAskFree(false)}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-label="Arrange" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: 0 }}>You've arranged this board before</h2>
            <div className="ps-kinds">
              <button onClick={() => goFree(scopedFree)}><span><Icon name="back" size={18} /></span><b>Go back to that one</b><small>Everything where you left it</small></button>
              <button onClick={freeHere}><span><Icon name="move" size={18} /></span><b>Start from this one</b><small>Replaces your earlier arrangement</small></button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- customize ---------- */}
      {customizing && (
        <div className="modal-back" onClick={() => setCustomizing(false)}>
          <div className="modal stack customize" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>Make it yours</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setCustomizing(false)}><Icon name="x" size={18} /></button>
            </div>
            <div className="field">
              <label>Pick a look</label>
              <div className="look-opts">
                {(Object.keys(BOARD_LOOKS) as BoardLookId[]).map((k) => (
                  <button key={k} className={`look-opt look-${k} ${lookOf(style) === k ? "on" : ""}`} aria-pressed={lookOf(style) === k}
                    onClick={() => saveStyle({ theme: BOARD_LOOKS[k].theme, layout: BOARD_LOOKS[k].layout, font: BOARD_LOOKS[k].font, bgColor: null, bgPhoto: null })}>
                    <span className="look-art"><i /><i /><i /><i /><i /></span>
                    <b>{BOARD_LOOKS[k].label}</b><span>{BOARD_LOOKS[k].hint}</span>
                  </button>
                ))}
              </div>
            </div>
            {!collection && tab === "board" && (
              <div className="field">
                <label>Or design it yourself</label>
                <div className="ps-kinds">
                  <button onClick={moveFreely}><span><Icon name="move" size={18} /></span><b>Move things around</b><small>Drag, resize, turn and layer what's here</small></button>
                  <button onClick={startBlank}><span><Icon name="plus" size={18} /></span><b>Start from scratch</b><small>A clear board. Nothing is deleted</small></button>
                </div>
              </div>
            )}
            {board && (
              <div className="field">
                <label>Made together</label>
                <div className="editors">
                  {board.owner && <span className="editor-chip"><b>{board.role === "editor" ? board.owner.name : "You"}</b> made it</span>}
                  {board.role === "editor" && <span className="editor-chip"><b>You</b> can edit</span>}
                  {(board.editors ?? []).filter((e) => e.id !== me).map((e) => (
                    <span key={e.id} className="editor-chip">
                      <b>{e.name}</b> can edit
                      {isOwner && <button aria-label={`Remove ${e.name}`} onClick={() => removeEditor(e)}><Icon name="x" size={12} /></button>}
                    </span>
                  ))}
                </div>
                {isOwner && <button className="btn" style={{ marginTop: 8 }} onClick={openInvite}><Icon name="people" size={16} /> Invite friends to add to it</button>}
                <p className="muted small" style={{ margin: "6px 0 0" }}>Everyone editing can add their own saves, words and photos, and change the look. Each person's notes and dates stay private to them.</p>
              </div>
            )}
            {isOwner && (
              <div className="field">
                <label>Who can see it</label>
                <button className="btn" onClick={() => { setCustomizing(false); setWho(true); }}><Icon name={visIcon(vis, invited)} size={16} /> {visName(vis, invited)} <span className="who-change">Change</span></button>
              </div>
            )}
            <div className="field" hidden={!isOwner}><label>Board name</label><button className="btn" onClick={() => { setCustomizing(false); askName(); }}><Icon name="edit" size={16} /> {title} <span className="who-change">Change</span></button></div>
            <div className="field"><label>Tagline</label><input defaultValue={style.tagline} placeholder={tagline} maxLength={140} onBlur={(e) => saveStyle({ tagline: e.target.value })} /></div>
            <div className="field">
              <label>Cover</label>
              <div className="row">
                <button className="btn" onClick={() => setPicking({ kind: "cover" })}><Icon name="image" size={16} /> Choose a cover photo</button>
                {(style.coverId || style.photos.__cover) && <button className="btn" onClick={() => { setPhoto("__cover", null); saveStyle({ coverId: null }); }}>Use a collage of my board</button>}
              </div>
            </div>
            <Colours look={style} onChange={recolour} />
            <div className="field">
              <label>Layout</label>
              <div className="layout-opts">
                {(Object.keys(BOARD_LAYOUTS) as BoardLayoutId[]).map((l) => (
                  <button key={l} className={`layout-opt ${style.layout === l ? "on" : ""}`} onClick={() => (l === "free" && view.layout !== "free" ? (plain ? startBlank() : moveFreely()) : saveStyle({ layout: l }))} aria-pressed={style.layout === l}>
                    <span className={`layout-icon li-${l}`}><i /><i /><i /><i /></span>
                    <b>{BOARD_LAYOUTS[l].label}</b><span>{BOARD_LAYOUTS[l].hint}</span>
                  </button>
                ))}
              </div>
            </div>
            {isCollageLayout(style.layout) && (
              <div className="field">
                <label>How much it piles up</label>
                <div className="pills">
                  {([0, 1, 2] as OverlapLevel[]).map((v) => (
                    <button key={v} className={`pill ${(style.overlap ?? 1) === v ? "on" : ""}`} aria-pressed={(style.overlap ?? 1) === v} onClick={() => saveStyle({ overlap: v })}>{OVERLAP_LEVELS[v]}</button>
                  ))}
                </div>
                <p className="muted small" style={{ margin: "6px 0 0" }}>Tap any photo to cut it into a circle, arch, burst, polaroid and more.</p>
              </div>
            )}
            <div className="field">
              <label>Background photo</label>
              <div className="row">
                <button className="btn" onClick={() => setPicking({ kind: "bg" })}><Icon name="image" size={16} /> {style.bgPhoto ? "Change photo" : "Use a photo"}</button>
                {style.bgPhoto && <button className="btn" onClick={() => saveStyle({ bgPhoto: null })}>Remove photo</button>}
              </div>
            </div>
            <div className="field">
              <label>Title font</label>
              <div className="font-opts">
                {(Object.keys(BOARD_FONTS) as BoardFontId[]).map((f) => (
                  <button key={f} className={`font-opt ${style.font === f ? "on" : ""}`} style={{ fontFamily: BOARD_FONTS[f].family }} onClick={() => saveStyle({ font: f })} aria-pressed={style.font === f}>
                    <b>Aa</b><span>{BOARD_FONTS[f].label}</span>
                  </button>
                ))}
              </div>
            </div>
            {!styleSaved && <p className="muted small">Your look is saved on this device for now.</p>}
            <button className="btn primary block" onClick={() => setCustomizing(false)}>Done</button>
            {board && isOwner && <button className="btn block" style={{ color: "var(--bad)", background: "transparent" }} onClick={() => askDelete(null)}>Delete this board</button>}
            {board && !isOwner && <button className="btn block" style={{ color: "var(--bad)", background: "transparent" }} onClick={() => removeEditor(null)}>Leave this {sharedAlbum ? "album" : "board"}</button>}
          </div>
        </div>
      )}

      {/* ---------- rename ---------- */}
      {renaming && canRename && (
        <RenameBoard name={collection ? secLabel(collection) : board ? board.name : style.title} usual={collection || board ? undefined : usualTitle} what={sharedAlbum && !collection ? "album" : "board"} max={collection ? 40 : 60}
          onSave={rename} onClose={() => setRenaming(false)} />
      )}

      {/* ---------- who can see it ---------- */}
      {who && isOwner && (
        <WhoSees board={board ? { ...board, editors: board.editors ?? [] } : null} main={mainVis} saves={Math.min(items.filter((i) => !takenOffBoard(style.off, i.id)).length, board ? Infinity : 120)} username={username}
          album={sharedAlbum} shown={{ look: !!style.look, plans: !!style.plans }} askLook={askLook} plansOn={plan.pieces.filter((p) => p.mine && (SHOWN_PIECES as readonly string[]).includes(p.kind) && !takenOffBoard(style.off, p.id)).length} onSave={saveVisibility} onInvite={() => void openInvite()} onClose={() => setWho(false)} />
      )}

      {/* ---------- invite friends to edit ---------- */}
      {invite && board && (
        <div className="modal-back" onClick={() => setInvite(null)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>{sharedAlbum ? "Who's in this album?" : "Invite friends to add to it"}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setInvite(null)}><Icon name="x" size={18} /></button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>{sharedAlbum ? `Friends you add see every photo in "${board.name}" and can add their own. Only you can add or remove people.` : `Friends you add can put their own saves, words and photos on "${board.name}" and change its look. Only you can rename it, delete it or change who sees it.`}</p>
            {others.length > 0 && <p className="small" style={{ margin: 0 }}><b>In it now:</b> you, {inIt}</p>}
            {invite.length === 0 ? (
              <p className="muted small">{(board.editors?.length ?? 0) > 0 ? "All your friends are already on it." : <>No friends to invite yet. Friends are people you follow who follow you back. Once you are, invite them here from Customize.</>} <Link href="/friends" className="btn" style={{ display: "flex", width: "fit-content", marginTop: 12 }}><Icon name="people" size={16} /> Find or invite friends</Link></p>
            ) : (
              <div className="invite-list">
                {invite.map((p) => (
                  <div key={p.id} className="invite-row">
                    <span className="invite-av">{p.name.slice(0, 1).toUpperCase()}</span>
                    <span className="invite-name"><b>{p.name}</b>{p.username && <small>@{p.username}</small>}</span>
                    <button className="btn primary" onClick={() => addEditor(p)}>Invite</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---------- a friend's save on a shared board ---------- */}
      {editing && editing.addedBy && (
        <div className="modal-back" onClick={() => setEditing(null)}>
          <div className="modal isheet" onClick={(e) => e.stopPropagation()}>
            <div className="isheet-media">
              <TileMedia i={editing} photos={style.photos} large controls />
              <button className="isheet-close icon-btn" aria-label="Close" onClick={() => setEditing(null)}><Icon name="x" size={18} /></button>
            </div>
            <div className="isheet-body stack">
              <div>
                <div className="muted small">Added by {editing.addedBy}</div>
                <h2 style={{ margin: "2px 0 0" }}>{editing.title}</h2>
              </div>
              <div className="row" style={{ flexWrap: "nowrap" }}>
                {editing.cover && <Link href={editing.cover.href} className="btn dark" style={{ flex: 1 }}>{editing.cover.kind === "video" ? "Watch the video" : "View the post"}</Link>}
                {editing.activityId && <Link prefetch={false} href={`/activity/${editing.activityId}`} className={`btn ${editing.cover ? "" : "dark"}`} style={{ flex: 1 }}>Open the idea</Link>}
              </div>
              <div className="row isheet-tools">
                <button className="btn" onClick={() => setPicking({ kind: "item", item: editing })}><Icon name="image" size={16} /> Change photo here</button>
                {board && <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={() => { toggleMember(board.id, editing.id, false); setEditing(null); }}>Take off this board</button>}
              </div>
              {nameField(editing)}
              {collageLayout && shapePicker(editing)}
              <p className="muted small" style={{ margin: 0 }}>Their notes and dates stay private to them. Taking it off this board doesn't remove their save.</p>
            </div>
          </div>
        </div>
      )}

      {/* ---------- item sheet ---------- */}
      {editing && !editing.addedBy && (
        <div className="modal-back" onClick={() => setEditing(null)}>
          <div className="modal isheet" onClick={(e) => e.stopPropagation()}>
            <div className="isheet-media">
              <TileMedia i={editing} photos={style.photos} large controls />
              {done(editing.state) && <Stamp date={triedAt(editing)} />}
              <button className="isheet-close icon-btn" aria-label="Close" onClick={() => setEditing(null)}><Icon name="x" size={18} /></button>
            </div>
            <div className="isheet-body stack">
              <div>
                <div className="muted small">{themeLabel(editing.theme)}</div>
                {naming === null ? (
                  <h2 style={{ margin: "2px 0 0" }}>{editing.title} <button className="icon-btn isheet-rename" aria-label="Change the name" onClick={() => setNaming(editing.title)}><Icon name="edit" size={16} /></button></h2>
                ) : (
                  <form className="isheet-name" onSubmit={(e) => { e.preventDefault(); if (naming.trim()) patch(editing.id, { title: naming }, "Name saved").then((ok) => ok && setNaming(null)); }}>
                    <input aria-label="Name" value={naming} maxLength={120} autoFocus onChange={(e) => setNaming(e.target.value)} />
                    <button className="btn primary sm" disabled={!naming.trim()}>Save</button>
                    <button type="button" className="btn sm" onClick={() => setNaming(null)}>Cancel</button>
                  </form>
                )}
              </div>
              <div className="state-steps" role="group" aria-label="Where you are with this">
                {STEPS.map((s, n) => {
                  const at = editing.state === "ongoing" ? 3 : STEPS.indexOf(editing.state);
                  return (
                    <button key={s} className={`step ${n <= at ? "on" : ""} ${n === at ? "cur" : ""}`} onClick={() => (s === "tried" && !done(editing.state) ? (setReflecting(editing), setEditing(null)) : patch(editing.id, { state: s }))}>
                      <i />{BOARD_STATE_LABELS[s]}
                    </button>
                  );
                })}
              </div>
              {done(editing.state) && (
                <label className="tick">
                  <input type="checkbox" checked={editing.state === "ongoing"} onChange={(e) => patch(editing.id, { state: e.target.checked ? "ongoing" : "tried" })} />
                  I'm still doing this (ongoing)
                </label>
              )}
              <div className="row" style={{ flexWrap: "nowrap" }}>
                {editing.cover && <Link href={editing.cover.href} className="btn dark" style={{ flex: 1 }}>{editing.cover.kind === "video" ? "Watch the video" : "View the post"}</Link>}
                {editing.activityId && <Link prefetch={false} href={`/activity/${editing.activityId}`} className={`btn ${editing.cover ? "" : "dark"}`} style={{ flex: 1 }}>Open the idea</Link>}
                {!openHref(editing) && !done(editing.state) && <button className="btn primary" style={{ flex: 1 }} onClick={() => { setReflecting(editing); setEditing(null); }}>I tried it</button>}
              </div>
              {!done(editing.state) && (
                <button className="btn lime block planit-cta" onClick={() => { setPlanning(editing); setEditing(null); }}>
                  <Icon name="calendar" size={16} /> {editing.planDate && daysUntil(editing.planDate) >= 0 ? `Planned for ${niceDay(editing.planDate)} · Change` : "Make it happen: pick a night, invite a friend"}
                </button>
              )}
              {editing.activity?.howToBegin && editing.activity.howToBegin.length > 0 && !done(editing.state) && (
                <div className="why-box"><b>Next steps:</b> {editing.activity.howToBegin.join(" → ")}</div>
              )}
              <div className="row isheet-tools">
                <button className="btn" onClick={() => setPicking({ kind: "item", item: editing })}><Icon name="image" size={16} /> Change photo</button>
                <button className="btn" onClick={() => { saveStyle({ coverId: editing.id }); setPhoto("__cover", null); }} disabled={style.coverId === editing.id}>
                  {style.coverId === editing.id ? "Board cover" : "Make board cover"}
                </button>
              </div>
              {nameField(editing)}
              {collageLayout && shapePicker(editing)}
              <div className="field"><label htmlFor="is-sec">Section</label>
                <select id="is-sec" value={editing.theme} onChange={(e) => (e.target.value === "__new" ? openNewSection(editing.id) : patch(editing.id, { theme: e.target.value }))}>
                  {[...new Set([...sections.map(([k]) => k), editing.theme])].sort((a, b) => pathLabel(a).localeCompare(pathLabel(b))).map((k) => <option key={k} value={k}>{pathLabel(k)}</option>)}
                  <option value="__new">+ New section…</option>
                </select>
              </div>
              {boardsOn && boards.length > 0 && (
                <div className="field">
                  <label>On your boards</label>
                  <div className="pills">
                    {boards.map((b) => {
                      const on = b.itemIds.includes(editing.id);
                      return (
                        <button key={b.id} className={`pill ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggleMember(b.id, editing.id, !on)}>
                          {on && <Icon name="check" size={12} />} {b.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {placing ? (
                <div className="isheet-place">
                  <PlaceField value={placing} onChange={setPlacing} note={<><Icon name="lock" size={13} /> Only you can see this, even when you share your board.</>} />
                  <div className="row">
                    <button className="btn primary sm" disabled={!placing.name.trim() && !placing.address.trim()} onClick={() => patch(editing.id, { place: placing }, "Place saved").then((ok) => ok && setPlacing(null))}>Save place</button>
                    {editing.place && <button className="btn sm" onClick={() => patch(editing.id, { place: null }, "Place removed").then((ok) => ok && setPlacing(null))}>Remove</button>}
                    <button className="btn sm" onClick={() => setPlacing(null)}>Cancel</button>
                  </div>
                </div>
              ) : editing.place ? (
                <div className="isheet-where">
                  <Icon name="pin" size={18} />
                  <span><b>{editing.place.name || addressLine(editing.place)}</b>{editing.place.name && addressLine(editing.place) && <span className="muted small">{addressLine(editing.place)}</span>}</span>
                  <a className="btn sm" href={placeMap(editing.place)} target="_blank" rel="noopener noreferrer">Map</a>
                  <button className="btn sm" onClick={() => setPlacing({ ...NO_PLACE, ...editing.place })}>Edit</button>
                </div>
              ) : placesOn ? (
                <button className="btn block isheet-addplace" onClick={() => setPlacing(NO_PLACE)}><Icon name="pin" size={16} /> {editing.activity?.address ? "Going somewhere else for it? Add your own place" : "Add a place or address"}</button>
              ) : null}
              <div className="field"><label htmlFor="is-notes">Notes</label><textarea id="is-notes" key={`n${editing.id}`} defaultValue={editing.notes} onBlur={(e) => e.target.value !== editing.notes && patch(editing.id, { notes: e.target.value }, "Notes saved")} placeholder="Who to go with, what to bring, questions to ask…" /></div>
              <div className="field"><label htmlFor="is-links">Links (one per line)</label><textarea id="is-links" key={`l${editing.id}`} style={{ minHeight: 60 }} defaultValue={editing.links.join("\n")} onBlur={(e) => e.target.value !== editing.links.join("\n") && patch(editing.id, { links: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) }, "Links saved")} placeholder="A menu, tickets, a video" /></div>
              <div className="row">
                {!done(editing.state) && openHref(editing) && <button className="btn primary" onClick={() => { setReflecting(editing); setEditing(null); }}>I tried it</button>}
                {board
                  ? <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={() => { toggleMember(board.id, editing.id, false); setEditing(null); }}>Take off this board</button>
                  : <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={() => remove(editing.id)}>Remove from board</button>}
              </div>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="toast toast-row" role="status">
          <span className="ellipsis">{toast.text}</span>
          {toast.undo && <button onClick={toast.undo}>Undo</button>}
        </div>
      )}
      <datalist id="board-collections">{sections.map(([t]) => <option key={t} value={secLabel(t)} />)}</datalist>

      {/* ---------- add ---------- */}
      {adding && (
        <div className="modal-back" onClick={() => setAdding(false)}>
          <div className="modal stack" onClick={(e) => e.stopPropagation()}>
            <h2>Add to your board</h2>
            <p className="muted small">Anything at all: a dream trip, a goal, dinner at a friend's.</p>
            <button className="add-photo" onClick={() => setPicking({ kind: "draft" })} style={draft.photo ? { backgroundImage: `url("${draft.photo}")` } : undefined}>
              {!draft.photo && <><Icon name="image" size={22} /><span>Add a photo</span></>}
            </button>
            <div className="field"><label htmlFor="ad-t">What is it?</label><input id="ad-t" maxLength={120} placeholder="e.g. See the northern lights" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></div>
            <div className="field"><label htmlFor="ad-s">Section (optional)</label><input id="ad-s" list="board-collections" maxLength={40} placeholder="Pick one or type your own" value={draft.theme} onChange={(e) => setDraft({ ...draft, theme: e.target.value })} /></div>
            {more ? (
              <>
                {placesOn && <PlaceField label="Where (optional)" value={draft.place} onChange={(place) => setDraft({ ...draft, place })} note={<><Icon name="lock" size={13} /> Only you can see the place, even when you share your board.</>} />}
                <div className="field"><label htmlFor="ad-d">When (optional)</label><input id="ad-d" type="date" min={cityToday()} value={draft.planDate} onChange={(e) => setDraft({ ...draft, planDate: e.target.value })} /></div>
                <div className="field"><label htmlFor="ad-l">Link (optional)</label><input id="ad-l" inputMode="url" placeholder="A menu, tickets, a video" value={draft.link} onChange={(e) => setDraft({ ...draft, link: e.target.value })} /></div>
                <div className="field"><label htmlFor="ad-n">Notes (optional)</label><textarea id="ad-n" placeholder="Who to go with, what to bring" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></div>
              </>
            ) : (
              <button className="btn block" onClick={() => setMore(true)}><Icon name="plus" size={16} /> {placesOn ? "Add a place, date, link or notes" : "Add a date, link or notes"}</button>
            )}
            <div className="row"><button className="btn primary" onClick={addCustom} disabled={!draft.title.trim()}>Add to board</button><button className="btn" onClick={() => setAdding(false)}>Cancel</button></div>
          </div>
        </div>
      )}

      {/* ---------- new section ---------- */}
      {sectionModal === "new" && (
        <div className="modal-back" onClick={() => setSectionModal(null)}>
          <div className="modal stack customize" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>{newSec.parent ? `New folder in ${secLabel(newSec.parent)}` : "New section"}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setSectionModal(null)}><Icon name="x" size={18} /></button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>{newSec.parent ? "A folder inside this section, with its own look. Its saves also show in the section it sits in." : "Give a part of your life its own board. Ready-made sections fill up with what you've already saved there."}</p>
            {albumOn && <b className="ps-head">Photo albums</b>}
            {albumOn && (
              <div className="sec-presets">
                {ALBUMS.filter((x) => !style.sections.some((y) => y.key === x.key)).map((x) => (
                  <button key={x.key} className={`sec-preset ${newSec.key === x.key ? "on" : ""}`} aria-pressed={newSec.key === x.key} onClick={() => setNewSec({ ...newSec, key: x.key, name: x.name, layout: x.layout })}>
                    <b>{x.name}</b><span>{x.hint}</span>
                  </button>
                ))}
              </div>
            )}
            {albumOn && !newSec.parent && <b className="ps-head">Parts of your life</b>}
            <div className="sec-presets" hidden={!!newSec.parent}>
              {SECTION_PRESETS.filter((x) => !style.sections.some((y) => y.key === x.key)).map((x) => {
                const n = items.filter((i) => i.theme === x.key).length;
                return (
                  <button key={x.key} className={`sec-preset ${newSec.key === x.key ? "on" : ""}`} onClick={() => setNewSec({ ...newSec, key: x.key, name: x.name, layout: ALBUMS.some((a) => a.key === newSec.key) ? null : newSec.layout })}>
                    <b>{x.name}</b><span>{n ? `${n} already saved` : "Start fresh"}</span>
                  </button>
                );
              })}
            </div>
            <div className="field"><label>{newSec.parent ? "Name" : "Or name your own"}</label>
              <input value={newSec.name} maxLength={40} placeholder="e.g. Summer 2027, Date ideas, Get strong" onChange={(e) => setNewSec({ ...newSec, name: e.target.value, key: [...SECTION_PRESETS, ...ALBUMS].find((x) => x.name === e.target.value)?.key ?? "" })} />
            </div>
            <div className="field">
              <label>Its look</label>
              <div className="theme-swatches">
                <button className={`swatch ${!newSec.theme ? "on" : ""}`} style={themeVars(style.theme)} onClick={() => setNewSec({ ...newSec, theme: null })}><span className="swatch-chip"><i /><i /></span>Same as board</button>
                {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((t) => (
                  <button key={t} className={`swatch ${newSec.theme === t ? "on" : ""}`} style={themeVars(t)} onClick={() => setNewSec({ ...newSec, theme: t })}><span className="swatch-chip"><i /><i /></span>{BOARD_THEMES[t].label}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Layout</label>
              <div className="pills">
                <button className={`pill ${!newSec.layout ? "on" : ""}`} onClick={() => setNewSec({ ...newSec, layout: null })}>Same as board</button>
                {(Object.keys(BOARD_LAYOUTS) as BoardLayoutId[]).map((l) => <button key={l} className={`pill ${newSec.layout === l ? "on" : ""}`} onClick={() => setNewSec({ ...newSec, layout: l })}>{BOARD_LAYOUTS[l].label}</button>)}
              </div>
            </div>
            <button className="btn primary block" disabled={!newSec.name.trim()} onClick={createSection}>{newSec.parent ? "Create folder" : "Create section"}</button>
          </div>
        </div>
      )}

      {/* ---------- design this section ---------- */}
      {sectionModal === "edit" && collection && collection !== REELS_KEY && (
        <div className="modal-back" onClick={() => setSectionModal(null)}>
          <div className="modal stack customize" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>Design {pathLabel(collection)}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setSectionModal(null)}><Icon name="x" size={18} /></button>
            </div>
            <div className="field"><label>Name</label><input defaultValue={secLabel(collection)} maxLength={40} onBlur={(e) => e.target.value.trim() && updateSection({ name: e.target.value.trim() })} /></div>
            <div className="field">
              <label>Cover</label>
              <div className="row">
                <button className="btn" onClick={() => setPicking({ kind: "section" })}><Icon name="image" size={16} /> Choose a cover photo</button>
                {sec?.cover && <button className="btn" onClick={() => updateSection({ cover: null })}>Use the usual photo</button>}
              </div>
            </div>
            <Colours look={view} onChange={recolour} same={sameColours} />
            <div className="field">
              <label>Layout</label>
              <div className="layout-opts">
                {(Object.keys(BOARD_LAYOUTS) as BoardLayoutId[]).map((l) => (
                  <button key={l} className={`layout-opt ${view.layout === l ? "on" : ""}`} onClick={() => (l === "free" && view.layout !== "free" ? (plain ? startBlank() : moveFreely()) : updateSection({ layout: l }))} aria-pressed={view.layout === l}>
                    <span className={`layout-icon li-${l}`}><i /><i /><i /><i /></span>
                    <b>{BOARD_LAYOUTS[l].label}</b><span>{BOARD_LAYOUTS[l].hint}</span>
                  </button>
                ))}
              </div>
            </div>
            {isCollageLayout(view.layout) && (
              <div className="field">
                <label>How much it piles up</label>
                <div className="pills">
                  <button className={`pill ${sec?.overlap == null ? "on" : ""}`} onClick={() => updateSection({ overlap: null })}>Same as board</button>
                  {([0, 1, 2] as OverlapLevel[]).map((v) => (
                    <button key={v} className={`pill ${sec?.overlap === v ? "on" : ""}`} onClick={() => updateSection({ overlap: v })}>{OVERLAP_LEVELS[v]}</button>
                  ))}
                </div>
              </div>
            )}
            <div className="field">
              <label>Title font</label>
              <div className="pills">
                <button className={`pill ${!sec?.font ? "on" : ""}`} onClick={() => updateSection({ font: null })}>Same as board</button>
                {(Object.keys(BOARD_FONTS) as BoardFontId[]).map((f) => (
                  <button key={f} className={`pill ${sec?.font === f ? "on" : ""}`} style={{ fontFamily: BOARD_FONTS[f].family }} onClick={() => updateSection({ font: f })}>{BOARD_FONTS[f].label}</button>
                ))}
              </div>
            </div>
            <div className="field">
              <label>Sits inside</label>
              <select value={sec?.parent ?? ""} onChange={(e) => updateSection({ parent: e.target.value || null })}>
                <option value="">The top of the board (its own section)</option>
                {style.sections.filter((x) => !familyOf(collection).has(x.key) && pathOf(x.key).length < MAX_SECTION_DEPTH).map((x) => (
                  <option key={x.key} value={x.key}>{pathLabel(x.key)}</option>
                ))}
              </select>
            </div>
            <div className="row">
              <button className="btn primary" onClick={() => setSectionModal(null)}>Done</button>
              <button className="btn" style={{ marginLeft: "auto", color: "var(--bad)", background: "transparent" }} onClick={() => askDelete(collection)}>
                Delete this board
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- add from my board ---------- */}
      {filling && collection && collection !== REELS_KEY && (
        <div className="modal-back" onClick={() => setFilling(false)}>
          <div className="modal stack picker" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>Add to {secLabel(collection)}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setFilling(false)}><Icon name="x" size={18} /></button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>Tap your saved ideas and posts to move them into this section. Tap again to send them back.</p>
            <div className="fill-grid">
              {ordered.map((i) => {
                const inIt = i.theme === collection;
                return (
                  <button key={i.id} className={`fill-tile ${inIt ? "on" : ""}`} onClick={() => patch(i.id, { theme: inIt ? (i.activity?.category ?? "my ideas") === collection ? "my ideas" : i.activity?.category ?? "my ideas" : collection })} aria-pressed={inIt}>
                    <TileMedia i={i} photos={style.photos} />
                    <span className="fill-check">{inIt && <Icon name="check" size={16} />}</span>
                    <span className="fill-title">{i.title}<em>{secLabel(i.theme)}</em></span>
                  </button>
                );
              })}
            </div>
            <button className="btn primary block" onClick={() => setFilling(false)}>Done</button>
          </div>
        </div>
      )}

      {/* ---------- add saves to another board ---------- */}
      {filling && board && !collection && (
        <div className="modal-back" onClick={() => setFilling(false)}>
          <div className="modal stack picker" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>Add to {board.name}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setFilling(false)}><Icon name="x" size={18} /></button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>Tap anything you've saved to put it on this board. It stays on your personal board too.</p>
            <div className="fill-grid">
              {arrange(allItems, []).map((i) => {
                const inIt = board.itemIds.includes(i.id);
                return (
                  <button key={i.id} className={`fill-tile ${inIt ? "on" : ""}`} onClick={() => toggleMember(board.id, i.id, !inIt)} aria-pressed={inIt}>
                    <TileMedia i={i} photos={style.photos} />
                    <span className="fill-check">{inIt && <Icon name="check" size={16} />}</span>
                    <span className="fill-title">{i.title}<em>{themeLabel(i.theme)}</em></span>
                  </button>
                );
              })}
            </div>
            <button className="btn primary block" onClick={() => setFilling(false)}>Done</button>
          </div>
        </div>
      )}

      {composing && (
        <CardComposer
          initial={composing === "new" ? null : composing}
          section={collection && collection !== REELS_KEY ? collection : null}
          sections={sections.map(([k]) => ({ key: k, label: secLabel(k) }))}
          uploads={uploads}
          onSave={saveCard}
          onDelete={deleteCard}
          onClose={() => setComposing(null)}
        />
      )}

      {/* ---------- photo picker ---------- */}
      {picking && (
        <PhotoPicker
          title={picking.kind === "cover" || picking.kind === "section" ? "Choose a cover" : picking.kind === "bg" ? "Background photo" : picking.kind === "draft" ? "Pick a photo" : `Photo for "${picking.item.title}"`}
          suggested={picking.kind === "section" ? [...new Set(scopeItems.map((i) => photoOf(i, style.photos, true)).filter((u): u is string => !!u))].slice(0, 12) : picking.kind === "cover" || picking.kind === "bg" ? boardPhotos : []}
          category={picking.kind === "item" ? picking.item.activity?.category ?? picking.item.theme : picking.kind === "section" ? collection ?? undefined : undefined}
          uploads={uploads}
          onClose={() => setPicking(null)}
          onClear={picking.kind === "item" && style.photos[picking.item.id] ? () => { setPhoto(picking.item.id, null); setPicking(null); } : undefined}
          onPick={(url) => {
            if (picking.kind === "cover") { setPhoto("__cover", url); saveStyle({ coverId: null }); }
            else if (picking.kind === "bg") saveStyle({ bgPhoto: url });
            else if (picking.kind === "section") updateSection({ cover: url });
            else if (picking.kind === "draft") setDraft((d) => ({ ...d, photo: url }));
            else setPhoto(picking.item.id, url);
            setPicking(null);
          }}
        />
      )}

      {/* ---------- make it happen ---------- */}
      {planning && (
        <PlanIt
          item={planning}
          onClose={() => setPlanning(null)}
          onPlanned={async (date) => { if (!(await patch(planning.id, { planDate: date, state: date ? "planning" : "curious" }))) throw new Error("That didn't save. Try again."); }}
        />
      )}

      {/* ---------- tried it ---------- */}
      {reflecting && (
        <div className="modal-back" onClick={() => setReflecting(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>How did “{reflecting.title}” go?</h2>
            <p className="muted small">Only you can see this. It goes on your Journey and helps us suggest better things next time.</p>
            <ReflectionForm
              boardItemId={reflecting.id}
              photosOn={uploads}
              onDone={(rid) => {
                setLastReflection(rid ?? null);
                const it = reflecting;
                const at = new Date().toISOString();
                setItems((xs) => xs.map((x) => (x.id === it.id ? { ...x, state: x.state === "ongoing" ? "ongoing" : "tried", updatedAt: at } : x)));
                call<Reflection[]>("/api/reflections", undefined, "GET").then(setReflections).catch(() => {});
                setReflecting(null);
                setCelebrate({ ...it, state: "tried", updatedAt: at });
              }}
            />
          </div>
        </div>
      )}

      {celebrate && (
        <div className="modal-back" onClick={() => setCelebrate(null)}>
          <div className="celebrate" onClick={(e) => e.stopPropagation()}>
            <div className="celebrate-photo">
              <TileMedia i={celebrate} photos={style.photos} large />
              <Stamp date={celebrate.updatedAt} />
            </div>
            <div className="celebrate-body">
              <span className="muted small">A new first</span>
              <h2>{celebrate.title}</h2>
              <p className="muted">Added to your Journey. {triedCount > 1 ? `That's ${triedCount} things you've tried.` : "Your first of many."}</p>
              {uploads && lastReflection && (
                <label className={`btn lime block ${photoBusy ? "disabled" : ""}`} style={{ cursor: "pointer" }}>
                  <Icon name="image" size={16} /> {photoBusy ? "Adding your photo..." : "Add your own photo from it"}
                  <input type="file" accept="image/*" hidden onChange={(e) => addOwnPhoto(celebrate, e.target.files)} />
                </label>
              )}
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <button className="btn primary" style={{ flex: 1 }} onClick={() => { window.location.href = "/board?tab=journey"; }}>See my Journey</button>
                <button className="btn" style={{ flex: 1 }} onClick={() => setCelebrate(null)}>Back to board</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
