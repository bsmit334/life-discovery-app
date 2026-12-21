import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import ProfileView from "@/components/ProfileView";
import { requirePageUser } from "@/lib/session";
import { getProfile, profilePosts } from "@/lib/social";
import { boardForViewer, getBoardVisibility } from "@/lib/sharing";
import { cityToday, nightLabel, visiblePlansOf } from "@/lib/going";
import { taggedPosts } from "@/lib/interact";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string }> }) {
  const u = await requirePageUser();
  const { username } = await params;
  const sp = await searchParams;
  const data = await getProfile(decodeURIComponent(username), u.id);
  if (!data) notFound();
  const [board, plans, vis] = await Promise.all([
    boardForViewer(data.profile.id, u.id),
    visiblePlansOf(data.profile.id, u.id),
    data.isMe ? getBoardVisibility(u.id) : Promise.resolve(null),
  ]);
  const tab = sp.tab === "videos" ? "videos" : sp.tab === "archive" && data.isMe ? "archive" : sp.tab === "board" && board ? "board" : sp.tab === "tagged" ? "tagged" : "posts";
  const today = cityToday();
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <ProfileView {...data} tab={tab} posts={tab === "board" ? [] : tab === "tagged" ? await taggedPosts(data.profile.id, u.id) : await profilePosts(data.profile.username, u.id, tab)}
        board={board} boardVisibility={vis?.visibility} plans={plans.map((p) => ({ ...p, when: nightLabel(p.night, today) }))} />
    </main>
  );
}
