"use client";
// Someone's board as visitors see it, put together the way its owner designed it: the same look, the same
// sections that open into their own boards, their own words. Read-only, and never more than the server sent.
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { boardVars } from "./vars";
import { CardFace, CoverLayout, ScrapbookLayout, VisionLayout, type Piece } from "./Looks";
import { CollageLayout } from "./Collage";
import { TileMedia, labelOf, photoOf, sheetSize, themeLabel, tilt, type Item } from "./media";
import { pieceTitle } from "./PlanFace";
import FreeBoard from "./FreeBoard";
import Icon from "../Icon";
import { SECTION_PHOTOS, sectionPhoto } from "@/lib/photos";
import { TITLE_ID, freeScope, freeWidth } from "@/lib/freeBoard";
import { familyOf, lookIn, placesIn } from "@/lib/boardView";
import { REELS_KEY, SECTION_PRESETS, arrange, autoSize, isCollageLayout, sectionTileId, weave, type TileSize } from "@/lib/boardTheme";
import { BOARD_STATE_LABELS } from "@/lib/types";
import type { SharedBoard } from "@/lib/boards";

const BLANK = { notes: "", links: [], updatedAt: "", createdAt: "", activity: null, cover: null, state: "curious" };
const tried = (i: Item) => !i.section && !i.piece && (i.state === "tried" || i.state === "ongoing");

/** `still`: a preview, where nothing leads away from the page. */
export default function SharedBoardView({ board, still }: { board: SharedBoard; still?: boolean }) {
  const router = useRouter();
  const top = useRef<HTMLDivElement>(null);
  const [inside, setInside] = useState<string | null>(null);
  const [looking, setLooking] = useState<Item | null>(null);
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
    const photo = conf(k)?.cover ?? SECTION_PHOTOS[k] ?? real.map((i) => photoOf(i, s.photos, true)).find(Boolean) ?? sectionPhoto(k, label(k));
    if (photo) secPhotos[id] = photo;
    return { ...BLANK, id, title: label(k), theme: k, section: { key: k, count: xs.length, plan: board.pieces.some((p) => has.has(p.section)) } } as unknown as Item;
  });
  const tucked = new Set(s.showAll ? [] : folderKeys.flatMap((k) => [...familyOf(s.sections, k)]));
  const plans = inside === REELS_KEY ? [] : board.pieces.filter((p) => p.section === (inside ?? "")).map((of): Item => {
    const pic = of.kind === "flow" ? of.data.saves.map((id) => items.find((i) => i.id === id)).map((i) => i && photoOf(i, s.photos, true)).find(Boolean) ?? null : null;
    return { ...BLANK, id: of.id, title: pieceTitle(of), theme: of.section, piece: { of, photo: pic } } as unknown as Item;
  });
  const here = inKey(inside).filter((i) => !tucked.has(i.theme));
  const family = inside && inside !== REELS_KEY ? familyOf(s.sections, inside) : null;
  const cards = inside === REELS_KEY ? [] : s.cards.filter((c) => (!inside || (!!c.section && family!.has(c.section))) && !(c.section && tucked.has(c.section)));
  const pieces = weave<Piece>(arrange([...folders, ...plans, ...here], s.order).map((i): Piece => ({ kind: "item", id: i.id, item: i })), cards.map((c): Piece => ({ kind: "card", id: c.id, card: c })), s.order);
  const photos = { ...s.photos, ...secPhotos };

  const go = (k: string | null) => {
    setInside(k);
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
  const name = s.title || board.name, title = inside ? label(inside) : name, tagline = inside ? "" : s.tagline;
  const year = String(new Date().getMonth() >= 10 ? new Date().getFullYear() + 1 : new Date().getFullYear());
  const free = view.layout === "free", places = placesIn(s, inside);
  const cover = items.find((i) => i.id === s.coverId);
  const common = { pieces, photos, onOpen: open, onCard: none, badge };
  const size = (i: Item, n: number): TileSize => s.sizes[i.id] ?? (i.section || i.piece?.of.kind === "flow" ? "l" : i.piece ? (i.piece.of.kind === "list" ? "t" : "s") : autoSize(n));
  let nth = 0;
  return (
    <div ref={top} className={`lboard shared-lboard theme-${view.theme} font-${view.font} ${dark ? "dark" : ""} ${view.bgColor || view.bgPhoto ? "custom-bg" : ""}`} style={vars as CSSProperties}>
      {inside && <button className="chip shared-up" onClick={() => go(parentOf(inside))}><Icon name="back" size={12} /> {parentOf(inside) ? label(parentOf(inside)!) : name}</button>}
      {!free && !isCollageLayout(view.layout) && view.layout !== "vision" && view.layout !== "cover" && (
        <div className="shared-lboard-head">
          <h2>{title}</h2>
          {tagline && <p>{tagline}</p>}
        </div>
      )}
      {pieces.length === 0 ? (
        <p className="bnone">Nothing on this board yet.</p>
      ) : free ? (
        <div className="shared-free"><div style={{ width: freeWidth(places) }}>
          <FreeBoard pieces={pieces} photos={photos} free={places} title={offHere(TITLE_ID) ? undefined : title} tagline={tagline} arranging={false} onOpen={open} onCard={none} badge={badge} />
        </div></div>
      ) : isCollageLayout(view.layout) ? (
        <CollageLayout {...common} layout={view.layout} shapes={s.shapes} overlap={view.overlap} title={title} tagline={tagline} year={year} />
      ) : view.layout === "vision" ? (
        <VisionLayout {...common} title={title} year={year} />
      ) : view.layout === "scrapbook" ? (
        <ScrapbookLayout {...common} />
      ) : view.layout === "cover" ? (
        <CoverLayout {...common} title={title} tagline={tagline} year={year} coverUrl={inside ? conf(inside)?.cover ?? null : s.photos.__cover ?? (cover ? photoOf(cover, s.photos, true) : null)}
          planned={inKey(inside).filter((i) => i.state === "planning").length} sections={[]} onSection={none} sectionLabel={label} />
      ) : (
        <div className={`bcanvas layout-${view.layout === "pinned" ? "pinned" : view.layout === "grid" ? "grid" : "collage"}`}>
          {pieces.map((p) => {
            const lean = view.layout === "pinned" ? ({ "--tilt": `${tilt(p.id)}deg` } as CSSProperties) : undefined, pin = view.layout === "pinned" && <span className="bt-pin" />;
            if (p.kind === "card") return <div key={p.id} data-pid={p.id} className={`btile bcard sz-${s.sizes[p.id] ?? (p.card.kind === "photo" ? "t" : p.card.text.length > 60 ? "w" : "s")}`} style={lean}>{pin}<CardFace card={p.card} /></div>;
            const i = p.item, sheet = sheetSize(i), named = !i.section && !sheet, note = named && !photoOf(i, photos) && i.cover?.kind !== "video", z = size(i, nth++);
            return (
              <button key={p.id} data-pid={p.id} style={lean} className={`btile sz-${z} ${i.section ? "is-section" : ""} ${sheet ? "is-piece" : ""} ${note ? "is-note" : ""}`} onClick={() => open(i)} aria-label={named ? i.title : `Open ${i.title}`}>
                {pin}
                <div className="bt-media">
                  <TileMedia i={i} photos={photos} large={z === "l"} />
                  {view.layout !== "grid" && view.layout !== "pinned" && named && !note && <><span className="bt-shade" /><span className="bt-title">{labelOf(i)}</span></>}
                  {badge(i)}
                </div>
                {(view.layout === "grid" || view.layout === "pinned") && named && !(note && view.layout === "pinned") && <span className="bt-caption">{labelOf(i)}</span>}
              </button>
            );
          })}
        </div>
      )}
      {looking && (
        <div className="modal-back" onClick={() => setLooking(null)}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-label={looking.title} onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ flexWrap: "nowrap" }}>
              <h2 style={{ margin: 0 }}>{looking.title}</h2>
              <button className="icon-btn" aria-label="Close" onClick={() => setLooking(null)}><Icon name="x" size={18} /></button>
            </div>
            {looking.piece?.of.kind === "list" ? (
              <ul className="shared-list">{looking.piece.of.data.items.map((x) => <li key={x.id} className={x.done ? "done" : ""}><i aria-hidden>{x.done && <Icon name="check" size={12} />}</i> {x.text}</li>)}</ul>
            ) : <div className={`shared-look ${looking.piece ? looking.piece.of.kind : ""}`} style={vars as CSSProperties}><TileMedia i={looking} photos={photos} large controls /></div>}
            {!looking.piece && <p className="muted small" style={{ margin: 0 }}>{BOARD_STATE_LABELS[looking.state]}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
