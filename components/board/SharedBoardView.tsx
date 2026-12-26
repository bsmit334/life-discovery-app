"use client";
// Someone's board as visitors see it, put together the way its owner designed it: the same look, the same
// sections that open into their own boards, their own words. Read-only, and never more than the server sent.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { boardVars, canvasLook, flipped, rowsOf } from "./vars";
import { CardFace, CoverLayout, ScrapbookLayout, VisionLayout, type Piece } from "./Looks";
import { CollageLayout, intoSpreads } from "./Collage";
import { TileMedia, labelOf, ownSize, photoOf, sheetSize, themeLabel, tilt, type Item } from "./media";
import { pieceTitle } from "./PlanFace";
import Fitted from "./Fitted";
import ReelsBoard from "./ReelsBoard";
import FreeBoard, { type FreeHandle } from "./FreeBoard";
import Canvas, { type CanvasHandle } from "./Canvas";
import { ReportPhoto } from "./Album";
import Icon from "../Icon";
import { SECTION_PHOTOS, sectionPhoto } from "@/lib/photos";
import { photoSrc } from "@/lib/albums";
import { TITLE_ID, WIDEST, freeScope, freeWidth, layOf, type Area } from "@/lib/freeBoard";
import { familyOf, lookIn, placesIn } from "@/lib/boardView";
import { REELS_KEY, SECTION_PRESETS, USUAL_TAGLINE, arrange, autoSize, isCollageLayout, isRowCard, isTileLayout, nameOnPhoto, sectionTileId, tileSquares, weave, type TileSize } from "@/lib/boardTheme";
import { BOARD_STATE_LABELS } from "@/lib/types";
import type { SharedBoard } from "@/lib/boards";

const BLANK = { notes: "", links: [], updatedAt: "", createdAt: "", activity: null, cover: null, state: "curious" };
const tried = (i: Item) => !i.section && !i.piece && (i.state === "tried" || i.state === "ongoing");

/** `still`: a preview, where nothing leads away from the page. `mayReport`: a member looking at someone else's board. */
export default function SharedBoardView({ board, still, mayReport }: { board: SharedBoard; still?: boolean; mayReport?: boolean }) {
  const router = useRouter();
  const top = useRef<HTMLDivElement>(null);
  const [inside, setInside] = useState<string | null>(null);
  const [looking, setLooking] = useState<Item | null>(null);
  /** A board that goes on past what fits on the page, opened over the whole screen to move around in. */
  const [roaming, setRoaming] = useState(false);
  const surface = useRef<CanvasHandle>(null), freeRef = useRef<FreeHandle>(null);
  useEffect(() => {
    if (!roaming) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setRoaming(false); };
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => { document.documentElement.style.overflow = was; window.removeEventListener("keydown", key); };
  }, [roaming]);
  const s = board.style;
  const items = useMemo(() => arrange(board.tiles.map((t) => ({
    ...BLANK, id: t.id, title: t.title, label: s.labels[t.id], theme: t.theme, state: t.state, activity: t.activity ?? null, activityId: t.activity?.id ?? null,
    cover: t.cover ? { ...t.cover, href: "#" } : null,
  }) as unknown as Item), s.order), [board]);

  const view = lookIn(s, inside);
  const conf = (k: string) => s.sections.find((x) => x.key === k);
  const label = (k: string) => (k === REELS_KEY ? "Saved reels" : conf(k)?.name ?? SECTION_PRESETS.find((x) => x.key === k)?.name ?? themeLabel(k));
  const reels = items.filter((i) => i.cover);
  const inKey = (k: string | null) => { const f = k ? familyOf(s.sections, k) : null; return !k ? items : k === REELS_KEY ? reels : items.filter((i) => f!.has(i.theme)); };
  const parentOf = (k: string) => conf(k)?.parent ?? null;
  const offHere = (id: string) => s.off.includes(inside ? `${freeScope(inside)}.${id}` : id);

  // The owner's own sections first, in their order, then the fullest.
  const rank = (k: string) => { const n = s.sections.findIndex((x) => x.key === k); return n < 0 ? s.sections.length : n; };
  const filed = (k: string) => items.filter((i) => i.theme === k).length;
  // What sits on this board: its sections as photos, its plans, then the saves that aren't inside a section.
  const folderKeys = inside === REELS_KEY ? [] : board.folders.filter((k) => parentOf(k) === inside).sort((a, b) => rank(a) - rank(b) || filed(b) - filed(a));
  const secPhotos: Record<string, string> = {};
  const folders = [...folderKeys, ...(!inside && reels.length > 1 ? [REELS_KEY] : [])].map((k): Item => {
    const id = sectionTileId(k), xs = inKey(k), has = familyOf(s.sections, k);
    const real = xs.filter((i) => s.photos[i.id] || !(i.activity?.media as { mapTile?: boolean } | undefined)?.mapTile);
    const pics = board.mine.filter((p) => has.has(p.section));
    const photo = conf(k)?.cover ?? (pics[0] ? photoSrc(pics[0].id, "full") : null) ?? SECTION_PHOTOS[k] ?? real.map((i) => photoOf(i, s.photos, true)).find(Boolean) ?? sectionPhoto(k, label(k));
    if (photo) secPhotos[id] = photo;
    return { ...BLANK, id, title: label(k), theme: k, section: { key: k, count: xs.length, plan: board.pieces.some((p) => has.has(p.section)), photos: pics.length } } as unknown as Item;
  });
  const tucked = new Set(s.showAll ? [] : folderKeys.flatMap((k) => [...familyOf(s.sections, k)]));
  const plans = inside === REELS_KEY ? [] : board.pieces.filter((p) => p.section === (inside ?? "")).map((of): Item => {
    const pic = of.kind === "flow" ? of.data.saves.map((id) => items.find((i) => i.id === id)).map((i) => i && photoOf(i, s.photos, true)).find(Boolean) ?? null : null;
    return { ...BLANK, id: of.id, title: pieceTitle(of), theme: of.section, piece: { of, photo: pic } } as unknown as Item;
  });
  const own = inside === REELS_KEY || view.layout === "reels" ? [] : board.mine.filter((p) => p.section === (inside ?? "")).map((p): Item => ({ ...BLANK, id: p.id, title: p.caption, label: s.labels[p.id], theme: p.section, own: p }) as unknown as Item);
  const here = inKey(inside).filter((i) => !tucked.has(i.theme));
  const family = inside && inside !== REELS_KEY ? familyOf(s.sections, inside) : null;
  const cards = inside === REELS_KEY ? [] : s.cards.filter((c) => (!inside || (!!c.section && family!.has(c.section))) && !(c.section && tucked.has(c.section)));
  const pieces = weave<Piece>(arrange([...folders, ...plans, ...own, ...here], s.order).map((i): Piece => ({ kind: "item", id: i.id, item: i })), cards.map((c): Piece => ({ kind: "card", id: c.id, card: c })), s.order);
  const photos = { ...s.photos, ...secPhotos };

  const go = (k: string | null) => {
    setInside(k);
    setRoaming(false);
    const box = top.current?.getBoundingClientRect();
    if (box && box.top < 0) top.current!.scrollIntoView({ block: "start" });
  };
  const open = (i: Item) => {
    if (i.section) go(i.section.key);
    else if (i.activityId && !still) router.push(`/activity/${i.activityId}`);
    else setLooking(i);
  };
  const none = () => {};
  const badge = (i: Item) => (tried(i) ? <span className="stamp sm"><b>Tried</b></span> : null);
  const { vars, dark } = boardVars(view);
  const name = s.title || board.name, title = inside ? label(inside) : name;
  const year = String(new Date().getMonth() >= 10 ? new Date().getFullYear() + 1 : new Date().getFullYear());
  const free = view.layout === "free", tagline = inside ? "" : s.tagline || (free && board.id !== "main" ? "" : USUAL_TAGLINE), places = placesIn(s, inside);
  const titled = !offHere(TITLE_ID), wide = freeWidth(places), unit = wide / 100;
  // On a page a board has to end somewhere: it shows the part around its name, and the rest is one tap away.
  const lay = free ? layOf(Object.fromEntries([...(titled ? [TITLE_ID] : []), ...pieces.map((p) => p.id)].filter((id) => places[id]).map((id) => [id, places[id]]))) : null;
  const more = !!lay && (lay.all.w > WIDEST || pieces.some((p) => places[p.id] && !lay.ids.has(p.id)));
  const near = more ? pieces.filter((p) => { const q = places[p.id]; return !q || (lay!.ids.has(p.id) && q.x + q.w > lay!.home.x && q.x < lay!.home.x + lay!.home.w && q.y + (q.h ?? q.w * 1.25) > lay!.home.y); }) : pieces;
  // Anything that was never given a place lines up under the rest, three across.
  const loose = near.filter((p) => !places[p.id]).length, page: Area = lay ? { ...lay.home, h: lay.home.h + Math.ceil(loose / 3) * 46 } : { x: 0, y: 0, w: 100, h: 30 + Math.ceil(loose / 3) * 46 };
  const px = (a: Area) => ({ x: a.x * unit, y: a.y * unit, w: a.w * unit, h: a.h * unit }), units = (a: Area) => ({ x: a.x / unit, y: a.y / unit, w: a.w / unit, h: a.h / unit });
  const cover = items.find((i) => i.id === s.coverId);
  const common = { pieces, photos, onOpen: open, onCard: none, badge };
  const size = (i: Item, n: number): TileSize => s.sizes[i.id] ?? (i.own ? ownSize(i.own, n, view.layout) : i.section || i.piece?.of.kind === "flow" ? "l" : i.piece ? (i.piece.of.kind === "list" ? "t" : "s") : autoSize(n));
  // Saved reels play as reels and are all there is, as on the owner's own board. Before the first one is saved, the rest shows.
  const films = here.filter((i) => i.cover), reelBoard = view.layout === "reels" && films.length > 0;
  const layout = view.layout === "reels" ? "collage" : view.layout;
  const laidOut = reelBoard ? [] : pieces;
  // Counted the way the owner's own board counts, so everything lands in the same place (see layBoard).
  const collage = isCollageLayout(layout) ? layout : null;
  const onlyFolders = folders.length > 0 && laidOut.length === folders.length;
  let photoN = 0;
  const squares = laidOut.reduce((n, p) => n + (p.kind === "card" ? 1.5 : tileSquares(layout, size(p.item, p.item.section || sheetSize(p.item) ? 0 : photoN++))), 0);
  const counts = { layout, squares, pieces: collage ? intoSpreads(laidOut).length * 7 : laidOut.length, blocks: onlyFolders && layout === "collage" ? folders.length + (folders.length % 2) : undefined };
  const looks = { ...common, pieces: laidOut };
  const tiles = () => {
    let nth = 0;
    return rowsOf(laidOut).map((group, g) => <div key={g} {...canvasLook(view, layout)}>{group.map((p, at) => {
      const lean = layout === "pinned" ? ({ "--tilt": `${tilt(p.id)}deg` } as CSSProperties) : undefined, pin = layout === "pinned" && <span className="bt-pin" />;
      if (p.kind === "card") return <div key={p.id} data-pid={p.id} className={`btile bcard sz-${s.sizes[p.id] ?? (p.card.kind === "photo" ? "t" : p.card.text.length > 60 ? "w" : "s")} ${isRowCard(p.card.kind) ? "is-row" : ""}`} style={lean}>{pin}<CardFace card={p.card} /></div>;
      const i = p.item, sheet = sheetSize(i), named = !i.section && !sheet, note = named && !photoOf(i, photos) && i.cover?.kind !== "video", z = size(i, nth++);
      const across = !!i.section && onlyFolders && folders.length % 2 === 1 && laidOut[0].id === i.id && !s.sizes[i.id];
      return (
        <button key={p.id} data-pid={p.id} style={lean} className={`btile sz-${z} ${across ? "sz-xl" : ""} ${i.section ? "is-section" : ""} ${sheet ? "is-piece" : ""} ${note ? "is-note" : ""} ${flipped(at) ? "flip" : ""}`} onClick={() => open(i)} aria-label={named ? i.title || "Photo" : `Open ${i.title}`}>
          {pin}
          <div className="bt-media">
            <TileMedia i={i} photos={photos} large={z === "l"} />
            {nameOnPhoto(layout) && named && !note && labelOf(i) && <><span className="bt-shade" /><span className="bt-title">{labelOf(i)}</span></>}
            {badge(i)}
          </div>
          {(layout === "checker" || (!nameOnPhoto(layout) && named && !(note && layout !== "grid"))) && <span className="bt-caption">{labelOf(i) || i.title || "\u00a0"}</span>}
        </button>
      );
    })}</div>);
  };
  const body = (
    <>
      {!collage && layout !== "vision" && layout !== "cover" && !reelBoard && <header className="bc-title"><h1>{title}</h1>{tagline && <p>{tagline}</p>}</header>}
      {collage ? (
        <CollageLayout {...looks} layout={collage} shapes={s.shapes} overlap={view.overlap} title={title} tagline={tagline} year={year} />
      ) : layout === "vision" ? (
        <VisionLayout {...looks} title={title} year={year} />
      ) : layout === "scrapbook" ? (
        <ScrapbookLayout {...looks} />
      ) : layout === "cover" ? (
        <CoverLayout {...looks} title={title} tagline={tagline} year={year} coverUrl={inside ? conf(inside)?.cover ?? null : s.photos.__cover ?? (cover ? photoOf(cover, s.photos, true) : null)}
          planned={inKey(inside).filter((i) => i.state === "planning").length} sections={[]} onSection={none} sectionLabel={label} />
      ) : (
        tiles()
      )}
    </>
  );
  return (
    <div ref={top} className={`lboard shared-lboard theme-${view.theme} font-${view.font} ${dark ? "dark" : ""} ${view.bgColor || view.bgPhoto ? "custom-bg" : ""}`} style={vars as CSSProperties}>
      {inside && <button className="chip shared-up" onClick={() => go(parentOf(inside))}><Icon name="back" size={12} /> {parentOf(inside) ? label(parentOf(inside)!) : name}</button>}
      {pieces.length === 0 ? (
        <p className="bnone">Nothing on this board yet.</p>
      ) : free ? (
        <>
          <div className="shared-free"><div style={{ width: page.w * unit }}>
            <FreeBoard key={inside ?? ""} pieces={near} photos={photos} free={places} title={titled ? title : undefined} tagline={tagline} arranging={false} onOpen={open} onCard={none} badge={badge} area={page} drawAll />
          </div></div>
          {more && <button className="btn shared-more" onClick={() => setRoaming(true)}><Icon name="fit" size={16} /> See the whole board</button>}
        </>
      ) : (
        <>
          {reelBoard && <><h2 className="bc-name shared-reels-name">{title}</h2><ReelsBoard items={films} photos={photos} /></>}
          {laidOut.length > 0 && (
            <>
              <Fitted {...counts}>{body}</Fitted>
              <button className="btn shared-more" onClick={() => setRoaming(true)}><Icon name="fit" size={16} /> Look closer</button>
            </>
          )}
        </>
      )}
      {roaming && !free && (
        <div className="shared-roam" role="dialog" aria-modal="true" aria-label={title}>
          <Canvas key={inside ?? ""} locked={false} spot={`shared|${board.id}|${inside ?? ""}`} arrival={null} name={title} {...counts}>{body}</Canvas>
          <button className="bc-back" onClick={() => setRoaming(false)}><Icon name="x" size={16} /> <span>Close</span></button>
        </div>
      )}
      {roaming && free && (
        <div className="shared-roam" role="dialog" aria-modal="true" aria-label={title}>
          <Canvas key={inside ?? ""} handle={surface} locked={false} spot={`shared|${board.id}|${inside ?? ""}`} arrival={null} name={title} layout="free" pieces={pieces.length} squares={pieces.length} wide={wide}
            spread={() => { const l = freeRef.current?.lay(); return l ? { all: px(l.all), home: px(l.home), hits: (a) => freeRef.current!.hits(units(a)) } : null; }} onSee={(a) => freeRef.current?.see(units(a))}>
            <FreeBoard pieces={pieces} photos={photos} free={places} handle={freeRef} title={titled ? title : undefined} tagline={tagline} arranging={false} onOpen={open} onCard={none} badge={badge} />
          </Canvas>
          <button className="bc-back" onClick={() => setRoaming(false)}><Icon name="x" size={16} /> <span>Close</span></button>
        </div>
      )}
      {looking && (
        <div className="modal-back" onClick={() => setLooking(null)}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-label={looking.title || "Photo"} onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>{looking.title || "Photo"}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setLooking(null)}><Icon name="x" size={18} /></button>
            </div>
            {looking.piece?.of.kind === "list" ? (
              <ul className="shared-list">{looking.piece.of.data.items.map((x) => <li key={x.id} className={x.done ? "done" : ""}><i aria-hidden>{x.done && <Icon name="check" size={12} />}</i> {x.text}</li>)}</ul>
            ) : <div className={`shared-look ${looking.piece ? looking.piece.of.kind : ""}`} style={vars as CSSProperties}><TileMedia i={looking} photos={photos} large controls /></div>}
            {looking.own && mayReport && <ReportPhoto key={looking.id} id={looking.id} />}
            {!looking.piece && !looking.own && <p className="muted small" style={{ margin: 0 }}>{BOARD_STATE_LABELS[looking.state]}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
