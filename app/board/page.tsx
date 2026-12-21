import Board from "@/components/Board";
import Nav from "@/components/Nav";
import { requirePageUser } from "@/lib/session";
import { listBoard, getActivity, listReflections, getFeed } from "@/lib/services";
import { getPost } from "@/lib/social";
import LifeDesign from "@/components/LifeDesign";
import { LIFE_AREAS, listGoals } from "@/lib/plans";
import { getBoardStyle } from "@/lib/boardStyle";
import { storageMode } from "@/lib/storage";
import { listJourneyPhotos } from "@/lib/journey";
import { currentCityId } from "@/lib/city";
import Journey from "@/components/Journey";
import BoardStarter from "@/components/BoardStarter";
import ShareLinkPanel from "@/components/ShareLinkPanel";
import { myShareLink } from "@/lib/growth";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; welcome?: string }> }) {
  const sp = await searchParams;
  const u = await requirePageUser();
  const items = await Promise.all(
    (await listBoard(u.id)).map(async (b) => {
      const activity = b.activityId ? await getActivity(b.activityId, u.id).catch(() => null) : null;
      const post = b.postId ? await getPost(b.postId, u.id).catch(() => null) : null;
      return { ...b, activity, cover: post ? { kind: post.mediaKind, url: post.mediaUrl, href: `/p/${post.id}` } : null };
    }),
  );
  const [goals, style, reflections, journey, shareLink] = await Promise.all([listGoals(u.id), getBoardStyle(u.id), listReflections(u.id), listJourneyPhotos(u.id), myShareLink(u.id, "board")]);
  // Journey: everything you've tried, with your notes and your own photos.
  const byId = new Map(items.map((b) => [b.id, b]));
  const journeyRows = await Promise.all(reflections.map(async (r) => {
    const b = r.boardItemId ? byId.get(r.boardItemId) : undefined;
    const a = b?.activity ?? (r.activityId ? await getActivity(r.activityId, u.id).catch(() => null) : null);
    const [lead, ...rest] = r.text.split(": ");
    const custom = !b && !a && rest.length > 0;
    return { ...r, title: b?.title ?? a?.title ?? (custom ? lead : "An experience"), text: custom ? rest.join(": ") : r.text, media: a?.media };
  }));
  // A nearly empty board gets picks to save right here, so a new member starts on the board.
  // First picks are what a new board is built from, so show ones with a real photo (not a map tile).
  const realPhoto = (m: { kind: string; mapTile?: boolean; url?: string; site?: unknown }) => m.kind !== "placeholder" && !m.mapTile && !!(m.url || m.site);
  const starter = items.length < 3 ? (await getFeed(u.id, await currentCityId()).catch(() => [])).filter((r) => realPhoto(r.activity.media)).slice(0, 6) : [];
  const tab = sp.tab === "journey" || sp.tab === "design" ? sp.tab : "board";
  return (
    <main className="page board-page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <Board
        initial={items}
        name={u.name}
        style={style.style}
        styleSaved={style.available}
        reflections={reflections}
        journeyPhotos={journey.photos}
        uploads={storageMode() !== "off"}
        initialTab={tab}
        journey={<Journey embedded reflections={journeyRows} photos={journey.photos} photosOn={journey.available && storageMode() !== "off"} />}
        starter={starter.length ? <BoardStarter recs={starter} have={items.length} welcome={sp.welcome === "1"} /> : undefined}
        share={<ShareLinkPanel kind="board" token={shareLink?.token} title={`${u.name}'s Life Board`} />}
        design={<LifeDesign initial={goals.goals} available={goals.available} areas={LIFE_AREAS.map((a) => ({ ...a }))} />}
      />
    </main>
  );
}
