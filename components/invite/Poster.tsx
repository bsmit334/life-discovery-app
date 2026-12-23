import { drawnLook, paletteOf, posterArt, stickerLines, type Motif, type PosterLook } from "@/lib/poster";

export interface PosterPlan { title: string; planDate?: string; timeText: string; motif: Motif; photo?: string }

/** The invite's poster. Sizes follow its own width, so the same one works full size and as a thumbnail. */
export default function Poster({ plan, look, heading = false, thumb = false, sticker = true }: { sticker?: boolean; plan: PosterPlan; look: PosterLook; heading?: boolean; thumb?: boolean }) {
  const drawn = drawnLook(look, !!plan.photo);
  const p = paletteOf(drawn);
  const s = stickerLines(plan.planDate, plan.timeText);
  const n = plan.title.length;
  const longest = Math.max(...plan.title.split(/\s+/).map((w) => w.length));
  const size = Math.min(n > 70 ? 8 : n > 44 ? 10 : n > 24 ? 13 : 17, 150 / longest);
  const Title = heading ? "h1" : "span";
  return (
    <div className={`poster ${drawn === "photo" ? "photo" : ""} ${thumb ? "mini" : ""}`} style={{ background: p.bg, color: p.ink }} aria-hidden={thumb || undefined}>
      <img className="poster-art" src={drawn === "photo" ? plan.photo : posterArt(drawn, plan.motif)} alt="" referrerPolicy="no-referrer" />
      <div className="poster-fade" style={drawn === "photo" ? undefined : { background: `linear-gradient(transparent 48%, ${p.bg} 68%)` }} />
      {sticker && <div className="poster-sticker" style={{ background: p.sticker, color: p.stickerInk, borderColor: drawn === "photo" ? "transparent" : p.bg }} aria-hidden>
        <b>{s.top}</b><b>{s.mid}</b>{s.small && <small>{s.small}</small>}
      </div>}
      <Title className="poster-title" style={{ fontSize: `${size}cqw` }}>{plan.title}</Title>
    </div>
  );
}
