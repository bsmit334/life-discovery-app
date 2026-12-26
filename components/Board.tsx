"use client";
import { useGo } from "@/components/going";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call, uploadFile } from "@/lib/client";
import { helperHref } from "@/lib/helper/kinds";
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
import { BOARD_ID, SQUARE_SHAPES, TITLE_ID, boardWidth, freeScope, freeWidth, type Area } from "@/lib/freeBoard";
import ReelsBoard from "./board/ReelsBoard";
import CardComposer from "./board/CardComposer";
import { NoteField, NoteMark, NoteSheet } from "./board/PhotoNote";
import type { PhotoNote } from "@/lib/photoNoteKinds";
import { CardFace, heardCard, CoverLayout, ScrapbookLayout, VisionLayout, type Piece } from "./board/Looks";
import { CollageLayout, intoSpreads } from "./board/Collage";
import Pieces, { PlansOverview } from "./board/Pieces";
import { usePieces } from "./board/usePieces";
import PieceSheet from "./board/PieceSheet";
import { AddPhotos, CompareView, PhotoView, photoDate } from "./board/Album";
import { sortPhotos } from "@/lib/albums";
import { cityToday } from "@/lib/dates";
import { albums, comparesPhotos, photoDay, photoSrc, thenAndNow, type AlbumPhoto } from "@/lib/albums";
import { pieceTitle } from "./board/PlanFace";
import { isVideo, PIECE_KINDS, type Piece as PlanPiece, type PieceKind } from "@/lib/boardPieces";
import PlanIt, { niceDay } from "./board/PlanIt";
import { isOff as takenOffBoard } from "@/lib/boardTheme";
import { isFolder as folds, lookIn, photoShown, placesIn, SHOWN_PIECES } from "@/lib/boardView";
import ShareAlbum from "./board/ShareAlbum";
import CustomizePanel, { PiecePanel, lookPatch, type PanelTab } from "./board/CustomizePanel";
import JournalBook from "./board/JournalBook";
import { JournalFace } from "./board/PlanFace";
import type { DidThis, JournalPeek } from "@/lib/journalKinds";
import dynamic from "next/dynamic";
import { isBook } from "@/lib/bookKinds";
import type { WorkoutLog } from "@/lib/workoutKinds";
import RenameBoard, { useAskRename } from "./board/RenameBoard";
import ShareBoard from "./board/ShareBoard";
import { useBoardChanged } from "./board/BoardAccess";
import { useSavePhotos } from "./board/useSavePhotos";
import { savablePhotos, type Placed } from "@/lib/savePhotos";
import WhoSees, { type Shown, useAskInvite, useWhoSees, visIcon } from "./board/WhoSees";
import { boardVars, canvasLook, flipped, rowsOf, themeVars } from "./board/vars";
import Swatches, { Swatch } from "./board/Swatches";
import { labelOf, ownSize, TileMedia, photoOf, themeLabel, openHref, fmtDate, countdown, daysUntil, tilt, type Item, sheetSize, spokenTitle, heardTitle } from "./board/media";
import { LABEL_MAX, shortName } from "@/lib/shortName";
import type { JourneyPhoto } from "@/lib/journey";
import { BOARD_STATES, BOARD_STATE_LABELS, CATEGORY_LABELS, type BoardItem, type BoardState, type Reflection } from "@/lib/types";
import {
  BOARD_FONTS, newCardId, BOARD_LAYOUTS, MAX_CARDS, USUAL_TAGLINE, MAX_SECTION_DEPTH, BOARD_SHAPES, isCollageLayout, type ShapeId, BOARD_THEMES, REELS_KEY, SECTION_PRESETS, TILE_SIZES, sectionKey, TILE_SIZE_LABELS, arrange, weave, autoSize, cleanStyle, sectionTileId, popsOf, isRowCard, nameOnPhoto, sizesCount, tileSquares,
  type BoardCard, type BoardFontId, type BoardLayoutId, type BoardSection, type BoardStyle, type BoardThemeId, type TileSize,
} from "@/lib/boardTheme";
import { SECTION_PHOTOS, sectionPhoto } from "@/lib/photos";

// Workout plans, cookbooks and lists bring their own screens, so they only load when one is opened.
const WorkoutBook = dynamic(() => import("./board/books/WorkoutBook"), { ssr: false });
const CookbookBook = dynamic(() => import("./board/books/CookbookBook"), { ssr: false });
const SavePhotos = dynamic(() => import("./board/SavePhotos"), { ssr: false });
const CollectionBook = dynamic(() => import("./board/books/CollectionBook"), { ssr: false });
/** Opens as a book of its own, and moves up instead of being deleted with the board around it. */
const keeps = (k?: string) => k === "journal" || (!!k && isBook(k));

/** The then-and-now tile's place on the board. */
const PAIR_ID = "then-and-now";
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
type Picking = { kind: "item"; item: Item } | { kind: "cover" } | { kind: "draft" } | { kind: "bg" } | { kind: "section"; key?: string } | null;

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
  placesOn = false, helper = false,
  initial, name, style: savedStyle, styleSaved, reflections: initialReflections, journeyPhotos = {}, uploads, design, journey, starter, share, shareToken, askShare, askSave, initialTab = "board",
  boards: initialBoards = [], current = null, boardsOn = false, personalVisibility = "private", username = "", others: initialOthers = [], me = "", pieces: initialPieces = [], piecesOn = false, album: initialAlbum = [], photoNotes = {}, albumOn = false, initialSection = null, askInvite = false, askDesign = false, askWho = false, askPics = false, askLook = false, journals = null, did = [], askJournal = null, trained: initialTrained = null, askBook = null,
}: {
  /** The AI helper is there for this person (lib/helper). */
  helper?: boolean;
  /** What each of your journals shows on the board. null until they're switched on. */
  journals?: Record<string, JournalPeek> | null;
  /** What you tried or planned, by day, to write about. */
  did?: DidThis[];
  /** The journal to open first: its id, or "open" for whichever you have (or a new one). */
  askJournal?: string | null;
  /** The workouts you did lately, for the plans' tiles. null until workout plans, cookbooks and lists are switched on. */
  trained?: WorkoutLog[] | null;
  /** The one to open first: its id, or a kind ("workout") for whichever you have (or a new one). */
  askBook?: string | null;
  /** Plan pieces (flow charts, bookings, links...) you can see on this board. Off until their table exists. */
  pieces?: PlanPiece[];
  /** Whether a save can carry a place of its own yet. */
  placesOn?: boolean;
  piecesOn?: boolean;
  /** Notes on single photos, by the id of the piece. */
  photoNotes?: Record<string, PhotoNote>;
  /** Your own photos on this board, and whether adding them is switched on. */
  album?: AlbumPhoto[];
  albumOn?: boolean;
  /** A new couple or friends board opens on inviting the others. */
  askInvite?: boolean;
  /** Opens on who can see it (from your profile). */
  askWho?: boolean;
  /** ...with the way you designed it already picked. */
  askLook?: boolean;
  /** ...to show your own photos too. */
  askPics?: boolean;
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
  /** Shown with sharing: start a board with friends. */
  share?: ReactNode;
  /** Your Life Board's public link, if it's on. */
  shareToken?: string;
  /** Opened to share it (from search). */
  askShare?: boolean;
  /** Opened to save photos from it (from search). */
  askSave?: boolean;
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
  const visit = useGo();
  const [allItems, setItems] = useState(initial);
  const [boards, setBoards] = useState(initialBoards);
  const board = current ? boards.find((b) => b.id === current) ?? null : null;
  const items = board ? [...allItems, ...initialOthers].filter((i) => board.itemIds.includes(i.id)) : allItems;
  const isOwner = !board || board.role !== "editor";
  const [mainVis, setMainVis] = useState(personalVisibility);
  const [who, setWho] = useState(askWho);
  const [posting, setPosting] = useState(!!askShare);
  /** Saving photos to your phone or computer: the list to pick from, with one of them maybe picked already. */
  const [keeping, setKeeping] = useState<{ first?: string } | null>(askSave ? {} : null);
  const saveOne = useSavePhotos();
  useWhoSees(() => setWho(true));
  // Another board was changed from its name in the row above.
  useBoardChanged((c) => {
    if (!c.id) { if (c.visibility) setMainVis(c.visibility); return; }
    setBoards((xs) => xs.map((x) => (x.id === c.id ? { ...x, ...(c.name ? { name: c.name } : {}), ...(c.visibility ? { visibility: c.visibility } : {}), ...(c.editors ? { editors: c.editors } : {}) } : x)));
  });
  const vis = board ? board.visibility : mainVis;
  const invited = board?.editors?.length ?? 0;
  const together = !!board && (board.role === "editor" || (board.editors?.length ?? 0) > 0);
  const [invite, setInvite] = useState<BoardPerson[] | null>(null);
  /** Starting a shared album: from one of your own, or an empty one. */
  const [sharing, setSharing] = useState<{ key: string; name: string; photos: number; noted?: boolean } | "new" | null>(null);
  const [composing, setComposing] = useState<BoardCard | "new" | null>(null);
  const [boardSettings, setBoardSettings] = useState(false);
  /** The kind of plan piece you're making, the one you have open, and the one to move the board to. */
  const [newPiece, setNewPiece] = useState<PieceKind | "video" | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  /** What the tiles of your journals and workout plans show, and the journal, plan, cookbook or list that's open. */
  const [peeks, setPeeks] = useState(journals ?? {});
  const [trained, setTrained] = useState(initialTrained);
  const [book, setBook] = useState<string | null>(null);
  const [showing, setShowing] = useState<string | null>(null);
  /** Your own photos: all of them on this board, the section you're adding to, and the one (or the comparison) you have open. */
  const [album, setAlbum] = useState(initialAlbum);
  const [addPhotos, setAddPhotos] = useState<string | null>(null);
  const [openPhoto, setOpenPhoto] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [style, setStyle] = useState(savedStyle);
  /** Kept apart from the look, so changing or undoing the look never touches them. */
  const [notes, setNotes] = useState(photoNotes);
  const [noting, setNoting] = useState<string | null>(null);
  const [reflections, setReflections] = useState(initialReflections);
  const [tab, openTab] = useState<Tab>(initialTab);
  /** Customizing: which part of the look is open, and the one piece being changed (either can be open alone). */
  const [panel, setPanel] = useState<PanelTab | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [wording, setWording] = useState<"tagline" | { id: string } | null>(null);
  const hold = useRef<{ t: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const held = useRef(false);
  const [sheet, setSheet] = useState<"add" | "more" | null>(null);
  /** The add sheet shows four choices until you ask for the rest. */
  const [addAll, setAddAll] = useState(false);
  useEffect(() => { if (sheet !== "add") setAddAll(false); }, [sheet]);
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
    setPanel(null);
    setFocus(null);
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
      setBook(q.get("journal") ?? q.get("book"));
      openTab(t in TAB_NAMES ? (t as Tab) : "board");
      setState("all");
      setArranging(false);
      setPanel(null);
      setFocus(null);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  const [sectionModal, setSectionModal] = useState<"new" | null>(null);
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
  useEffect(() => { if (saveOne.note || saveOne.error) setToast({ text: saveOne.error || saveOne.note }); }, [saveOne.note, saveOne.error]);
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
  const tagline = sharedAlbum ? [album.length ? `${album.length} ${album.length === 1 ? "photo" : "photos"}` : "", inIt ? `You, ${inIt}`.replace(/^You, ([^,]*)$/, others.length === 1 ? "You and $1" : "You, $1") : "Just you so far"].filter(Boolean).join(" · ") : style.tagline || USUAL_TAGLINE;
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
  function sectionsWith(p: Partial<BoardSection>, key = collection): BoardSection[] {
    if (!key || key === REELS_KEY) return style.sections;
    const cur = secConf(key) ?? { key, name: secLabel(key), theme: null, layout: null, cover: null };
    const next = { ...cur, ...p };
    return style.sections.some((x) => x.key === key) ? style.sections.map((x) => (x.key === key ? next : x)) : [...style.sections, next];
  }
  const updateSection = (p: Partial<BoardSection>) => saveStyle({ sections: sectionsWith(p) });
  // Deleting a board inside this one. Its saves either stay (moved out onto the board above) or go with it.
  function askDelete(key: string | null) {
    setSheet(null);
    setSectionModal(null);
    closePanel();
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
        // Journals, workout plans, cookbooks and lists hold a lot of work, so each only goes when you delete it itself.
        for (const p of minePieces) if (keeps(p.kind)) plan.change(p.id, { section: up ?? "" }); else await plan.remove(p.id);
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
      piece: { of, ...(of.kind === "journal" ? { peek: peeks[of.id], follow: view.paperColor ?? undefined } : isBook(of.kind) ? { trained, follow: view.paperColor ?? undefined } : {}), photo: of.kind === "flow" ? firstPhoto([...allItems, ...initialOthers].filter((i) => of.data.saves.includes(i.id)).sort((x, y) => of.data.saves.indexOf(x.id) - of.data.saves.indexOf(y.id))) : null },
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
  // ---------- notes on photos ----------
  // A save of yours already carries a note only you can read. On a board you share, its photo gets one everyone on it can read instead.
  const mayNote = (i: Item) => !i.section && !sheetSize(i);
  const ownNote = (i: Item) => !i.own && !i.addedBy && !together && !notes[i.id];
  const noteOn = (i: Item): PhotoNote | null => (ownNote(i) ? (i.notes ? { text: i.notes } : null) : notes[i.id] ?? null);
  const allSee = `Everyone ${sharedAlbum ? "in this album" : "who edits this board"} can see this. Nobody else can.`, onlyYou = "Only you can see this, even when you share your board.";
  const noteWho = (i: Item) => (together && (!i.own || ("shared" in i.own && i.own.shared)) ? allSee : onlyYou);
  async function saveNote(id: string, text: string) {
    try {
      const { note } = await call<{ note: PhotoNote | null }>("/api/board/notes", { boardId: current, id, text });
      setNotes(({ [id]: _, ...rest }) => (note ? { ...rest, [id]: note } : rest));
    } catch (e) {
      setToast({ text: (e as Error).message });
      throw e;
    }
  }
  const noteField = (i: Item, focus = false) => (ownNote(i)
    ? <NoteField key={`own${i.id}`} note={noteOn(i)} who={onlyYou} max={2000} focus={focus} placeholder="Who to go with, what to bring, anything to remember" onSave={async (notes) => { if (!(await patch(i.id, { notes }))) throw new Error("Not saved"); }} />
    : <NoteField key={i.id} note={noteOn(i)} who={noteWho(i)} focus={focus} onSave={(t) => saveNote(i.id, t)} />);
  const photos = { ...style.photos, ...secPhotos };
  const pieces: Piece[] = weave<Piece>(
    onBoard.map((i): Piece => ({ kind: "item", id: i.id, item: { ...i, ...(style.labels[i.id] ? { label: style.labels[i.id] } : {}), noted: mayNote(i) && !!noteOn(i)?.text.trim() } })),
    scopedCards.filter((c) => !isOff(c.id)).map((c): Piece => ({ kind: "card", id: c.id, card: c, noted: c.kind === "photo" && !!notes[c.id] })),
    style.order,
  );
  // What you can save from here: everyone's photos on this board, or in the section that's open, wherever they sit.
  const inScope = (k: string | null) => !collection || (!!k && !!scopeKeys?.has(k));
  const placed: Placed[] = [
    ...style.cards.filter((c) => c.kind === "photo" && inScope(c.section) && !isOff(c.id)).map((c) => ({ id: c.id, url: c.photo, name: c.text })),
    ...scopeItems.filter((i) => !isOff(i.id)).map((i) => ({ id: i.id, url: photoOf(i, style.photos, true), name: labelOf({ ...i, label: style.labels[i.id] }) })),
    ...style.sections.filter((x) => inScope(x.key)).map((x) => ({ id: sectionTileId(x.key), url: x.cover, name: x.name })),
    ...(collection ? [] : [{ id: "__cover", url: style.photos.__cover, name: title }, { id: "__bg", url: style.bgPhoto, name: title }]),
  ];
  const canKeep = savablePhotos(album.filter((p) => inScope(p.section) && !isOff(p.id)), placed, [{ id: me, name }, ...(board?.owner ? [board.owner] : []), ...(board?.editors ?? [])], me);
  const everyTile = [...sections.map(([k]) => sectionTileId(k)), sectionTileId(REELS_KEY), ...linkTiles.map((x) => x.id), ...plan.pieces.map((x) => x.id), PAIR_ID, ...album.map((x) => x.id)].map((id) => ({ id }));
  const allIds = weave<{ id: string }>([...everyTile, ...ordered], style.cards, style.order).map((x) => x.id);
  // Your own photos that others see, or could.
  const myShown = sharedAlbum ? 0 : album.filter((p) => p.mine && photoShown(style, p)).length;
  // Post a picture of the whole board in other apps. Not for albums or a friend's board.
  const mayShare = isOwner && !board?.album && (items.length > 0 || style.cards.length > 0 || (!!style.pics && myShown > 0));
  const seenBy = !sharedAlbum && style.pics && vis !== "private" ? (vis === "public" ? "everyone" : "your friends") : "";
  const seen = openPhoto ? album.find((p) => p.id === openPhoto) : undefined;
  const myJournals = plan.pieces.flatMap((p) => (p.kind === "journal" && p.mine ? [p] : []));
  const reading = book ? myJournals.find((p) => p.id === book) : undefined;
  const opened = book && trained ? plan.pieces.find((p) => p.id === book && isBook(p.kind)) : undefined;
  // An open journal or book has its own address, so the phone's back button closes it instead of leaving the board.
  // Screens inside a book add their own steps on top (see useScreens).
  function openBook(id: string, kind: "journal" | "book" = myJournals.some((p) => p.id === id) ? "journal" : "book") {
    setViewing(null);
    setBook(id);
    const u = new URL(window.location.href);
    u.searchParams.set(kind, id);
    window.history.pushState({ book: true }, "", u);
  }
  function closeBook() {
    setBook(null);
    if (window.history.state?.book) return window.history.go(-1 - (window.history.state.depth ?? 0));
    const u = new URL(window.location.href);
    u.searchParams.delete("journal");
    u.searchParams.delete("book");
    window.history.replaceState(null, "", u);
  }
  useEffect(() => {
    if (!askJournal || !journals) return;
    const first = askJournal === "open" ? myJournals[0]?.id : myJournals.find((p) => p.id === askJournal)?.id;
    if (first) setBook(first);
    else {
      const u = new URL(window.location.href);
      u.searchParams.delete("journal");
      window.history.replaceState(null, "", u);
      if (askJournal === "open") setNewPiece("journal");
    }
  }, []);
  useEffect(() => {
    if (!askBook) return;
    // After the page has settled, so the board itself is the step to go back to.
    const t = setTimeout(() => {
      const u = new URL(window.location.href);
      u.searchParams.delete("book");
      window.history.replaceState(null, "", u);
      if (!trained) return;
      const first = plan.pieces.find((p) => (isBook(askBook) ? p.kind === askBook && p.mine : p.id === askBook && isBook(p.kind)));
      if (first) openBook(first.id, "book"); else if (isBook(askBook)) setNewPiece(askBook);
    }, 60);
    return () => clearTimeout(t);
  }, []);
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
    if (i.piece && keeps(i.piece.of.kind)) return openBook(i.id);
    if (i.piece) return setViewing(i.id);
    if (i.own) return setOpenPhoto(i.own.id);
    if (i.pair) return setComparing(true);
    if (!i.section) return setEditing(i);
    const open = () => {
      if (i.section!.href) { crossing = { way: "in", photo: secPhotos[i.id] ?? null }; visit(i.section!.href); }
      else { go(i.section!.key, "board", secPhotos[i.id]); setState("all"); }
    };
    if (tapped.current && canvas.current) canvas.current.flyTo(tapped.current, open);
    else open();
  }
  /** Zooming out of a section goes back to the board it sits on; out of a separate board, to your Life Board. */
  function stepBack() {
    if (collection) { setCollection(collection !== REELS_KEY ? secConf(collection)?.parent ?? null : null); setState("all"); }
    else if (board) { crossing = { way: "out", from: sectionTileId(`board ${board.id}`) }; visit("/board"); }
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
    saveStyle({ ...last, fine: last.fine ?? null });
  }
  function beginArranging() {
    setPast([]);
    setPicked(null);
    closePanel();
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
    else if (scopedFree[BOARD_ID]) { closePanel(); setSectionModal(null); setAskFree(true); }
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
  /** Nobody should ever meet this, but words and shapes must never vanish without a reason. */
  const cardsFull = () => { if (style.cards.length < MAX_CARDS) return false; setToast({ text: `This board has ${MAX_CARDS.toLocaleString("en-CA")} words and shapes, which is as many as it can keep.` }); return true; };
  function addShape(shape: ShapeId) {
    if (cardsFull()) return setSheet(null);
    remember();
    const n = style.cards.length;
    saveStyle({ cards: [{ id: newCardId(), kind: "shape", text: "", color: palette[n % palette.length], photo: null, section: collection, shape }, ...style.cards] });
    setSheet(null);
  }
  function copyCard(c: BoardCard) {
    if (cardsFull()) return;
    remember();
    const all = places(), from = all[c.id], id = newCardId();
    saveStyle({ cards: [{ ...c, id }, ...style.cards] });
    saveFree({ ...all, [id]: { ...from, x: from.x + 4, y: from.y + 4, z: Math.max(...Object.values(all).map((q) => q.z)) + 1 } });
    setPicked(id);
  }
  function recolour(p: ColourPatch) {
    if (changing) remember();
    if (!collection) return saveStyle(p);
    // A section keeps only what's different, so picking a combination also clears your own mix.
    updateSection(p.theme ? { ...p } : { theme: sec?.theme ?? view.theme, ...p });
  }
  const sameColours = { on: !sec?.theme && !sec?.bgColor && !sec?.inkColor && !sec?.accentColor && !sec?.paperColor, theme: style.theme, back: () => { if (changing) remember(); updateSection({ theme: null, bgColor: null, inkColor: null, accentColor: null, paperColor: null }); } };
  const palette = [...new Set([view.accentColor ?? BOARD_THEMES[view.theme].accent, view.inkColor ?? BOARD_THEMES[view.theme].ink, ...popsOf(view.theme), view.paperColor ?? BOARD_THEMES[view.theme].card])];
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
    if (p.kind === "title") return canRename ? askName() : customize();
    const x = pieces.find((q) => q.id === p.id);
    if (x?.kind === "item") { tapped.current = null; if (x.item.section) doneArranging(); openPiece(x.item); }
  }
  useEffect(() => {
    if (!askDesign) return;
    window.history.replaceState(null, "", `/board?b=${current}`);
    if (!style.free[BOARD_ID]) saveFree({ [BOARD_ID]: freshWidth() });
  }, []);
  // ---------- customizing in place ----------
  const open = panel !== null || focus !== null, changing = arranging || open;
  function closePanel() { setPanel(null); setFocus(null); }
  const fresh = () => { if (!open) { setPast([]); lastChange.current = 0; } };
  function customize(t: PanelTab = "look") { fresh(); setFocus(null); setPanel(t); }
  /** Change the look of this board, or of the board inside it that's open. Undo goes back one step. */
  function restyle(main: Partial<BoardStyle>, section: Partial<BoardSection> = main as Partial<BoardSection>) {
    remember();
    if (collection) updateSection(section);
    else saveStyle(main);
  }
  /** One piece on its own: from holding it, or from tapping it while customizing. A board you arranged opens its own tools instead. */
  function editPiece(id: string) {
    if (free) { moveFreely(); setPicked(id); return; }
    if (id === TITLE_ID) { if (canRename) askName(); return; }
    fresh();
    setFocus(id);
  }
  const tapPiece = (i: Item) => (panel || focus ? editPiece(i.id) : openPiece(i));
  const tapCard = (c: BoardCard) => (panel || focus ? editPiece(c.id) : setComposing(c));
  const letGo = () => { if (hold.current) clearTimeout(hold.current.t); hold.current = null; };
  /** The tools open under your finger, so lifting it mustn't press whatever is there now. */
  const quietLift = () => {
    const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); };
    window.addEventListener("click", stop, true);
    window.addEventListener("pointerdown", () => window.removeEventListener("click", stop, true), { capture: true, once: true });
  };
  const pidAt = (el: EventTarget) => (el as Element).closest(".bc-world [data-pid]")?.getAttribute("data-pid") ?? null;
  const holding = {
    onPointerDownCapture: (e: React.PointerEvent) => {
      const second = !!hold.current || !e.isPrimary;
      letGo();
      held.current = false;
      const id = pidAt(e.target);
      if (second || arranging || !id || e.button !== 0) return;
      hold.current = { x: e.clientX, y: e.clientY, t: setTimeout(() => { hold.current = null; held.current = true; quietLift(); editPiece(id); }, 480) };
    },
    onPointerMoveCapture: (e: React.PointerEvent) => { if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 8) letGo(); },
    onPointerUpCapture: letGo,
    onPointerCancelCapture: letGo,
    // A right click does the same as holding. Phones send this while holding, so it only stops their own menu.
    onContextMenu: (e: React.MouseEvent) => {
      const id = arranging ? null : pidAt(e.target);
      if (!id) return;
      e.preventDefault();
      if ((e.nativeEvent as PointerEvent).pointerType !== "touch" && !held.current) editPiece(id);
    },
  };
  const focused = focus ? pieces.find((p) => p.id === focus) ?? null : null;
  useEffect(() => { if (focus && !focused) setFocus(null); }, [focus, !focused]);
  // The piece you're changing stays in view, also after its size or place changes.
  const wasOn = useRef(false);
  useEffect(() => {
    if (!focus) { if (wasOn.current && !panel && !arranging) canvas.current?.reveal(null); wasOn.current = false; return; }
    wasOn.current = true;
    const t = setTimeout(() => { const el = document.querySelector(`.bc-world [data-pid="${CSS.escape(focus)}"]`); if (el) canvas.current?.reveal(el); }, 80);
    return () => clearTimeout(t);
  }, [focus, style.sizes, style.order, style.shapes]);
  /** Off the board without deleting it: Add puts it back. */
  function takeOffHere(id: string, name: string) {
    const was = style;
    takeOff(id);
    setFocus(null);
    setToast({ text: `Took ${name} off the board`, undo: () => { setToast(null); saveStyle({ off: was.off, cards: was.cards }); } });
  }
  async function savePieceName(id: string, v: string) {
    remember();
    const sec = pieces.find((p) => p.id === id), key = sec?.kind === "item" ? sec.item.section?.key : undefined;
    if (key) { if (v) await saveStyleNow({ sections: sectionsWith({ name: v }, key) }); return; }
    const { [id]: _, ...rest } = style.labels;
    await saveStyleNow({ labels: v ? { ...rest, [id]: v } : rest });
  }
  function saveCard(c: BoardCard, note?: string) {
    if (changing) remember();
    const exists = style.cards.some((x) => x.id === c.id);
    if (!exists && cardsFull()) return;
    saveStyle({ cards: exists ? style.cards.map((x) => (x.id === c.id ? c : x)) : [c, ...style.cards] });
    if (note !== undefined && note !== (notes[c.id]?.text ?? "")) void saveNote(c.id, note).catch(() => {});
    setComposing(null);
  }
  function deleteCard(id: string) {
    if (changing) remember();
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
    if (changing && (collection || !board)) remember();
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
      const b = await call<OtherBoard>(`/api/boards/${board.id}`, { visibility: v, alone, plans: shown.plans, pics: shown.pics }, "PATCH");
      setBoards((xs) => xs.map((x) => (x.id === board.id ? { ...x, visibility: b.visibility, editors: b.editors, itemIds: b.itemIds } : x)));
    } else {
      await call("/api/me/board-visibility", { visibility: v, ...shown });
      setMainVis(v);
    }
    const on = v !== "private";
    setStyle((cur) => ({ ...cur, look: !board && on && shown.look ? true : undefined, plans: on && shown.plans ? true : undefined, pics: on && shown.pics ? true : undefined }));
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
    if (i.own) return style.sizes[i.id] ?? ownSize(i.own, n, view.layout);
    return style.sizes[i.id] ?? (i.section || k === "flow" ? "l" : k ? (k === "list" || k === "note" ? "t" : k === "booking" || keeps(k) ? "w" : "s") : autoSize(n));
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
  function tile(i: Item, n: number, flip = false) {
    const size = sizeOf(i, n);
    const layout = view.layout, over = nameOnPhoto(layout);
    const label = BOARD_STATE_LABELS[i.state];
    const isNote = !sheetSize(i) && !photoOf(i, photos) && i.cover?.kind !== "video";
    const save = !i.section && !sheetSize(i) && !i.own, named = save || (!!i.own && !!i.title);
    const body = (
      <>
        <div className="bt-media">
          <TileMedia i={i} photos={photos} large={size === "l"} />
          {over && !isNote && named && labelOf(i) && <span className="bt-shade" />}
          {i.cover?.kind === "video" && !style.photos[i.id] && <span className="bt-video"><Icon name="reels" size={16} /></span>}
          {save && !done(i.state) && <span className="bt-state">{label}</span>}
          {done(i.state) && <Stamp date={triedAt(i)} small={size === "s" || layout === "grid"} />}
          {i.planDate && !done(i.state) && daysUntil(i.planDate) >= 0 && <span className="bt-date"><Icon name="calendar" size={12} /> {countdown(i.planDate)}</span>}
          {i.noted && <NoteMark />}
          {over && !isNote && named && <span className="bt-title">{labelOf(i)}</span>}
        </div>
        {(layout === "checker" || (!over && named && !(isNote && layout !== "grid"))) && <span className="bt-caption">{labelOf(i) || spokenTitle(i)}</span>}

      </>
    );
    const wide = !!i.section && onlyFolders && folders.length % 2 === 1 && pieces[0].id === i.id && !style.sizes[i.id];
    const cls = `btile sz-${size} ${i.section ? "is-section" : ""} ${sheetSize(i) ? "is-piece" : ""} ${i.own ? "is-own" : ""} ${wide ? "sz-xl" : ""} ${isNote ? "is-note" : ""} ${done(i.state) ? "is-done" : ""} ${dragId === i.id ? "dragging" : ""} ${flip ? "flip" : ""}`;
    const rot = layout === "pinned" ? ({ "--tilt": `${tilt(i.id)}deg` } as CSSProperties) : undefined;
    if (!arranging) {
      return (
        <button key={i.id} data-pid={i.id} className={cls} style={rot} data-piece={i.piece || i.own ? i.id : undefined} onClick={() => tapPiece(i)} aria-label={i.own ? heardTitle(i) : !save ? `Open ${i.title}` : `${i.title}, ${label}${i.noted ? ", has a note" : ""}`}>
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
          {sizesCount(layout) && <button onClick={() => cycleSize(i, n)} aria-label={`Size: ${TILE_SIZE_LABELS[size]}. Change size`}><Icon name="resize" size={15} /><span>{TILE_SIZE_LABELS[size]}</span></button>}
          {save && <button onClick={() => setPicking({ kind: "item", item: i })} aria-label="Change photo"><Icon name="image" size={15} /></button>}
          <button onClick={() => nudge(i.id, 1)} aria-label="Move later"><Icon name="right" size={16} /></button>
          {i.section?.key && i.section.key !== REELS_KEY && <button onClick={() => askDelete(i.section!.key)} aria-label={`Delete ${i.title}`}><Icon name="trash" size={13} /></button>}
        </div>
      </div>
    );
  }

  function cardTile(c: BoardCard, noted = false) {
    const size: TileSize = style.sizes[c.id] ?? (c.kind === "photo" ? "t" : c.text.length > 60 ? "w" : "s");
    const rot = view.layout === "pinned" ? ({ "--tilt": `${tilt(c.id)}deg` } as CSSProperties) : undefined;
    if (!arranging) {
      return (
        <button key={c.id} data-pid={c.id} className={`btile bcard sz-${size} ${isRowCard(c.kind) ? "is-row" : ""}`} style={rot} onClick={() => tapCard(c)} aria-label={heardCard({ card: c, noted })}>
          {view.layout === "pinned" && <span className="bt-pin" />}
          <CardFace card={c} />{noted && <NoteMark />}
        </button>
      );
    }
    return (
      <div key={c.id} className={`btile bcard sz-${size} arranging ${isRowCard(c.kind) ? "is-row" : ""}`} style={rot}>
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
  let photoN = 0;
  const squares = pieces.reduce((n, p) => n + (p.kind === "card" ? 1.5 : tileSquares(view.layout, sizeOf(p.item, p.item.section || sheetSize(p.item) ? 0 : photoN++))), 0);
  const body = (
    <>
          {free && !plain && (
            <FreeBoard
              pieces={pieces} photos={photos} free={scopedFree} handle={freeRef} scale={() => canvas.current?.scale() ?? 1}
              title={isOff(TITLE_ID) ? undefined : collection ? secLabel(collection) : title} tagline={collection ? photoCount : board && !sharedAlbum ? style.tagline : tagline}
              arranging={arranging} picked={picked} onPick={setPicked} onChange={arranging ? (next) => { remember(); saveFree(next); } : undefined} onLand={saveFree}
              pan={(x, y) => canvas.current?.pan(x, y)} follow={(el) => canvas.current?.reveal(el)}
              onOpen={tapPiece} onCard={tapCard} onTitle={() => (canRename ? askName() : customize())} badge={badge}
            />
          )}
          {pieces.length > 0 && looksLayout && !arranging && view.layout === "vision" && (
            <VisionLayout pieces={pieces} photos={photos} onOpen={tapPiece} onCard={tapCard} badge={badge} title={collection ? secLabel(collection) : title} year={lookYear} />
          )}
          {pieces.length > 0 && looksLayout && !arranging && view.layout === "scrapbook" && (
            <ScrapbookLayout pieces={pieces} photos={photos} onOpen={tapPiece} onCard={tapCard} badge={badge} />
          )}
          {pieces.length > 0 && !arranging && collageLayout && (
            <CollageLayout layout={collageLayout} pieces={pieces} photos={photos} shapes={style.shapes ?? {}} overlap={style.overlap ?? 1}
              onOpen={tapPiece} onCard={tapCard} badge={badge} title={collection ? secLabel(collection) : title} tagline={collection ? photoCount : tagline} year={lookYear} />
          )}
          {pieces.length > 0 && looksLayout && !arranging && view.layout === "cover" && (
            <CoverLayout
              pieces={pieces} photos={photos} onOpen={tapPiece} onCard={tapCard} badge={badge}
              title={collection ? secLabel(collection) : title} tagline={collection ? photoCount : tagline} year={lookYear} coverUrl={heroCover}
              planned={scoped.filter((i) => i.state === "planning").length}
              sections={[]} onSection={(k) => { setCollection(k); setState("all"); }} sectionLabel={secLabel}
            />
          )}
          {pieces.length > 0 && view.layout !== "free" && view.layout !== "reels" && (!looksLayout || arranging) && (
            (() => { let n = 0; return rowsOf(pieces).map((group, g) => (
              <div key={g} {...canvasLook(view, looksLayout ? "grid" : view.layout)}>
                {group.map((p, at) => (p.kind === "item" ? tile(p.item, n++, flipped(at)) : cardTile(p.card, p.noted)))}
              </div>
            )); })()
          )}
    </>
  );

  return (
    <div className={`lboard ${tab === "board" ? "on-canvas" : "off-canvas"} ${open ? "cz-open" : ""} theme-${view.theme} font-${view.font} ${dark ? "dark" : ""} ${view.bgColor || view.bgPhoto ? "custom-bg" : ""}`} style={vars}>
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
          {journals && (
            <div className="jrow" role="group" aria-label="Your journals">
              {myJournals.map((p) => <button key={p.id} aria-label={`Open ${p.data.title}`} onClick={() => openBook(p.id)}><JournalFace j={p.data} peek={peeks[p.id]} follow={style.paperColor ?? undefined} /></button>)}
              <button className="jrow-new" onClick={() => setNewPiece("journal")}><Icon name="book" size={22} /> {myJournals.length ? "Another journal" : "Start a journal"}</button>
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
                  photos={style.photos} boards={boards} boardId={current} together={together} onOpenItem={setEditing} journals={journals ? peeks : null} trained={trained} onOpenBook={openBook} />
              )}
            </>
          )}

          {!piecesOn && didYouGo.length === 0 && upNext.length === 0 && <p className="bnone">Nothing planned yet. Open something on your board and pick a night for it.</p>}
        </div>
      )}

      {/* ---------- board: fills the screen, moves in every direction ---------- */}
      {tab === "board" && (
        <div {...holding} onClickCapture={(e) => { tapped.current = (e.target as Element).closest(".bc-world button"); }}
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

          {starter && albumOn && !board && !collection && items.length === 0 && album.length === 0 && (
            <div className="bempty">
              <h2>Start with your own photos</h2>
              <p>Your friends, your trips, your pet. Pick a few and they become your board. Only you can see them unless you share them.</p>
              <button className="btn primary" onClick={() => setAddPhotos("")}><Icon name="image" size={16} /> Choose photos</button>
            </div>
          )}
          {starter && !board && !collection && items.length < 3 && album.length === 0 && starter}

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
            <Canvas key={`${collection ?? ""}|${view.layout}|${arranging && looksLayout}`} handle={canvas} locked={arranging} whole={panel !== null} spot={`${board?.id ?? ""}|${collection ?? ""}`} arrival={arranging ? null : arrival} onArrived={() => setArrival(null)}
              onLeave={arranging || open || (!collection && !board) ? undefined : stepBack}
              onDeep={arranging || open ? undefined : (id, el) => { const i = folders.find((x) => (x.section!.key || x.id) === id); if (i) { tapped.current = el; openPiece(i); } }} name={collection ? secLabel(collection) : title}
              {...(free ? {
                spread: () => { const l = freeRef.current?.lay(), k = freeWidth(scopedFree) / 100, px = (a: Area) => ({ x: a.x * k, y: a.y * k, w: a.w * k, h: a.h * k }); return l ? { all: px(l.all), home: px(l.home), hits: (a) => freeRef.current!.hits({ x: a.x / k, y: a.y / k, w: a.w / k, h: a.h / k }) } : null; },
                onSee: (a) => { const k = freeWidth(scopedFree) / 100; freeRef.current?.see({ x: a.x / k, y: a.y / k, w: a.w / k, h: a.h / k }); },
                onEmpty: arranging ? () => setPicked(null) : undefined,
              } satisfies Partial<React.ComponentProps<typeof Canvas>> : {})}
              wide={free ? freeWidth(scopedFree) : undefined} layout={arranging && looksLayout ? "grid" : view.layout} pieces={collageLayout ? intoSpreads(pieces).length * 7 : pieces.length} squares={squares} blocks={onlyFolders && view.layout === "collage" ? folders.length + (folders.length % 2) : undefined}>
              {titled ? <header className="bc-title" data-pid={TITLE_ID}><h1>{collection ? secLabel(collection) : title}</h1>{!collection && <p>{tagline}</p>}</header> : <h1 className="sr-only">{collection ? secLabel(collection) : title}</h1>}
              {body}
            </Canvas>
          )}
          {free && !plain && pieces.length === 0 && <div className="fb-empty"><b>Your board is empty</b><p>{arranging ? "Tap Add for a shape, your own words, a photo or a section. Then drag it wherever you like." : "Tap the plus to add shapes, words, photos and sections."}</p></div>}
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
          {!arranging && !open && (
            <div className="bc-two">
              {collection !== REELS_KEY && !(sharedAlbum && pieces.length > 0) && <button className="bc-open round strong" onClick={() => setSheet("add")} aria-label="Add to this board"><Icon name="plus" size={18} /></button>}
              {sharedAlbum && pieces.length > 0 && <button className="bc-open strong" onClick={() => setAddPhotos(collection ?? "")}><Icon name="plus" size={16} /> Add photos</button>}
              {canShare && here.length > 0 && <button className="bc-open" onClick={() => setSharing({ key: collection!, name: secLabel(collection!), photos: here.length, noted: here.some((p) => notes[p.id]) })}><Icon name="adduser" size={16} /> Share album</button>}
              {collection !== REELS_KEY && <button className="bc-open" onClick={() => customize()}><Icon name="brush" size={16} /> Customize</button>}
              {mayShare && !collection && <button className="bc-open round" onClick={() => setPosting(true)} aria-label="Share your board"><Icon name="share" size={18} /></button>}
              {(together || sharedAlbum) && canKeep.photos.length > 0 && <button className="bc-open round" onClick={() => setKeeping({})} aria-label="Save photos"><Icon name="download" size={18} /></button>}
              <button className="bc-open round" onClick={() => setSheet("more")} aria-label="More"><Icon name="dots" size={18} /></button>
            </div>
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
            {/* Four to start with. Everything else is one tap away. */}
            <div className="ps-kinds">
              {albumOn ? <button onClick={() => { setSheet(null); setAddPhotos(collection ?? ""); }}><span><Icon name="image" size={18} /></span><b>{sharedAlbum ? "Photos" : "My photos"}</b><small>{sharedAlbum ? "Add a batch at once, for everyone in it" : together ? "Add a batch at once" : seenBy ? `Add a batch at once, shown to ${seenBy}` : "Add a batch at once, private to you"}</small></button>
                : <button onClick={() => { setSheet(null); setComposing("new"); }}><span><Icon name="image" size={18} /></span><b>Photo or words</b><small>From your phone, or a quote</small></button>}
              {!board ? <button onClick={() => { setSheet(null); setDraft((d) => ({ ...d, theme: collection ? secLabel(collection) : d.theme })); setAdding(true); }}><span><Icon name="spark" size={18} /></span><b>My own idea</b><small>A goal, a dream trip, anything</small></button>
                : <button onClick={() => { setSheet(null); setFilling(true); }}><span><Icon name="bookmark" size={18} /></span><b>Something I saved</b><small>Bring in saves from your {collection ? "board" : "personal board"}</small></button>}
              {piecesOn && (["note", "list"] as const).map((k) => (
                <button key={k} onClick={() => { setSheet(null); setNewPiece(k); }}><span><Icon name={PIECE_KINDS[k].icon} size={18} /></span><b>{PIECE_KINDS[k].label}</b><small>{PIECE_KINDS[k].hint}</small></button>
              ))}
              {!piecesOn && <Link href={(collection && SECTION_PRESETS.find((x) => x.key === collection)?.hub) || "/discover"}><span><Icon name="search" size={18} /></span><b>Find something new</b><small>Ideas and places near you</small></Link>}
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
            {!addAll ? <button className="btn block" onClick={() => setAddAll(true)}><Icon name="plus" size={16} /> More to add</button> : (
              <>
                {piecesOn && (
                  <>
                    <h3 className="ps-head">To plan with</h3>
                    <div className="ps-kinds short">
                      {(Object.keys(PIECE_KINDS) as PieceKind[]).filter((k) => k !== "board" && k !== "note" && k !== "list" && (k !== "journal" || !!journals) && (!isBook(k) || !!trained)).map((k) => (
                        <button key={k} onClick={() => { setSheet(null); setNewPiece(k); }}><span><Icon name={PIECE_KINDS[k].icon} size={18} /></span><b>{PIECE_KINDS[k].label}</b><small>{PIECE_KINDS[k].hint}</small></button>
                      ))}
                      <button onClick={() => { setSheet(null); setNewPiece("video"); }}><span><Icon name="play" size={18} /></span><b>Video</b><small>From YouTube, TikTok or Instagram</small></button>
                    </div>
                    <h3 className="ps-head">To fill it with</h3>
                  </>
                )}
                <div className="ps-kinds">
                  {albumOn && !board && boardsOn && <button onClick={() => { setSheet(null); setSharing(canShare ? { key: collection!, name: secLabel(collection!), photos: here.length } : "new"); }}><span><Icon name="people" size={18} /></span><b>{canShare ? "Share this album" : "A shared album"}</b><small>Friends add their photos too</small></button>}
                  {here.some((p) => p.mine) && <Link href={`/stories/new?album=${encodeURIComponent(collection ?? "")}`}><span><Icon name="stack" size={18} /></span><b>Make a story</b><small>A collage or template with these photos</small></Link>}
                  {albumOn && (!collection || pathOf(collection).length < MAX_SECTION_DEPTH) && <button onClick={() => { setSheet(null); openNewSection(undefined, !!collection); }}><span><Icon name="stack" size={18} /></span><b>A photo album</b><small>Memories, a trip, progress photos</small></button>}
                  {(!collection || pathOf(collection).length < MAX_SECTION_DEPTH) && <button onClick={() => { setSheet(null); openNewSection(undefined, !!collection); }}><span><Icon name="board" size={18} /></span><b>A board inside this one</b><small>{collection ? "Its own photo, opens its own board" : "Career, Travel, Gym or your own, behind one photo"}</small></button>}
                  {!board && collection && <button onClick={() => { setSheet(null); setFilling(true); }}><span><Icon name="bookmark" size={18} /></span><b>Something I saved</b><small>Bring in saves from your {collection ? "board" : "personal board"}</small></button>}
                  {albumOn && <button onClick={() => { setSheet(null); setComposing("new"); }}><span><Icon name="image" size={18} /></span><b>Words, photo or shape</b><small>A quote, a cut-out, a sticker</small></button>}
                  {piecesOn && <Link href={(collection && SECTION_PRESETS.find((x) => x.key === collection)?.hub) || "/discover"}><span><Icon name="search" size={18} /></span><b>Find something new</b><small>Ideas and places near you</small></Link>}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {newPiece && (
        <PieceSheet
          journalsOn={!!journals} booksOn={!!trained} kind={newPiece === "video" ? "link" : newPiece} video={newPiece === "video"} section={collection ?? ""} together={together} items={[...allItems, ...initialOthers].filter((i) => !i.addedBy)} sectionItems={scopeItems} photos={style.photos}
          boards={boards.filter((b) => b.id !== current)} inspo={collection ? scopeItems.filter((i) => !i.addedBy && photoOf(i, style.photos)).slice(0, 4).map((i) => i.id) : []}
          onClose={() => setNewPiece(null)}
          onSave={async (kind, data, shared) => {
            const p = await plan.add(kind, collection ?? "", data, shared);
            setNewPiece(null);
            setState("all");
            if (keeps(p.kind)) openBook(p.id, p.kind === "journal" ? "journal" : "book"); else setShowing(p.id);
          }}
          onRemove={async () => {}}
          makeBoard={async (n) => (await call<{ id: string }>("/api/boards", { name: n })).id}
        />
      )}

      {/* ---------- your own photos ---------- */}
      {addPhotos !== null && (
        <AddPhotos section={addPhotos} name={addPhotos ? secLabel(addPhotos) : board ? board.name : "your board"} boardId={current} together={together} album={sharedAlbum ? inIt || "the people you invite" : null} seenBy={seenBy}
          onAdded={(p) => { setAlbum((xs) => sortPhotos([p, ...xs])); setState("all"); }} onClose={() => setAddPhotos(null)} />
      )}
      {seen && (
        <PhotoView photo={seen} all={album.filter((p) => p.section === seen.section)} together={together} album={sharedAlbum} owner={!!board && isOwner} seenBy={seenBy}
          places={[{ key: "", name: board ? board.name : "The board itself" }, ...sections.map(([k]) => ({ key: k, name: pathLabel(k) }))]}
          note={noteField({ ...blank, id: seen.id, title: seen.caption, own: seen } as unknown as Item)} noted={!!notes[seen.id]}
          onGo={setOpenPhoto} onChange={(p) => setAlbum((xs) => sortPhotos(xs.map((x) => (x.id === p.id ? p : x))))}
          onRemove={(id) => { setOpenPhoto(null); setAlbum((xs) => xs.filter((x) => x.id !== id)); }} onSaveMany={() => { setOpenPhoto(null); setKeeping({ first: seen.id }); }} onClose={() => setOpenPhoto(null)} />
      )}
      {keeping && canKeep.photos.length > 0 && <SavePhotos name={collection ? secLabel(collection) : title} photos={canKeep.photos} left={canKeep.left} first={keeping.first} onClose={() => setKeeping(null)} />}
      {sharing && <ShareAlbum from={sharing === "new" ? null : sharing} at={sharing === "new" && collection !== REELS_KEY ? collection ?? "" : ""} onClose={() => setSharing(null)} />}
      {comparing && pair && <CompareView photos={here.filter((p) => p.mine)} first={pair} onClose={() => setComparing(false)} />}

      {reading && (
        <JournalBook key={reading.id} id={reading.id} journal={reading.data} peek={peeks[reading.id]} did={did} follow={view.paperColor ?? undefined} photosOn={albumOn}
          onPeek={(p) => setPeeks((xs) => ({ ...xs, [reading.id]: p }))} onChange={(data) => plan.change(reading.id, { data })}
          onRemove={async () => { await plan.remove(reading.id); closeBook(); }} onClose={closeBook} />
      )}

      {opened && (() => {
        const book = {
          id: opened.id, onChange: (data: unknown) => plan.change(opened.id, { data }), mine: opened.mine, together, shared: opened.shared, onShared: (on: boolean) => plan.change(opened.id, { shared: on }),
          follow: view.paperColor ?? undefined, uploads, error: plan.error, onRemove: async () => { await plan.remove(opened.id); closeBook(); }, onClose: closeBook,
        };
        return opened.kind === "workout" ? <WorkoutBook key={opened.id} {...book} data={opened.data} onLogged={setTrained} />
          : opened.kind === "cookbook" ? <CookbookBook key={opened.id} {...book} data={opened.data} />
          : opened.kind === "collection" ? <CollectionBook key={opened.id} {...book} data={opened.data} /> : null;
      })()}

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
            {collection !== REELS_KEY && (
              <div className="ps-kinds">
                <button onClick={() => { setSheet(null); setTab("plan"); }}><span><Icon name="flow" size={18} /></span><b>Plan{planCount > 0 ? ` (${planCount})` : ""}</b><small>Dates, flow charts and lists</small></button>
                {!plain && <button onClick={() => { setSheet(null); moveFreely(); }}><span><Icon name="move" size={18} /></span><b>Move things around</b><small>Drag, resize, turn and layer</small></button>}
                {helper && isOwner && !sharedAlbum && <button onClick={() => router.push(helperHref(board ? `board:${board.id}` : "board"))}><span><Icon name="spark" size={18} /></span><b>Change it by asking</b><small>You see it before it saves</small></button>}
                {canKeep.photos.length > 0 && <button onClick={() => { setSheet(null); setKeeping({}); }}><span><Icon name="download" size={18} /></span><b>Save photos</b><small>One or many, to your phone or computer</small></button>}
                {sharedAlbum && <button onClick={() => setSheet("add")}><span><Icon name="plus" size={18} /></span><b>Add something else</b><small>Words, shapes, plans</small></button>}
              </div>
            )}
            {!plain && !free && pieces.length > 1 && <button className="btn" style={{ justifySelf: "start" }} onClick={() => { setSheet(null); setArranging(true); }}><Icon name="grid" size={16} /> Change the order and sizes</button>}
            {isOwner && !collection && (
              <div className="row">
                {mayShare && <button className="btn" onClick={() => { setSheet(null); setPosting(true); }}><Icon name="share" size={16} /> Share it</button>}
                <button className="btn" onClick={() => { setSheet(null); setWho(true); }}><Icon name={visIcon(vis, invited)} size={16} /> Who can see it</button>
                {board && <button className="btn" onClick={() => { setSheet(null); void openInvite(); }}><Icon name="plus" size={16} /> Invite friends</button>}
              </div>
            )}
            {board && !collection && (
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
                <p className="muted small" style={{ margin: "6px 0 0" }}>Everyone editing can add their own saves, words and photos, and change the look. Each person's notes and dates stay private to them.</p>
              </div>
            )}
            {collection && collection !== REELS_KEY && (
              <div className="field">
                <label htmlFor="sec-in">Sits inside</label>
                <select id="sec-in" value={sec?.parent ?? ""} onChange={(e) => updateSection({ parent: e.target.value || null })}>
                  <option value="">The top of the board (its own section)</option>
                  {style.sections.filter((x) => !familyOf(collection).has(x.key) && pathOf(x.key).length < MAX_SECTION_DEPTH).map((x) => <option key={x.key} value={x.key}>{pathLabel(x.key)}</option>)}
                </select>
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
        const plans = k ? plan.pieces.filter((x) => x.mine && !keeps(x.kind) && inside!.has(x.section)).length : 0;
        const books = k ? plan.pieces.filter((x) => x.mine && keeps(x.kind) && inside!.has(x.section)) : [];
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
                <p className="muted" style={{ margin: 0 }}>{saves || plans || pics || books.length || boardsInside ? `What you saved and planned in it can stay. It moves to ${up}${boardsInside ? ", and so do the boards inside" : ""}.` : "There's nothing saved in it."}</p>
              ) : (
                <p className="muted" style={{ margin: 0 }}>Your saves and plans stay on your Life Board. The look, and any words and photos you added only here, are gone for good.{(board?.editors?.length ?? 0) > 0 ? ` ${some(board!.editors!.length, "friend")} will lose it too.` : ""}</p>
              )}
              {deleteError && <p className="error small">{deleteError}</p>}
              <button className="btn primary block" disabled={busyDelete} onClick={() => (k ? deleteSection(k, false) : deleteThisBoard())}>{busyDelete ? "Deleting..." : k && (saves || plans || pics || boardsInside) ? "Delete board, keep what's in it" : "Delete board"}</button>
              {/* Only on your own Life Board: elsewhere the saves belong to it, so they're never deleted from another board. */}
              {k && !board && also && <button className="btn block bdel" disabled={busyDelete} onClick={() => deleteSection(k, true)}>Delete everything in it too ({also})</button>}
              {books.length > 0 && <p className="muted small center" style={{ margin: 0 }}>{books.length === 1 ? `${pieceTitle(books[0])} isn't deleted. It moves` : `${books.slice(0, 3).map(pieceTitle).join(", ")}${books.length > 3 ? ` and ${books.length - 3} more` : ""} aren't deleted. They move`} to {up}.</p>}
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
      {tab === "board" && focus && focused && (() => {
        const it = focused.kind === "item" ? focused.item : null, card = focused.kind === "card" ? focused.card : null;
        const inner = it?.section?.key && it.section.key !== REELS_KEY ? it.section.key : null, save = !!it && !it.section && !sheetSize(it) && !it.own && !it.pair;
        const name = it ? labelOf(it) || spokenTitle(it) : card!.text || (card!.kind === "photo" ? "Your photo" : "Your card");
        const at = pieces.indexOf(focused), sized = sizesCount(view.layout) && !(focused.kind === "card" && isRowCard(focused.card.kind));
        const cardSize = (c: BoardCard): TileSize => style.sizes[c.id] ?? (c.kind === "photo" ? "t" : c.text.length > 60 ? "w" : "s");
        const pic = canKeep.photos.find((p) => p.id === focus);
        const nth = pieces.slice(0, at).filter((p) => p.kind === "item").length;
        return (
          <PiecePanel key={focus} name={name} canUndo={past.length > 0} onUndo={undo} onDone={closePanel} onBack={panel ? () => setFocus(null) : undefined}
            size={sized ? (it ? sizeOf(it, nth) : cardSize(card!)) : undefined} onSize={(v) => { remember(); saveStyle({ sizes: { ...style.sizes, [focus]: v } }); }}
            shape={collageLayout && (it ? !sheetSize(it) : card!.kind === "photo") ? style.shapes?.[focus] ?? null : undefined}
            onShape={(k) => { remember(); const { [focus]: _, ...rest } = style.shapes ?? {}; saveStyle({ shapes: k ? { ...rest, [focus]: k } : rest }); }}
            actions={[
              ...(it && (save || inner) ? [{ icon: "image", label: "Photo", go: () => setPicking(inner ? { kind: "section", key: inner } : { kind: "item", item: it }) }, { icon: "edit", label: "Name", go: () => setWording({ id: focus }) }] : []),
              ...(card ? [{ icon: "edit", label: "Edit", go: () => setComposing(card) }] : []),
              ...((it && mayNote(it)) || card?.kind === "photo" ? [{ icon: "note", label: "Note", go: () => setNoting(focus) }] : []),
              { icon: "left", label: "Earlier", go: () => { remember(); nudge(focus, -1); }, off: at === 0 },
              { icon: "right", label: "Later", go: () => { remember(); nudge(focus, 1); }, off: at === pieces.length - 1 },
              { icon: "move", label: "Move", go: () => { moveFreely(); setPicked(focus); } },
              ...(pic ? [{ icon: "download", label: saveOne.at ? "Saving..." : saveOne.ready ? "Tap to save" : "Save photo", go: () => void saveOne.save([pic], pic.name), off: !!saveOne.at }] : []),
              ...(it ? [{ icon: "resize", label: "Open", go: () => { closePanel(); openPiece(it); } }] : []),
              card ? { icon: "trash", label: "Delete", go: () => takeOffHere(focus, name) } : { icon: "minus", label: "Take off", go: () => takeOffHere(focus, name) },
            ]} />
        );
      })()}
      {tab === "board" && focus && <style>{`.bc-world [data-pid="${CSS.escape(focus)}"] { outline: calc(3px * var(--inv, 1)) solid #2f6bff; outline-offset: calc(2px * var(--inv, 1)); }`}</style>}
      {tab === "board" && panel && !focus && (
        <CustomizePanel tab={panel} onTab={setPanel} name={collection ? secLabel(collection) : title} look={view} section={collection ? sec ?? null : undefined}
          canUndo={past.length > 0} onUndo={undo} onDone={closePanel}
          onLook={(k) => restyle({ ...lookPatch(k), bgPhoto: null }, lookPatch(k))}
          onShuffle={() => {
            const any = <T,>(xs: T[], not: T) => { const rest = xs.filter((x) => x !== not); return rest[Math.floor(Math.random() * rest.length)]; };
            const p = {
              theme: any(Object.keys(BOARD_THEMES) as BoardThemeId[], view.theme), layout: any((Object.keys(BOARD_LAYOUTS) as BoardLayoutId[]).filter((l) => l !== "free" && l !== "reels"), view.layout), font: any(Object.keys(BOARD_FONTS) as BoardFontId[], view.font), fine: null,
              bgColor: null, inkColor: null, accentColor: null, paperColor: null,
            };
            restyle({ ...p, bgPhoto: null }, p);
          }}
          onFollow={() => restyle({}, { theme: null, layout: null, font: null, bgColor: null, inkColor: null, accentColor: null, paperColor: null, overlap: null, fine: null })}
          onColours={recolour} sameColours={collection ? sameColours : undefined}
          onLayout={(l) => restyle(l ? { layout: l } : {}, { layout: l })} onOverlap={(v) => restyle(v === null ? {} : { overlap: v }, { overlap: v })} onFont={(f) => restyle(f ? { font: f } : {}, { font: f })}
          onFine={(p) => { const own = { ...(collection ? sec?.fine : style.fine), ...p }; restyle({ fine: own }); }}
          onMove={plain ? undefined : moveFreely} onBlank={startBlank}
          onRename={canRename ? askName : undefined} onTagline={collection || sharedAlbum ? undefined : () => setWording("tagline")}
          photos={collection
            ? [{ label: "Cover photo", hint: "On the board this one sits in", set: !!sec?.cover, pick: () => setPicking({ kind: "section" }), clear: () => restyle({}, { cover: null }), clearLabel: "Use the usual photo" }]
            : [
              { label: "Background photo", hint: "Behind everything on the board", set: !!style.bgPhoto, pick: () => setPicking({ kind: "bg" }), clear: () => restyle({ bgPhoto: null }), clearLabel: "Remove" },
              { label: "Cover photo", hint: "The big photo on a Magazine board", set: !!(style.coverId || style.photos.__cover), pick: () => setPicking({ kind: "cover" }), clear: () => { const { __cover: _, ...rest } = style.photos; restyle({ photos: rest, coverId: null }); }, clearLabel: "Use my board's photos" },
            ]} />
      )}
      {wording && (() => {
        if (wording === "tagline") return <RenameBoard heading="The line under the name" name={style.tagline} usual={tagline === style.tagline ? USUAL_TAGLINE : tagline} what="board" max={140} onSave={async (v) => { remember(); await saveStyleNow({ tagline: v }); }} onClose={() => setWording(null)} />;
        const p = pieces.find((x) => x.id === wording.id), it = p?.kind === "item" ? p.item : null;
        if (!it) return null;
        return <RenameBoard heading="Name on the board" name={it.section ? it.title : style.labels[it.id] ?? ""} usual={it.section ? undefined : shortName(it.title)} what="board" max={it.section ? 40 : LABEL_MAX} onSave={(v) => savePieceName(it.id, v)} onClose={() => setWording(null)} />;
      })()}

      {noting && (() => {
        const p = pieces.find((x) => x.id === noting);
        if (!p) return null;
        const name = p.kind === "item" ? labelOf(p.item) || spokenTitle(p.item) : p.card.text || "Your photo";
        return (
          <NoteSheet name={name} picture={p.kind === "item" ? <TileMedia i={p.item} photos={photos} /> : p.card.photo && <img src={p.card.photo} alt="" referrerPolicy="no-referrer" />} onClose={() => setNoting(null)}>
            {p.kind === "item" ? noteField(p.item, true) : <NoteField key={p.id} note={notes[p.id] ?? null} who={together ? allSee : onlyYou} focus onSave={(t) => saveNote(p.id, t)} />}
          </NoteSheet>
        );
      })()}

      {/* ---------- rename ---------- */}
      {renaming && canRename && (
        <RenameBoard name={collection ? secLabel(collection) : board ? board.name : style.title} usual={collection || board ? undefined : usualTitle} what={sharedAlbum && !collection ? "album" : "board"} max={collection ? 40 : 60}
          onSave={rename} onClose={() => setRenaming(false)} />
      )}

      {/* ---------- share it in other apps ---------- */}
      {posting && mayShare && <ShareBoard board={board?.id ?? null} closed={!!board && vis !== "public"} onWho={() => { setPosting(false); setWho(true); }} name={title} token={shareToken} onClose={() => setPosting(false)} />}

      {/* ---------- who can see it ---------- */}
      {who && isOwner && (
        <WhoSees board={board ? { ...board, editors: board.editors ?? [] } : null} main={mainVis} saves={Math.min(items.filter((i) => !takenOffBoard(style.off, i.id)).length, board ? Infinity : 120)} username={username}
          album={sharedAlbum} shown={{ look: !!style.look, plans: !!style.plans, pics: !!style.pics }} askLook={askLook} askPics={askPics} photosOn={myShown} plansOn={plan.pieces.filter((p) => p.mine && (SHOWN_PIECES as readonly string[]).includes(p.kind) && !takenOffBoard(style.off, p.id)).length} onSave={saveVisibility} onInvite={() => void openInvite()} onClose={() => setWho(false)}
          actions={<>{!collection && <button className="btn sm" onClick={() => { setWho(false); askName(); }}><Icon name="edit" size={14} /> Rename</button>}{board && <button className="btn sm" onClick={() => { setWho(false); void openInvite(); }}><Icon name="adduser" size={14} /> Invite friends</button>}</>} />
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
              <p className="muted small">{(board.editors?.length ?? 0) > 0 ? "All your friends are already on it." : <>No friends to invite yet. Friends are people you follow who follow you back. Once you are, invite them here from More.</>} <Link href="/friends" className="btn" style={{ display: "flex", width: "fit-content", marginTop: 12 }}><Icon name="people" size={16} /> Find or invite friends</Link></p>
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
              {noteField(editing)}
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
              <p className="muted small" style={{ margin: 0 }}>Their own notes and dates stay private to them. Taking it off this board doesn't remove their save.</p>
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
              {noteField(editing)}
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
              {!ownNote(editing) && <div className="field"><label htmlFor="is-notes">Your private notes</label><textarea id="is-notes" key={`n${editing.id}`} defaultValue={editing.notes} onBlur={(e) => e.target.value !== editing.notes && patch(editing.id, { notes: e.target.value }, "Notes saved")} placeholder="Who to go with, what to bring, questions to ask…" /></div>}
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
              <Swatches value={newSec.theme} onPick={(theme) => setNewSec({ ...newSec, theme })} first={<Swatch theme={style.theme} label="Same as board" on={!newSec.theme} onPick={() => setNewSec({ ...newSec, theme: null })} />} />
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
          note={composing === "new" ? null : notes[composing.id] ?? null}
          noteWho={together ? allSee : onlyYou}
          onSave={saveCard}
          onDelete={deleteCard}
          onClose={() => setComposing(null)}
        />
      )}

      {/* ---------- photo picker ---------- */}
      {picking && (
        <PhotoPicker
          title={picking.kind === "cover" || picking.kind === "section" ? "Choose a cover" : picking.kind === "bg" ? "Background photo" : picking.kind === "draft" ? "Pick a photo" : `Photo for "${picking.item.title}"`}
          suggested={picking.kind === "section" ? [...new Set((picking.key ? ordered.filter((i) => familyOf(picking.key!).has(i.theme)) : scopeItems).map((i) => photoOf(i, style.photos, true)).filter((u): u is string => !!u))].slice(0, 12) : picking.kind === "cover" || picking.kind === "bg" ? boardPhotos : []}
          category={picking.kind === "item" ? picking.item.activity?.category ?? picking.item.theme : picking.kind === "section" ? picking.key ?? collection ?? undefined : undefined}
          uploads={uploads}
          onClose={() => setPicking(null)}
          onClear={picking.kind === "item" && style.photos[picking.item.id] ? () => { if (changing) remember(); setPhoto(picking.item.id, null); setPicking(null); } : undefined}
          onPick={(url) => {
            if (changing) remember();
            if (picking.kind === "cover") { setPhoto("__cover", url); saveStyle({ coverId: null }); }
            else if (picking.kind === "bg") saveStyle({ bgPhoto: url });
            else if (picking.kind === "section") saveStyle({ sections: sectionsWith({ cover: url }, picking.key) });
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
