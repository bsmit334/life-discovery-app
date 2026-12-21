import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Nav from "@/components/Nav";
import ProfileView from "@/components/ProfileView";
import { GUEST_ID, loginUrl, pageViewer } from "@/lib/session";
import { getProfile, profilePosts } from "@/lib/social";
import { hasPublicPage, recordPageVisit } from "@/lib/creators";
import { creatorDisclosure } from "@/lib/creatorEarn";
import { getEarningIds } from "@/lib/creators";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string }> };

/** Creator and business pages are public, so a link in an Instagram or TikTok bio works for everyone.
 * Personal profiles stay visible to signed-in members only. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const username = decodeURIComponent((await params).username);
  const data = await getProfile(username, GUEST_ID);
  if (!data || !hasPublicPage(data.profile)) return { title: "Lively", robots: { index: false } };
  const p = data.profile;
  const title = `${p.name} (@${p.username}) · Lively`;
  const description = p.bio || `${p.name}'s favourite places and things to try, on Lively.`;
  return {
    title, description,
    alternates: { canonical: `/u/${p.username}` },
    openGraph: { title, description, type: "profile", url: `/u/${p.username}`, images: p.avatarUrl ? [{ url: p.avatarUrl }] : undefined },
    twitter: { card: "summary", title, description },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { username } = await params;
  const path = `/u/${username}`;
  const { user: u, id: viewerId } = await pageViewer();
  const sp = await searchParams;
  const data = await getProfile(decodeURIComponent(username), viewerId);
  if (!data) notFound();
  if (!u && !hasPublicPage(data.profile)) redirect(loginUrl(path));
  const tab = sp.tab === "videos" ? "videos" : sp.tab === "archive" && data.isMe ? "archive" : "posts";
  if (tab === "posts") await recordPageVisit("profile", data.profile.id, data.profile.id, u?.id ?? null);
  const posts = await profilePosts(data.profile.username, viewerId, tab);
  const links = hasPublicPage(data.profile) ? data.profile.links ?? [] : [];
  const disclosure = data.profile.accountType === "creator" ? creatorDisclosure(data.profile.username, links.map((l) => l.url), await getEarningIds(data.profile.id)) : [];
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <ProfileView {...data} tab={tab} posts={posts} links={links} disclosure={disclosure} guest={!u} />
    </main>
  );
}
