import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Nav from "@/components/Nav";
import ProfileView from "@/components/ProfileView";
import { GUEST_ID, loginUrl, pageViewer } from "@/lib/session";
import { getProfile, profilePosts } from "@/lib/social";
import { getEarningIds, hasPublicPage, recordPageVisit } from "@/lib/creators";
import { creatorDisclosure } from "@/lib/creatorEarn";
import { guidesBy } from "@/lib/creatorGuides";
import { boardForViewer, getBoardVisibility } from "@/lib/sharing";
import { cityToday, nightLabel, visiblePlansOf } from "@/lib/going";
import { taggedPosts } from "@/lib/interact";
import { boardsForViewer, designedBoard } from "@/lib/boards";
import { officialPlacesOf } from "@/lib/business";
import { nextDates, pageSections } from "@/lib/pages";
import { highlightsFor } from "@/lib/highlights";
import { storageMode } from "@/lib/storage";
import { storyRingOf } from "@/lib/stories";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string; board?: string; section?: string }> };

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
  // Visitors who aren't signed in see posts and links only: boards and plans stay for members.
  const [designed, board, plans, vis, others] = u
    ? await Promise.all([
      designedBoard(data.profile.id, u.id),
      boardForViewer(data.profile.id, u.id),
      visiblePlansOf(data.profile.id, u.id),
      data.isMe ? getBoardVisibility(u.id) : Promise.resolve(null),
      boardsForViewer(data.profile.id, u.id),
    ])
    : [null, null, [], null, []];
  // Your own private boards aren't on your profile: it shows what others can see.
  const shownBoards = others.filter((b) => b.visibility !== "private");
  // While your board is private, your profile shows you what you'd be sharing.
  const look = designed ?? (data.isMe && u && vis?.visibility === "private" ? await designedBoard(u.id, u.id, { plans: false }) : null);
  const myBoards = data.isMe ? others.filter((b) => !b.style.album).map((b) => ({ id: b.id, name: b.name, visibility: b.visibility })) : [];
  const tab = sp.tab === "videos" ? "videos" : sp.tab === "archive" && data.isMe ? "archive" : sp.tab === "board" && (board || shownBoards.length) ? "board" : sp.tab === "tagged" && u ? "tagged" : "posts";
  const sections = data.profile.accountType === "business" ? await pageSections(data.profile.id, viewerId) : [];
  const openSection = sections.some((s) => s.id === sp.section) ? sp.section : undefined;
  if (tab === "posts") await recordPageVisit("profile", data.profile.id, data.profile.id, u?.id ?? null);
  const today = cityToday();
  const links = hasPublicPage(data.profile) ? data.profile.links ?? [] : [];
  const disclosure = data.profile.accountType === "creator" ? creatorDisclosure(data.profile.username, links.map((l) => l.url), await getEarningIds(data.profile.id)) : [];
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <ProfileView {...data} officialFor={await officialPlacesOf(data.profile.id)} tab={tab} sections={sections} openSection={openSection} nextUp={nextDates(sections, 1)[0]}
        posts={tab === "board" || openSection ? [] : tab === "tagged" ? await taggedPosts(data.profile.id, viewerId) : await profilePosts(data.profile.username, viewerId, tab)}
        board={board} designed={look} myBoards={myBoards} boardVisibility={vis?.visibility} otherBoards={shownBoards} openBoard={sp.board} plans={plans.map((p) => ({ ...p, when: nightLabel(p.night, today) }))}
        links={links} disclosure={disclosure} guest={!u}
        guides={data.profile.accountType === "creator" ? (await guidesBy(data.profile.id, u?.id ?? null)).map((g) => ({ id: g.id, title: g.title, photo: g.stops.find((s) => s.photo)?.photo, stops: g.stops.length, kind: g.kind, draft: g.status !== "published" })) : []}
        highlights={await highlightsFor(data.profile.id, viewerId)} storyRing={u ? await storyRingOf(u.id, data.profile.username) : null} uploads={storageMode() !== "off"} admin={u?.role === "admin"} />
    </main>
  );
}
