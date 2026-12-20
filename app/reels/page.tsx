import Nav from "@/components/Nav";
import Reels from "@/components/Reels";
import { requirePageUser } from "@/lib/session";
import { reelsFeed } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const u = await requirePageUser();
  const { start } = await searchParams;
  return (
    <main className="reels-page">
      <Nav admin={u.role === "admin"} name={u.name} immersive />
      <Reels posts={await reelsFeed(u.id, { startId: start })} meId={u.id} />
    </main>
  );
}
