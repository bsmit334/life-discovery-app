import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import PostCard from "@/components/PostCard";
import { requirePageUser } from "@/lib/session";
import { getPost, getProfile } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePageUser();
  const post = await getPost((await params).id, u.id);
  if (!post) notFound();
  const author = await getProfile(post.author.username, u.id);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <PostCard initial={post} meId={u.id} isFollowing={!!author?.isFollowing} />
    </main>
  );
}
