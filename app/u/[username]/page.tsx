import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import ProfileView from "@/components/ProfileView";
import { requirePageUser } from "@/lib/session";
import { getProfile, profilePosts } from "@/lib/social";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string }> }) {
  const u = await requirePageUser();
  const { username } = await params;
  const sp = await searchParams;
  const data = await getProfile(decodeURIComponent(username), u.id);
  if (!data) notFound();
  const tab = sp.tab === "videos" ? "videos" : sp.tab === "archive" && data.isMe ? "archive" : "posts";
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <ProfileView {...data} tab={tab} posts={await profilePosts(data.profile.username, u.id, tab)} />
    </main>
  );
}
