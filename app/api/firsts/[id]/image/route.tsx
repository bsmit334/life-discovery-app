import { ImageResponse } from "next/og";
import { CITIES, cityOfId } from "@/lib/cities";
import { getFirstCard } from "@/lib/firsts";

type Ctx = { params: Promise<{ id: string }> };

const FOREST = "#164a3a";
const LIME = "#c5dc58";
const CREAM = "#fbf5e5";

/** The shareable "My first ___" picture: 1080 x 1350, the size Instagram and most apps show in full. */
export async function GET(req: Request, ctx: Ctx) {
  const card = await getFirstCard((await ctx.params).id);
  if (!card) return new Response("Not found", { status: 404 });
  const city = cityOfId(card.activityId ?? ""); // an idea that suits any city names none
  let logo: string | null = null;
  try {
    const res = await fetch(new URL("/brand/lively-logo.png", req.url));
    if (res.ok) logo = `data:image/png;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {}
  const date = new Date(card.triedOn + "T12:00:00Z").toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const size = card.label.length > 36 ? 84 : card.label.length > 20 ? 100 : 124;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: CREAM, padding: 96, position: "relative", color: FOREST }}>
        <div style={{ position: "absolute", top: -140, right: -140, width: 520, height: 520, borderRadius: 999, background: LIME, display: "flex" }} />
        <div style={{ position: "absolute", bottom: 300, left: -120, width: 260, height: 260, borderRadius: 999, background: LIME, opacity: 0.45, display: "flex" }} />
        <div style={{ display: "flex", fontSize: 44, fontWeight: 700, letterSpacing: 10, marginTop: 180 }}>MY FIRST</div>
        <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.05, marginTop: 28, letterSpacing: -2 }}>{card.label}</div>
        <div style={{ display: "flex", width: 180, height: 18, borderRadius: 999, background: LIME, marginTop: 44 }} />
        <div style={{ display: "flex", fontSize: 40, marginTop: 44, color: "#2d5a4b" }}>{card.name ? `${card.name} · ${date}` : date}</div>
        {city !== "any" && <div style={{ display: "flex", fontSize: 36, marginTop: 10, color: "#2d5a4b" }}>{CITIES[city].name}, Ontario</div>}
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {logo ? <img src={logo} width={330} height={96} alt="" /> : <div style={{ display: "flex", fontSize: 64, fontWeight: 800 }}>lively</div>}
          <div style={{ display: "flex", fontSize: 32 }}>Find your next first</div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, headers: { "cache-control": "public, max-age=3600" } },
  );
}
