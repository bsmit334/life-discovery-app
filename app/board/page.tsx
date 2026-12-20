import Board from "@/components/Board";
import Nav from "@/components/Nav";
import { requirePageUser } from "@/lib/session";
import { listBoard, getActivity } from "@/lib/services";
import { getPost } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const items = await Promise.all(
    (await listBoard(u.id)).map(async (b) => {
      const activity = b.activityId ? await getActivity(b.activityId, u.id) : null;
      const post = !activity && b.postId ? await getPost(b.postId, u.id) : null;
      return { ...b, activity, cover: post ? { kind: post.mediaKind, url: post.mediaUrl, href: `/p/${post.id}` } : null };
    }),
  );
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <Board initial={items} />
    </main>
  );
}
