import { ImageResponse } from "next/og";
import { fitText } from "@/lib/boardPicture";
import { recordGrowth } from "@/lib/growth";
import { imageDataUrl } from "@/lib/imageData";
import { api } from "@/lib/session";
import { siteUrl } from "@/lib/siteUrl";
import { getYearBoard } from "@/lib/yearBoards";
import { YEAR } from "@/lib/yearBoardKinds";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Ctx = { params: Promise<{ id: string }> };
const FOREST = "#164a3a", LIME = "#c5dc58", CREAM = "#fbf5e5";
const W = 1080, H = 1920, SIDE = 84, MOST = 9;
const EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\u{1f1e6}-\u{1f1ff}]/gu;

/** Your own list as a story picture, 1080 by 1920. Only your goals: never a friend's name, goal or cheer. ?off=ids left out. */
export const GET = api<Ctx>(async (u, req, { params }) => {
  const b = await getYearBoard(u.id, (await params).id);
  const off = new Set((new URL(req.url).searchParams.get("off") ?? "").split(",").filter(Boolean));
  const mine = b.goals.filter((g) => g.userId === u.id && !g.together && !g.onlyMe && !off.has(g.id));
  const shown = mine.slice(0, MOST), more = mine.length - shown.length;
  const load = (p: string) => fetch(new URL(p, req.url)).then((r) => { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); });
  const [fonts, logo] = await Promise.all([
    Promise.all([load("/fonts/anybody-poster.ttf"), load("/fonts/inter-500.woff"), load("/fonts/inter-800.woff")]).then(([poster, plain, bold]) => [
      { name: "Poster", data: poster, weight: 800 as const, style: "normal" as const },
      { name: "Inter", data: plain, weight: 500 as const, style: "normal" as const },
      { name: "Inter", data: bold, weight: 800 as const, style: "normal" as const },
    ]).catch(() => undefined),
    imageDataUrl("/brand/lively-logo.png", req.url),
  ]);
  const area = W - SIDE * 2, listHigh = 1010, big = shown.length <= 5, row = Math.min(big ? 200 : 150, (listHigh - (more ? 60 : 0)) / Math.max(1, shown.length));
  const art = (say: (t: string) => string) => (
    <div style={{ width: W, height: H, display: "flex", position: "relative", background: FOREST, color: CREAM, fontFamily: fonts ? "Inter" : undefined }}>
      <div style={{ position: "absolute", left: SIDE - 8, top: 230, display: "flex", fontFamily: fonts ? "Poster" : undefined, fontWeight: 800, fontSize: 330, lineHeight: 0.8, letterSpacing: -6, color: LIME }}>{String(YEAR)}</div>
      <div style={{ position: "absolute", left: SIDE, top: 520, display: "flex", fontSize: 44, fontWeight: 500 }}>What I&apos;m doing this year</div>
      <div style={{ position: "absolute", left: SIDE, top: 620, width: area, display: "flex", flexDirection: "column" }}>
        {shown.map((g) => {
          const text = say(g.title), size = fitText(text, area - 84, row * 0.82, big ? 70 : 52, 26);
          return (
            <div key={g.id} style={{ display: "flex", alignItems: "center", height: row, width: area }}>
              <div style={{ width: 48, height: 48, flexShrink: 0, borderRadius: 99, border: `4px solid ${LIME}`, background: g.doneOn ? LIME : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {g.doneOn && <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={FOREST} strokeWidth="4"><path d="M4 12.5l5.5 5.5L20 7" /></svg>}
              </div>
              <div style={{ display: "flex", width: area - 84, marginLeft: 36, fontSize: size, fontWeight: 800, lineHeight: 1.12 }}>{text}</div>
            </div>
          );
        })}
        {more > 0 && <div style={{ display: "flex", height: 60, alignItems: "center", fontSize: 34, fontWeight: 500, marginLeft: 84 }}>{`and ${more} more`}</div>}
      </div>
      <div style={{ position: "absolute", left: SIDE - 24, bottom: 130, width: area + 48, height: 116, display: "flex", alignItems: "center", justifyContent: "space-between", background: CREAM, color: FOREST, borderRadius: 30, padding: "0 32px" }}>
        {logo ? <img src={logo} width={226} height={66} alt="" /> : <div style={{ display: "flex", fontSize: 56, fontWeight: 800 }}>lively</div>}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 800 }}>Make yours with friends</div>
          <div style={{ display: "flex", fontSize: 25, fontWeight: 500, marginTop: 4 }}>{`${siteUrl().replace(/^https?:\/\//, "")}/${YEAR}`}</div>
        </div>
      </div>
    </div>
  );
  const draw = async (say: (t: string) => string) => {
    const out = Buffer.from(await new ImageResponse(art(say), { width: W, height: H, ...(fonts ? { fonts } : {}) }).arrayBuffer());
    if (!out.length) throw new Error("empty picture");
    return out;
  };
  // Emoji are drawn from pictures fetched as needed. If those can't be reached, the list goes out without them.
  const png = await draw((t) => t).catch(() => draw((t) => t.replace(EMOJI, "").replace(/\s+/g, " ").trim()));
  const { default: sharp } = await import("sharp");
  const jpg = await sharp(png).flatten({ background: FOREST }).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg", "cache-control": "private, no-store", "content-disposition": `inline; filename="lively-${YEAR}.jpg"` } });
});

/** Counted when you post or save one, for the growth numbers. Nothing about what's in it. */
export const POST = api<Ctx>(async (u) => {
  await recordGrowth("share", { userId: u.id, target: "year:picture" });
  return { ok: true };
});
