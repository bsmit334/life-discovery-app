import { ImageResponse } from "next/og";
import type { CSSProperties, ReactElement } from "react";
import { api } from "@/lib/session";
import { shapePoints } from "@/lib/boardShapes";
import { PICTURE_SIZE, boardPicture, choose, fitText, placeAll, type PictureFormat, type Spot } from "@/lib/boardPicture";
import { isDark } from "@/lib/boardTheme";
import { readPhoto } from "@/lib/boardPhotos";
import { recordGrowth } from "@/lib/growth";
import { imageBytes, imageDataUrl } from "@/lib/imageData";
import { siteUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const FOREST = "#164a3a", LIME = "#c5dc58", CREAM = "#fbf5e5", PAPER = "#fbfaf6", INK = "#1f1b17";
const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

type Font = { name: string; data: ArrayBuffer; weight: 500 | 800; style: "normal" };
let kept: Promise<Font[]> | null = null;
/** Inter (SIL Open Font License), served from /fonts. */
function fonts(base: string) {
  kept ??= Promise.all(([500, 800] as const).map(async (weight) => {
    const res = await fetch(new URL(`/fonts/inter-${weight}.woff`, base));
    if (!res.ok) throw new Error("font");
    return { name: "Inter", data: await res.arrayBuffer(), weight, style: "normal" as const };
  })).catch((e) => { kept = null; throw e; });
  return kept;
}

const cutOut = (points: string, w: number, h: number, fill: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><polygon points="${points}" fill="${fill}"/></svg>`;

/** A photo cut to the size (and the torn edge, star...) it's drawn at: phones upload big ones, some on their side. */
async function photoAt(src: string, wide: number, high: number, base: string, userId: string, shape = "rect"): Promise<string | null> {
  const w = Math.max(8, Math.round(wide)), h = Math.max(8, Math.round(high));
  const big = src.startsWith("https://images.unsplash.com/") ? `${src.split("?")[0]}?w=${w}&h=${h}&q=80&fm=jpg&fit=crop` : src;
  // Your own photos are in private storage: read as you, never fetched from an address.
  const own = /^\/api\/board\/photos\/([\w-]+)\/full$/.exec(src)?.[1];
  const bytes = own ? { data: await readPhoto(userId, own, "full").catch(() => null) } : await imageBytes(big, base, 20_000_000);
  if (!bytes?.data) return null;
  try {
    const { default: sharp } = await import("sharp");
    const cut = sharp(bytes.data).rotate().resize(w, h, { fit: "cover" }).flatten({ background: "#ffffff" }).toColourspace("srgb"), points = shapePoints(shape, w, h);
    if (!points) return `data:image/jpeg;base64,${(await cut.jpeg({ quality: 86 }).toBuffer()).toString("base64")}`;
    const png = await cut.ensureAlpha().composite([{ input: Buffer.from(cutOut(points, w, h, "#fff")), blend: "dest-in" }]).png({ compressionLevel: 3 }).toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

const ROUND: Partial<Record<string, (w: number, h: number) => CSSProperties>> = {
  round: (w, h) => ({ borderRadius: Math.min(w, h) * 0.09 }),
  circle: () => ({ borderRadius: 9999 }),
  pill: () => ({ borderRadius: 9999 }),
  arch: (w) => ({ borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2 }),
  blob: (w, h) => ({ borderTopLeftRadius: w * 0.46, borderTopRightRadius: w * 0.38, borderBottomRightRadius: w * 0.48, borderBottomLeftRadius: h * 0.34 }),
};

/** The names of things go on the photo when it has a straight bottom edge, on a slip of paper when it doesn't. */
function Face({ s, src, names, tint }: { s: Spot; src: string | null; names: boolean; tint: { bg: string; ink: string } }): ReactElement {
  const { piece: p, w, h, shape } = s, cut: CSSProperties = ROUND[shape]?.(w, h) ?? {};
  const label = names || !src ? clip(p.label, 60) : "";
  if (p.card) {
    const c = p.card, loud = c.kind === "big" || c.kind === "label" || c.kind === "statement", text = c.kind === "quote" ? `“${c.text}”` : loud ? c.text.toUpperCase() : c.text;
    const shaped = c.kind === "shape", pad = shaped ? w * 0.18 : w * 0.09;
    const points = shaped ? shapePoints(shape, w, h) : undefined;
    return (
      <div style={{ width: w, height: h, display: "flex", position: "relative" }}>
        {points && <img src={`data:image/svg+xml,${encodeURIComponent(cutOut(points, w, h, c.color))}`} width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} alt="" />}
        <div style={{ width: w, height: h, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: pad, ...(points ? {} : { background: c.color }), color: isDark(c.color) ? "#ffffff" : INK, fontWeight: 800, fontSize: text ? fitText(text, w - pad * 2, h - pad * 2, 120, 14) : 20, lineHeight: 1.12, ...(shaped ? cut : {}) }}>{text}</div>
      </div>
    );
  }
  if (!src) {
    const pad = w * (cut.borderRadius ? 0.16 : 0.1);
    return <div style={{ width: w, height: h, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: pad, background: tint.bg, color: tint.ink, fontWeight: 800, fontSize: fitText(label, w - pad * 2, h - pad * 2, 60), lineHeight: 1.15, ...(shape === "polaroid" ? {} : cut) }}>{label}</div>;
  }
  if (shape === "polaroid") {
    const edge = w * 0.05, foot = label ? Math.max(58, h * 0.17) : edge * 2.4;
    return (
      <div style={{ width: w, height: h, display: "flex", flexDirection: "column", alignItems: "center", background: PAPER, color: INK, paddingTop: edge }}>
        <img src={src} width={w - edge * 2} height={h - edge - foot} style={{ objectFit: "cover" }} alt="" />
        <div style={{ width: w * 0.78, height: foot, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontWeight: 800, fontSize: fitText(label, w * 0.78, foot * 0.8, 32, 15), lineHeight: 1.1 }}>{label}</div>
      </div>
    );
  }
  const straight = shape === "rect" || shape === "round", size = fitText(label, w * 0.8, h * 0.24, 38, 17);
  return (
    <div style={{ width: w, height: h, display: "flex", position: "relative" }}>
      <img src={src} width={w} height={h} style={{ objectFit: "cover", ...cut }} alt="" />
      {label && straight && (
        <div style={{ position: "absolute", left: 0, bottom: 0, width: w, height: h * 0.5, display: "flex", alignItems: "flex-end", ...(s.r ? { justifyContent: "center", textAlign: "center" } : {}), padding: `0 ${w * (s.r ? 0.13 : 0.07)}px ${Math.max(16, h * 0.05)}px`, backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.74))", color: "#fff", fontWeight: 800, fontSize: size, lineHeight: 1.12, ...(shape === "round" ? { borderBottomLeftRadius: Math.min(w, h) * 0.09, borderBottomRightRadius: Math.min(w, h) * 0.09 } : {}) }}>{label}</div>
      )}
      {label && !straight && (
        <div style={{ position: "absolute", left: 0, bottom: h * 0.1, width: w, display: "flex", justifyContent: "center" }}>
          <div style={{ display: "flex", maxWidth: w * 0.86, padding: "8px 16px", background: PAPER, color: INK, fontWeight: 800, fontSize: Math.min(size, 28), lineHeight: 1.12, textAlign: "center" }}>{label}</div>
        </div>
      )}
    </div>
  );
}

/** A picture of your own board, 1080 wide: ?format=story|post, ?board=, ?names=0, ?off=ids left out. */
export const GET = api(async (u, req) => {
  const q = new URL(req.url).searchParams;
  const format: PictureFormat = q.get("format") === "post" ? "post" : "story";
  const size = PICTURE_SIZE[format], story = format === "story", names = q.get("names") !== "0";
  const p = await boardPicture(u.id, q.get("board"));
  const off = new Set((q.get("off") ?? "").split(",").filter(Boolean));
  // A board arranged by hand keeps everything that fits on it, as it was placed.
  const byHand = p.look.layout === "free";
  const pieces = byHand ? p.pieces.filter((x) => !off.has(x.id)).slice(0, 40) : choose(p.pieces, off, size.max);
  const side = 50, area = size.w - side * 2;
  const title = clip(p.title, 60), tSize = title.length > 34 ? 62 : title.length > 20 ? 78 : 98;
  const lines = Math.ceil((title.length * tSize * 0.6) / area), head = lines * tSize * 1.04 + (p.tagline ? 64 : 0) + 48;
  const high = size.board - Math.max(0, head - 200);
  const spots = placeAll(p, pieces, area, high);
  const [font, logo, bg, ...srcs] = await Promise.all([
    fonts(req.url).catch(() => undefined),
    imageDataUrl("/brand/lively-logo.png", req.url),
    p.look.photo ? photoAt(p.look.photo, size.w, size.h, req.url, u.id) : null,
    ...spots.map((s) => (s.piece.photo ? photoAt(s.piece.photo, s.w, s.h, req.url, u.id, s.shape) : null)),
  ]);
  const { look } = p;
  const tints = [look.accent, look.ink, FOREST === look.bg ? CREAM : FOREST].map((c) => ({ bg: c, ink: isDark(c) ? "#ffffff" : INK }));
  const art = (say: (t: string) => string) => (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: look.bg, color: look.ink, fontFamily: font ? "Inter" : undefined, overflow: "hidden" }}>
      {bg && <img src={bg} width={size.w} height={size.h} style={{ position: "absolute", left: 0, top: 0 }} alt="" />}
      {bg && <div style={{ position: "absolute", left: 0, top: 0, width: size.w, height: size.h, display: "flex", background: look.bg, opacity: 0.74 }} />}
      <div style={{ position: "absolute", left: side, top: size.top, width: area, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: tSize, fontWeight: 800, lineHeight: 1.04, letterSpacing: -2 }}>{say(title)}</div>
        {p.tagline && <div style={{ display: "flex", fontSize: 34, fontWeight: 500, marginTop: 14, opacity: 0.85 }}>{say(clip(p.tagline, 54))}</div>}
      </div>
      <div style={{ position: "absolute", left: side, top: size.top + head, width: area, height: high, display: "flex" }}>
        {spots.map((s, n) => (
          <div key={s.piece.id} style={{ position: "absolute", left: s.x, top: s.y, width: s.w, height: s.h, display: "flex", transform: `rotate(${s.r}deg)`, ...(shapePoints(s.shape, 1, 1) || s.piece.card?.kind === "shape" || !s.r ? {} : { boxShadow: "0 10px 26px rgba(0,0,0,0.24)", ...(s.shape === "polaroid" ? {} : ROUND[s.shape]?.(s.w, s.h)) }) }}>
            {s.back && !shapePoints(s.shape, 1, 1) && <div style={{ position: "absolute", left: s.w * 0.06, top: s.h * 0.05, width: s.w, height: s.h, display: "flex", background: s.back, ...ROUND[s.shape]?.(s.w, s.h) }} />}
            <Face s={{ ...s, piece: { ...s.piece, label: say(s.piece.label), card: s.piece.card && { ...s.piece.card, text: say(s.piece.card.text) } } }} src={srcs[n]} names={names} tint={tints[n % tints.length]} />
            {s.tape && <div style={{ position: "absolute", left: s.w / 2 - 62, top: -18, width: 124, height: 36, display: "flex", background: "rgba(240,228,190,0.86)", transform: "rotate(-3deg)" }} />}
          </div>
        ))}
      </div>
      {/* Where it came from. Always on a cream bar of its own, so it reads on every colour of board. */}
      <div style={{ position: "absolute", left: side, top: size.top + head + high + 34, width: area, height: 116, display: "flex", alignItems: "center", justifyContent: "space-between", background: CREAM, borderRadius: 30, padding: "0 32px", boxShadow: "0 8px 24px rgba(0,0,0,0.16)" }}>
        {logo ? <img src={logo} width={226} height={66} alt="" /> : <div style={{ display: "flex", fontSize: 56, fontWeight: 800, color: FOREST }}>lively</div>}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", color: FOREST }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 800 }}>Make your own board</div>
          <div style={{ display: "flex", fontSize: 25, fontWeight: 500, marginTop: 4 }}>{siteUrl().replace(/^https?:\/\//, "")}</div>
        </div>
      </div>
      {story && <div style={{ position: "absolute", left: 0, bottom: 0, width: size.w, height: 14, display: "flex", background: LIME }} />}
    </div>
  );
  const draw = async (say: (t: string) => string) => {
    const out = Buffer.from(await new ImageResponse(art(say), { width: size.w, height: size.h, ...(font ? { fonts: font } : {}) }).arrayBuffer());
    if (!out.length) throw new Error("empty picture");
    return out;
  };
  // Emoji are drawn from pictures fetched as needed. If those can't be reached, the board goes out without them.
  const png = await draw((t) => t).catch(() => draw((t) => t.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\u{1f1e6}-\u{1f1ff}]/gu, "").replace(/\s+/g, " ").trim()));
  const { default: sharp } = await import("sharp");
  // A JPEG is a fifth of the size, so it's ready before you tap Share.
  const jpg = await sharp(png).flatten({ background: look.bg }).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg", "cache-control": "private, no-store", "content-disposition": `inline; filename="lively-board-${format}.jpg"` } });
});

/** Counted when you post or save one, for the growth numbers. Nothing about what's in it. */
export const POST = api(async (u) => {
  await recordGrowth("share", { userId: u.id, target: "board:picture" });
  return { ok: true };
});
