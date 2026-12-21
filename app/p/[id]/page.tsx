import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import PostCard from "@/components/PostCard";
import { requirePageUser } from "@/lib/session";
import { getPost, getProfile } from "@/lib/social";
import { recordPostView } from "@/lib/creators";
import PostSocial from "@/components/PostSocial";
import { listComments, myReactions, postTags } from "@/lib/interact";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePageUser();
  const post = await getPost((await params).id, u.id);
  if (!post) notFound();
  await recordPostView(post.id, u.id);
  const [author, tags, comments, reacted] = await Promise.all([
    getProfile(post.author.username, u.id), postTags(post.id, u.id), listComments(post.id, u.id), myReactions(u.id, "post", [post.id]),
  ]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <PostCard initial={post} meId={u.id} isFollowing={!!author?.isFollowing}>
        <PostSocial postId={post.id} mine={post.userId === u.id} meId={u.id} tags={tags} comments={comments.comments} available={comments.available} myReaction={reacted[post.id]} />
      </PostCard>
    </main>
  );
}
