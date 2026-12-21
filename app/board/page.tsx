import Board from "@/components/Board";
import Nav from "@/components/Nav";
import { requirePageUser } from "@/lib/session";
import { listBoard, getActivity } from "@/lib/services";
import { getPost } from "@/lib/social";
import LifeDesign from "@/components/LifeDesign";
import { LIFE_AREAS, listGoals } from "@/lib/plans";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const items = await Promise.all(
    (await listBoard(u.id)).map(async (b) => {
      const activity = b.activityId ? await getActivity(b.activityId, u.id) : null;
      const post = b.postId ? await getPost(b.postId, u.id) : null;
      return { ...b, activity, cover: post ? { kind: post.mediaKind, url: post.mediaUrl, href: `/p/${post.id}` } : null };
    }),
  );
  const goals = await listGoals(u.id);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <Board initial={items} top={<LifeDesign initial={goals.goals} available={goals.available} areas={LIFE_AREAS.map((a) => ({ ...a }))} />} />
    </main>
  );
}
