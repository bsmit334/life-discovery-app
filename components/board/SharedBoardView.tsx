"use client";
// Someone's other board, read-only, in the look they chose. Only titles, photos and their own words.
import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { boardVars } from "./vars";
import { CardFace, CoverLayout, ScrapbookLayout, VisionLayout, type Piece } from "./Looks";
import { CollageLayout } from "./Collage";
import { TileMedia, themeLabel, type Item } from "./media";
import FreeBoard from "./FreeBoard";
import Icon from "../Icon";
import { SECTION_PHOTOS, sectionPhoto } from "@/lib/photos";
import { TITLE_ID, freeWidth } from "@/lib/freeBoard";
import { isCollageLayout, sectionTileId, weave } from "@/lib/boardTheme";
import type { SharedBoard } from "@/lib/boards";

export default function SharedBoardView({ board }: { board: SharedBoard }) {
  const router = useRouter();
  const s = board.style;
  const items = board.tiles.map((t) => ({
    id: t.id, title: t.title, theme: t.theme, state: t.state, activity: t.activity ?? null, activityId: t.activity?.id ?? null,
    cover: t.photo ? { kind: "image" as const, url: t.photo, href: "#" } : null, notes: "", links: [], updatedAt: "", createdAt: "",
  })) as unknown as Item[];
  const pieces = weave<Piece>(items.map((i): Piece => ({ kind: "item", id: i.id, item: i })), s.cards.map((c): Piece => ({ kind: "card", id: c.id, card: c })), s.order);
  // A board someone arranged by hand: sections are photos you tap to look inside, as they are for its owner.
  const [inside, setInside] = useState<string | null>(null);
  const free = s.layout === "free";
  const under = (k: string): string[] => [k, ...s.sections.filter((x) => x.parent === k).flatMap((x) => under(x.key))];
  const within = (p: Piece, k: string) => under(k).includes((p.kind === "card" ? p.card.section : p.item.theme) ?? "");
  const tops = free ? s.sections.filter((x) => !x.parent && s.free[sectionTileId(x.key)] && pieces.some((p) => within(p, x.key))) : [];
  const tiles: Piece[] = tops.map((x) => ({
    kind: "item", id: sectionTileId(x.key),
    item: { id: sectionTileId(x.key), title: x.name, theme: x.key, state: "curious", activity: null, cover: { kind: "image", url: x.cover ?? SECTION_PHOTOS[x.key] ?? sectionPhoto(x.key, x.name), href: "#" }, notes: "", links: [], section: { key: x.key, count: pieces.filter((p) => within(p, x.key)).length, plan: false } } as unknown as Item,
  }));
  const placed = [...tiles, ...pieces.filter((p) => !tops.some((x) => within(p, x.key)))];
  const shown = inside ? pieces.filter((p) => within(p, inside)) : pieces;
  const open = (i: Item) => { if (i.section) setInside(i.section.key); else if (i.activityId) router.push(`/activity/${i.activityId}`); };
  const none = () => {};
  const badge = () => null;
  const { vars, dark } = boardVars(s);
  const title = s.title || board.name;
  const year = String(new Date().getMonth() >= 10 ? new Date().getFullYear() + 1 : new Date().getFullYear());
  const counts = new Map<string, Item[]>();
  for (const i of items) counts.set(i.theme, [...(counts.get(i.theme) ?? []), i]);
  return (
    <div className={`lboard shared-lboard theme-${s.theme} font-${s.font} ${dark ? "dark" : ""} ${s.bgColor || s.bgPhoto ? "custom-bg" : ""}`} style={vars as CSSProperties}>
      <div className="shared-lboard-head" hidden={free}>
        <h2>{title}</h2>
        {s.tagline && <p>{s.tagline}</p>}
      </div>
      {pieces.length === 0 ? (
        <p className="bnone">Nothing on this board yet.</p>
      ) : free && !inside ? (
        <div className="shared-free"><div style={{ width: freeWidth(s.free) }}>
          <FreeBoard pieces={placed} photos={s.photos} free={s.free} title={s.off.includes(TITLE_ID) ? undefined : title} tagline={s.tagline} arranging={false} onOpen={open} onCard={none} />
        </div></div>
      ) : free ? (
        <>
          <button className="chip" onClick={() => setInside(null)}><Icon name="back" size={12} /> {title}</button>
          <CollageLayout layout="layered" pieces={shown} photos={s.photos} shapes={s.shapes ?? {}} overlap={1} onOpen={open} onCard={none} badge={badge} title={s.sections.find((x) => x.key === inside)?.name ?? ""} tagline="" year={year} />
        </>
      ) : isCollageLayout(s.layout) ? (
        <CollageLayout layout={s.layout} pieces={pieces} photos={s.photos} shapes={s.shapes ?? {}} overlap={s.overlap ?? 1} onOpen={open} onCard={none} badge={badge} title={title} tagline={s.tagline} year={year} />
      ) : s.layout === "vision" ? (
        <VisionLayout pieces={pieces} photos={s.photos} onOpen={open} onCard={none} badge={badge} title={title} year={year} />
      ) : s.layout === "scrapbook" ? (
        <ScrapbookLayout pieces={pieces} photos={s.photos} onOpen={open} onCard={none} badge={badge} />
      ) : s.layout === "cover" ? (
        <CoverLayout pieces={pieces} photos={s.photos} onOpen={open} onCard={none} badge={badge} title={title} tagline={s.tagline} year={year}
          coverUrl={s.photos.__cover ?? null} planned={items.filter((i) => i.state === "planning").length}
          sections={[...counts.entries()].map(([k, xs]) => ({ key: k, label: themeLabel(k), count: xs.length, item: xs[0] }))} onSection={none} sectionLabel={themeLabel} />
      ) : (
        <div className={`bcanvas layout-${s.layout === "pinned" ? "pinned" : s.layout === "grid" ? "grid" : "collage"}`}>
          {pieces.map((p, n) => p.kind === "card" ? (
            <div key={p.id} className="btile bcard sz-s"><CardFace card={p.card} /></div>
          ) : (
            <button key={p.id} className={`btile sz-${["l", "s", "t", "s", "s", "w"][n % 6]}`} onClick={() => open(p.item)} aria-label={p.item.title}>
              <div className="bt-media"><TileMedia i={p.item} photos={s.photos} />{s.layout !== "grid" && <span className="bt-shade" />}<span className="bt-title">{p.item.title}</span></div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
