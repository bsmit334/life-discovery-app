import { ImageResponse } from "next/og";
import { getEvent } from "@/lib/cityEvents";
import { communityBySlug } from "@/lib/communities";
import { eventPhoto } from "@/lib/eventPhoto";
import { getSharedPage, inviterByCode, photoOf } from "@/lib/growth";
import { allPublished, getActivity } from "@/lib/services";
import { CITIES } from "@/lib/cities";
import { getGuide } from "@/lib/creatorGuides";
import { drawnLook, paletteOf, posterArt, stickerLines } from "@/lib/poster";
import { yearPreview } from "@/lib/yearBoards";
import { YEAR, firstName } from "@/lib/yearBoardKinds";
import { dateLabel } from "@/components/events/format";

type Ctx = { params: Promise<{ kind: string; id: string }> };

const FOREST = "#164a3a";
const LIME = "#c5dc58";
const CREAM = "#fbf5e5";

/** Fetch a photo for the card (3 s at most). Returns null if it can't, and the card is drawn without it. */
async function dataUrl(src: string | undefined, base: string): Promise<string | null> {
  if (!src) return null;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 3000);
    const res = await fetch(new URL(src, base), { signal: ctl.signal, headers: { "user-agent": "LivelyPreview/1.0" } });
    clearTimeout(t);
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !/^image\/(jpeg|png|webp|gif)/.test(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 4_000_000) return null;
    return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

/** The invite's poster, wide. Same look and drawing as the page the link opens. */
async function planPoster(token: string, base: string): Promise<Response | null> {
  const p = await getSharedPage(token).catch(() => null);
  if (p?.kind !== "plan") return null;
  const [font, photo] = await Promise.all([
    fetch(new URL("/fonts/anybody-poster.ttf", base)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null),
    p.look === "photo" ? dataUrl(p.activity?.image, base) : null,
  ]);
  const look = drawnLook(p.look, !!photo);
  const c = paletteOf(look);
  const s = stickerLines(p.planDate, p.timeText || p.stops[0]?.timeText);
  const longest = Math.max(...p.title.split(/\s+/).map((w) => w.length));
  const size = Math.min(p.title.length > 70 ? 62 : p.title.length > 44 ? 80 : p.title.length > 24 ? 100 : 128, 1080 / longest);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: c.bg, color: c.ink, fontFamily: font ? "Poster" : undefined }}>
        <img src={photo ?? posterArt(look, p.motif)} width={630} height={630} style={{ position: "absolute", right: 0, top: 0, width: 630, height: 630, objectFit: "cover" }} alt="" />
        <div style={{ position: "absolute", left: 570, top: 0, width: 300, height: 630, display: "flex", backgroundImage: `linear-gradient(to right, ${c.bg} 15%, ${c.bg}00)` }} />
        <div style={{ position: "absolute", left: 56, top: 52, bottom: 52, width: 580, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 34 }}>{p.isDate ? `From ${p.owner.name.slice(0, 40)}` : `${p.owner.name.slice(0, 40)} asks: are you in?`}</div>
          <div style={{ display: "flex", fontSize: size, lineHeight: 0.96, letterSpacing: -1 }}>{p.title}</div>
        </div>
        {!p.isDate && <div style={{ position: "absolute", right: 40, top: 40, width: 218, height: 218, border: `9px solid ${photo ? "transparent" : c.bg}`, borderRadius: 999, background: c.sticker, color: c.stickerInk, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", transform: "rotate(8deg)", lineHeight: 0.98 }}>
          <div style={{ display: "flex", fontSize: 58 }}>{s.top}</div>
          <div style={{ display: "flex", fontSize: 58 }}>{s.mid}</div>
          {s.small && <div style={{ display: "flex", fontSize: 34, marginTop: 6 }}>{s.small}</div>}
        </div>}
      </div>
    ),
    { width: 1200, height: 630, headers: { "cache-control": "public, max-age=300, s-maxage=300" }, ...(font ? { fonts: [{ name: "Poster", data: font, weight: 800 as const, style: "normal" as const }] } : {}) },
  );
}

interface Card { kicker: string; title: string; sub?: string; photos: string[]; cta: string }

async function cardFor(kind: string, id: string): Promise<Card | null> {
  if (kind === "s") {
    const p = await getSharedPage(id);
    if (!p) return null;
    if (p.kind === "board") {
      return { kicker: p.boardId ? `A BOARD BY ${p.owner.name.toUpperCase()}` : "LIFE BOARD", title: p.boardId ? p.name : `${p.owner.name}'s Life Board`, sub: p.counts.saved < 2 ? undefined : `${p.counts.saved} things to try${p.counts.tried ? `, ${p.counts.tried} tried` : ""}`, photos: p.tiles.map((t) => t.image).filter(Boolean).slice(0, 4) as string[], cta: "Make your own" };
    }
    return null; // plans have their own poster, above
  }
  if (kind === "event") {
    const e = await getEvent(id, "guest");
    if (!e) return null;
    // The card can't show a photo credit, so photos that need one are left out.
    const places = (await allPublished(id.startsWith("tor_") ? "toronto" : "london")).map((a) => ({ ...a, media: { ...a.media, url: photoOf(a), site: undefined } }));
    const photo = eventPhoto({ ...e, imageUrl: e.imageCredit ? undefined : e.imageUrl }, places);
    return { kicker: e.partner ? "LIVELY PARTNER" : e.hosted ? "HOSTED BY LIVELY" : "WHAT'S ON", title: e.title, sub: [dateLabel(e.startsOn, e.endsOn), e.venue].filter(Boolean).join(" · "), photos: [photo.src], cta: "Who's going? See on Lively" };
  }
  if (kind === "activity") {
    const a = await getActivity(id);
    if (!a) return null;
    const img = photoOf(a);
    return { kicker: "TRY THIS", title: a.title, sub: [a.costText, a.address].filter(Boolean).join(" · ") || a.summary.slice(0, 90), photos: img ? [img] : [], cta: "Find your next first" };
  }
  if (kind === "g") {
    const g = await getGuide(id, null);
    if (!g) return null;
    return { kicker: g.kind === "day" ? "DAY PLAN" : "GUIDE", title: g.title, sub: `${g.stops.length} spot${g.stops.length === 1 ? "" : "s"} by @${g.author.username}${g.city !== "any" ? ` · ${CITIES[g.city].name}` : ""}`, photos: g.stops.map((x) => x.photo).filter(Boolean).slice(0, 4) as string[], cta: "Save the guide" };
  }
  if (kind === "join") {
    const who = await inviterByCode(id);
    if (!who) return null;
    return { kicker: "YOU'RE INVITED", title: `${who.name} invited you to Lively`, sub: "Find new things to try, and people to try them with", photos: [], cta: "Join free" };
  }
  if (kind === "year") {
    // No friends' names beyond whose board it is: this picture shows wherever the link is pasted.
    const y = await yearPreview(id, null);
    if (!y) return null;
    return { kicker: String(YEAR), title: y.name, sub: `${firstName(y.from.name)} wants you on it. Add your goals and cheer each other on.`, photos: [], cta: "Join the board" };
  }
  if (kind === "c") {
    const c = communityBySlug(id);
    if (!c) return null;
    return { kicker: c.kind === "campus" ? "FOR STUDENTS" : "FOR YOU", title: `Lively for ${c.people}`, sub: `New things to try around ${CITIES[c.city].name}`, photos: [], cta: "Join free" };
  }
  return null;
}

/** 1200 x 630 link preview for share pages, events, ideas, invites and campus pages. */
export async function GET(req: Request, ctx: Ctx) {
  const { kind, id } = await ctx.params;
  if (kind === "s") {
    const poster = await planPoster(id, req.url);
    if (poster) return poster;
  }
  const card = await cardFor(kind, id).catch(() => null);
  if (!card) return new Response("Not found", { status: 404 });
  const [logo, ...photos] = await Promise.all([dataUrl("/brand/lively-logo.png", req.url), ...card.photos.slice(0, 4).map((p) => dataUrl(p, req.url))]);
  const pics = photos.filter(Boolean) as string[];
  const size = card.title.length > 60 ? 50 : card.title.length > 36 ? 60 : 72;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: CREAM, color: FOREST }}>
        {pics.length > 0 && (
          <div style={{ width: 560, height: 630, display: "flex", flexWrap: "wrap", background: FOREST }}>
            {pics.length >= 4
              ? pics.slice(0, 4).map((p, i) => <img key={i} src={p} width={280} height={315} style={{ objectFit: "cover" }} alt="" />)
              : <img src={pics[0]} width={560} height={630} style={{ objectFit: "cover" }} alt="" />}
          </div>
        )}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "56px 56px 48px", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: -120, right: -120, width: 320, height: 320, borderRadius: 999, background: LIME, display: "flex" }} />
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 6, marginTop: 24 }}>{card.kicker}</div>
          <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.08, marginTop: 20, letterSpacing: -1 }}>{card.title}</div>
          {card.sub && <div style={{ display: "flex", fontSize: 30, marginTop: 22, color: "#2d5a4b" }}>{card.sub}</div>}
          <div style={{ display: "flex", flex: 1 }} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            {logo ? <img src={logo} width={164} height={48} alt="" /> : <div style={{ display: "flex", fontSize: 44, fontWeight: 800 }}>lively</div>}
            <div style={{ display: "flex", fontSize: 22, fontWeight: 700, background: FOREST, color: "#fff", padding: "12px 20px", borderRadius: 999, whiteSpace: "nowrap", marginLeft: 16 }}>{card.cta}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "cache-control": "public, max-age=600, s-maxage=600" } },
  );
}
