import { pictureOf } from "@/lib/postMedia";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Nav from "@/components/Nav";
import PostCard from "@/components/PostCard";
import CreatorBookLinks from "@/components/CreatorBookLinks";
import { GUEST_ID, loginUrl, pageViewer } from "@/lib/session";
import { getPost, getProfile } from "@/lib/social";
import { getEarningIds, hasPublicPage, recordPageVisit, recordPostView } from "@/lib/creators";
import PostSocial from "@/components/PostSocial";
import { skillsOfPosts } from "@/lib/skillVideos";
import { teasersFor } from "@/lib/postMore";
import { myReactions, postTags } from "@/lib/interact";
import { listComments, type CommentList } from "@/lib/comments";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

/** Posts by creators and businesses are public (shared on Instagram or TikTok, they open for anyone).
 * Posts by personal accounts stay visible to signed-in members only. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).id, GUEST_ID);
  if (!post || !hasPublicPage(post.author)) return { title: "Lively", robots: { index: false } };
  const title = `@${post.author.username}${post.activityTitle ? ` at ${post.activityTitle}` : ""} · Lively`;
  const description = post.caption.slice(0, 180) || `A post by ${post.author.name} on Lively.`;
  const image = pictureOf(post);
  return {
    title, description,
    alternates: { canonical: `/p/${post.id}` },
    openGraph: { title, description, type: "article", url: `/p/${post.id}`, images: image ? [{ url: image }] : undefined, videos: post.mediaKind === "video" ? [{ url: post.mediaUrl }] : undefined },
    twitter: { card: image ? "summary_large_image" : "summary", title, description },
  };
}

export default async function Page({ params }: Props) {
  const id = (await params).id;
  const { user: u, id: viewerId } = await pageViewer();
  const post = await getPost(id, viewerId);
  if (!post) {
    if (!u) redirect(loginUrl(`/p/${id}`));
    notFound();
  }
  if (!u && !hasPublicPage(post.author)) redirect(loginUrl(`/p/${id}`));
  if (u) await recordPostView(post.id, u.id);
  await recordPageVisit("post", post.id, post.author.id, u?.id ?? null);
  const author = u ? await getProfile(post.author.username, u.id) : null;
  // Tags, comments and reactions are for signed-in members.
  const [tags, comments, reacted] = u
    ? await Promise.all([postTags(post.id, u.id), listComments(post.id, u.id), myReactions(u.id, "post", [post.id])])
    : [[], { available: false, comments: [], canComment: false, mine: false } as CommentList, {} as Record<string, string>];
  const [skillsBy, more] = await Promise.all([skillsOfPosts([post.id]), teasersFor([post.id])]);
  const skills = skillsBy[post.id] ?? [];
  const ids = post.author.accountType === "creator" && post.activityId && post.activityTitle ? await getEarningIds(post.author.id) : {};
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <PostCard initial={{ ...post, more: more[post.id] }} meId={u?.id ?? GUEST_ID} isFollowing={!!author?.isFollowing} guest={!u}
        extra={<>
          {skills.length > 0 && <div className="skill-list">{skills.map((s) => <Link key={s.id} prefetch={false} className="chip" href={`/skills/${s.id}`}>{s.name} ›</Link>)}</div>}
          {post.activityId && post.activityTitle && <CreatorBookLinks username={post.author.username} postId={post.id} activityId={post.activityId} activityTitle={post.activityTitle} ids={ids} />}
        </>}>
        {u && <PostSocial postId={post.id} mine={post.userId === u.id} meId={u.id} tags={tags} comments={comments} myReaction={reacted[post.id]} />}
      </PostCard>
    </main>
  );
}
