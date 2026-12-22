import { ImageResponse } from "next/og";
import { currentUser } from "@/lib/session";
import { area, frameCount, KIT_SIZE, type KitFormat } from "@/lib/guideKit";
import { cityLabel, getGuide } from "@/lib/creatorGuides";
import { imageDataUrl } from "@/lib/imageData";
import { qrSvgDataUrl } from "@/lib/qr";
import { siteUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; format: string; n: string }> };

const FOREST = "#164a3a";
const LIME = "#c5dc58";
const CREAM = "#fbf5e5";

let fontCache: Promise<{ name: string; data: ArrayBuffer; weight: 500 | 800; style: "normal" }[]> | null = null;
/** Inter (SIL Open Font License), served from /fonts so it works the same locally and on Vercel. */
function fonts(base: string) {
  fontCache ??= Promise.all(([500, 800] as const).map(async (weight) => {
    const res = await fetch(new URL(`/fonts/inter-${weight}.woff`, base));
    if (!res.ok) throw new Error("font");
    return { name: "Inter", data: await res.arrayBuffer(), weight, style: "normal" as const };
  })).catch((e) => {
    fontCache = null;
    throw e;
  });
  return fontCache;
}

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/**
 * One picture of a guide's post kit: a Story frame (1080 x 1920) or a carousel slide (1080 x 1350).
 * Frame 0 is the cover, 1..N the stops, N+1 the end frame with the link and a QR code.
 * Published guides for anyone; drafts only for their creator.
 */
export async function GET(req: Request, ctx: Ctx) {
  const { id, format: f, n: nRaw } = await ctx.params;
  const format: KitFormat = f === "slide" ? "slide" : "story";
  const u = await currentUser();
  const g = await getGuide(id, u?.id ?? null);
  const n = Number(nRaw.replace(/\.png$/, ""));
  if (!g || !Number.isInteger(n) || n < 0 || n >= frameCount(g)) return new Response("Not found", { status: 404 });
  const { w, h } = KIT_SIZE[format];
  const story = format === "story";
  const url = `${siteUrl()}/g/${g.id}`;
  const shortUrl = url.replace(/^https?:\/\//, "");
  const logo = await imageDataUrl("/brand/lively-logo.png", req.url);
  const handle = `@${g.author.username}`;
  const where = cityLabel(g.city);
  const isStop = n >= 1 && n <= g.stops.length;
  const stop = isStop ? g.stops[n - 1] : undefined;
  // Stock photos come at card size: ask for one big enough for a full-screen Story.
  const big = (src?: string) => (src && src.includes("images.unsplash.com") ? src.replace(/([?&])w=\d+/, "$1w=1400").replace(/([?&])h=\d+/, "$1h=1800") : src);
  const photo = await imageDataUrl(big(n === 0 ? g.stops.find((s) => s.photo)?.photo : stop?.photo), req.url);

  const footer = (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
      <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: "#fff" }}>{handle}</div>
      {logo ? <img src={logo} width={164} height={48} alt="" style={{ background: CREAM, borderRadius: 12, padding: "6px 10px" }} /> : <div style={{ display: "flex", fontSize: 40, fontWeight: 800, color: LIME }}>lively</div>}
    </div>
  );

  let body: React.ReactElement;
  if (n === 0) {
    const size = g.title.length > 50 ? 78 : g.title.length > 28 ? 96 : 116;
    body = (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: FOREST }}>
        {photo && <img src={photo} width={w} height={h} style={{ position: "absolute", top: 0, left: 0, objectFit: "cover" }} alt="" />}
        <div style={{ position: "absolute", top: 0, left: 0, width: w, height: h, display: "flex", background: "linear-gradient(180deg, rgba(0,0,0,0.05) 30%, rgba(10,30,24,0.92) 100%)" }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: story ? "0 80px 160px" : "0 72px 72px", color: "#fff" }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: 4, color: LIME }}>{(g.kind === "day" ? "DAY PLAN" : "GUIDE") + (where ? ` · ${where.toUpperCase()}` : "")}</div>
          <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.05, marginTop: 20, letterSpacing: -2 }}>{g.title}</div>
          <div style={{ display: "flex", fontSize: 40, marginTop: 28, color: "rgba(255,255,255,0.9)" }}>{`${g.stops.length} spot${g.stops.length === 1 ? "" : "s"} worth the trip`}</div>
          {g.sponsored && <div style={{ display: "flex", fontSize: 30, marginTop: 18, color: "#fff", background: "rgba(0,0,0,0.45)", padding: "8px 16px", borderRadius: 10, alignSelf: "flex-start" }}>Paid partnership</div>}
          <div style={{ display: "flex", marginTop: 56 }}>{footer}</div>
        </div>
      </div>
    );
  } else if (stop) {
    const photoH = Math.round(h * (story ? 0.56 : 0.5));
    const note = clip(stop.note || stop.summary, story ? 230 : 170);
    const sub = [stop.time, area(stop.address), stop.costText].filter(Boolean).join(" · ");
    body = (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: FOREST, color: "#fff" }}>
        <div style={{ width: w, height: photoH, display: "flex", position: "relative", background: "#0f3a2d" }}>
          {photo
            ? <img src={photo} width={w} height={photoH} style={{ objectFit: "cover" }} alt="" />
            : <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 80px", width: w, height: photoH, color: LIME }}>
                <div style={{ display: "flex", fontSize: 40, fontWeight: 800, letterSpacing: 4 }}>{`STOP ${n} OF ${g.stops.length}`}</div>
                <div style={{ display: "flex", fontSize: 44, marginTop: 16, color: "rgba(255,255,255,0.8)" }}>{clip(g.title, 60)}</div>
              </div>}
          <div style={{ position: "absolute", left: 64, bottom: -60, width: 120, height: 120, borderRadius: 999, background: LIME, color: FOREST, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 60, fontWeight: 800 }}>{String(n)}</div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: story ? "92px 80px 110px" : "88px 72px 60px" }}>
          <div style={{ display: "flex", fontSize: stop.title.length > 34 ? 60 : 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1 }}>{clip(stop.title, 60)}</div>
          {sub && <div style={{ display: "flex", fontSize: 32, marginTop: 16, color: LIME }}>{sub}</div>}
          <div style={{ display: "flex", fontSize: story ? 42 : 38, lineHeight: 1.3, marginTop: 30, color: "rgba(255,255,255,0.92)" }}>{note}</div>
          <div style={{ display: "flex", flex: 1 }} />
          {footer}
        </div>
      </div>
    );
  } else {
    const qr = qrSvgDataUrl(url);
    const q = story ? 420 : 340;
    body = (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: CREAM, color: FOREST, padding: story ? "160px 80px 120px" : "90px 72px 72px" }}>
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: 4 }}>SAVE THE FULL GUIDE</div>
        <div style={{ display: "flex", fontSize: g.title.length > 40 ? 70 : 84, fontWeight: 800, lineHeight: 1.05, marginTop: 18, letterSpacing: -1 }}>{g.title}</div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
          {g.stops.slice(0, story ? 10 : 6).map((s, i) => (
            <div key={i} style={{ display: "flex", fontSize: 34, marginTop: 8 }}>{`${i + 1}. ${clip(s.title, 40)}`}</div>
          ))}
          {g.stops.length > (story ? 10 : 6) && <div style={{ display: "flex", fontSize: 30, marginTop: 8, color: "#2d5a4b" }}>{`and ${g.stops.length - (story ? 10 : 6)} more`}</div>}
        </div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          <img src={qr} width={q} height={q} alt="" style={{ borderRadius: 16 }} />
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <div style={{ display: "flex", fontSize: 38, fontWeight: 800 }}>Maps, hours and links</div>
            <div style={{ display: "flex", fontSize: 30, marginTop: 12, color: "#2d5a4b" }}>{clip(shortUrl, 40)}</div>
            <div style={{ display: "flex", fontSize: 30, marginTop: 24, fontWeight: 700 }}>{`Link in bio · ${handle}`}</div>
            {logo ? <img src={logo} width={164} height={48} alt="" style={{ marginTop: 24 }} /> : <div style={{ display: "flex", fontSize: 40, fontWeight: 800, marginTop: 24 }}>lively</div>}
          </div>
        </div>
      </div>
    );
  }
  const font = await fonts(req.url).catch(() => undefined);
  return new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%", fontFamily: font ? "Inter" : undefined }}>{body}</div>, {
    width: w, height: h, fonts: font,
    headers: { "cache-control": g.status === "published" ? "public, max-age=300" : "private, no-store", "content-disposition": `inline; filename="${g.id}-${format}-${n + 1}.png"` },
  });
}
