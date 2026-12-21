import Board from "@/components/Board";
import Nav from "@/components/Nav";
import { requirePageUser } from "@/lib/session";
import { listBoard, getActivity, listReflections } from "@/lib/services";
import { getPost } from "@/lib/social";
import LifeDesign from "@/components/LifeDesign";
import { LIFE_AREAS, listGoals } from "@/lib/plans";
import { getBoardStyle } from "@/lib/boardStyle";
import { storageMode } from "@/lib/storage";
import { listJourneyPhotos } from "@/lib/journey";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const items = await Promise.all(
    (await listBoard(u.id)).map(async (b) => {
      const activity = b.activityId ? await getActivity(b.activityId, u.id).catch(() => null) : null;
      const post = b.postId ? await getPost(b.postId, u.id).catch(() => null) : null;
      return { ...b, activity, cover: post ? { kind: post.mediaKind, url: post.mediaUrl, href: `/p/${post.id}` } : null };
    }),
  );
  const [goals, style, reflections, journey] = await Promise.all([listGoals(u.id), getBoardStyle(u.id), listReflections(u.id), listJourneyPhotos(u.id)]);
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
        design={<LifeDesign initial={goals.goals} available={goals.available} areas={LIFE_AREAS.map((a) => ({ ...a }))} />}
      />
    </main>
  );
}
