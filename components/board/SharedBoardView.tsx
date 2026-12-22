"use client";
// Someone's other board, read-only, in the look they chose. Only titles, photos and their own words.
import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { boardVars } from "../Board";
import { CardFace, CoverLayout, ScrapbookLayout, VisionLayout, type Piece } from "./Looks";
import { CollageLayout } from "./Collage";
import { TileMedia, themeLabel, type Item } from "./media";
import { isCollageLayout, weave } from "@/lib/boardTheme";
import type { SharedBoard } from "@/lib/boards";

export default function SharedBoardView({ board }: { board: SharedBoard }) {
  const router = useRouter();
  const s = board.style;
  const items = board.tiles.map((t) => ({
    id: t.id, title: t.title, theme: t.theme, state: t.state, activity: t.activity ?? null, activityId: t.activity?.id ?? null,
    cover: t.photo ? { kind: "image" as const, url: t.photo, href: "#" } : null, notes: "", links: [], updatedAt: "", createdAt: "",
  })) as unknown as Item[];
  const pieces = weave<Piece>(items.map((i): Piece => ({ kind: "item", id: i.id, item: i })), s.cards.map((c): Piece => ({ kind: "card", id: c.id, card: c })), s.order);
  const open = (i: Item) => { if (i.activityId) router.push(`/activity/${i.activityId}`); };
  const none = () => {};
  const badge = () => null;
  const { vars, dark } = boardVars(s);
  const title = s.title || board.name;
  const year = String(new Date().getMonth() >= 10 ? new Date().getFullYear() + 1 : new Date().getFullYear());
  const counts = new Map<string, Item[]>();
  for (const i of items) counts.set(i.theme, [...(counts.get(i.theme) ?? []), i]);
  return (
    <div className={`lboard shared-lboard theme-${s.theme} font-${s.font} ${dark ? "dark" : ""} ${s.bgColor || s.bgPhoto ? "custom-bg" : ""}`} style={vars as CSSProperties}>
      <div className="shared-lboard-head">
        <h2>{title}</h2>
        {s.tagline && <p>{s.tagline}</p>}
      </div>
      {pieces.length === 0 ? (
        <p className="bnone">Nothing on this board yet.</p>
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
