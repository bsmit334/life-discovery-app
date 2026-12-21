import Nav from "@/components/Nav";
import Reels from "@/components/Reels";
import { requirePageUser } from "@/lib/session";
import { getPost, reelsFeed } from "@/lib/social";
import { withFeaturedPosts } from "@/lib/placements";
import { currentCityId } from "@/lib/city";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const u = await requirePageUser({ next: "/reels" });
  const { start } = await searchParams;
  return (
    <main className="reels-page">
      <Nav admin={u.role === "admin"} name={u.name} immersive />
      <Reels posts={await withFeaturedPosts(await reelsFeed(u.id, { startId: start }), u.id, await currentCityId(), (id) => getPost(id, u.id))} meId={u.id} />
    </main>
  );
}
