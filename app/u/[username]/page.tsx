import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Nav from "@/components/Nav";
import ProfileView from "@/components/ProfileView";
import { loginUrl, pageViewer } from "@/lib/session";
import { getProfile, movedTo, profilePosts, publicProfile } from "@/lib/social";
import { getEarningIds, hasPublicPage, recordPageVisit } from "@/lib/creators";
import { creatorDisclosure } from "@/lib/creatorEarn";
import { guidesBy } from "@/lib/creatorGuides";
import { boardForViewer, getBoardVisibility } from "@/lib/sharing";
import { cityToday, nightLabel, visiblePlansOf } from "@/lib/going";
import { taggedPosts } from "@/lib/interact";
import { boardAccess, boardsForViewer, designedBoard } from "@/lib/boards";
import { officialPlacesOf } from "@/lib/business";
import { nextDates, pageSections } from "@/lib/pages";
import { highlightsFor } from "@/lib/highlights";
import { storageMode } from "@/lib/storage";
import { storyRingOf } from "@/lib/stories";
import { afterPage } from "@/lib/afterPage";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }>; searchParams: Promise<{ tab?: string; board?: string; section?: string }> };

/** Creator and business pages are public, so a link in an Instagram or TikTok bio works for everyone.
 * Personal profiles stay visible to signed-in members only. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const username = decodeURIComponent((await params).username);
  const p = await publicProfile(username);
  if (!p || !hasPublicPage(p)) return { title: "Lively", robots: { index: false } };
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
  if (!data) {
    const now = await movedTo(decodeURIComponent(username), viewerId);
    if (!now) notFound();
    const q = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
    redirect(`/u/${now}${q ? `?${q}` : ""}`);
  }
  if (!u && !hasPublicPage(data.profile)) redirect(loginUrl(path));
  const { id, username: name, accountType } = data.profile;
  const business = accountType === "business", creator = accountType === "creator";
  const links = hasPublicPage(data.profile) ? data.profile.links ?? [] : [];
  // Everything below is asked for at once: one after another, each trip to the database made the page wait again.
  const others = u ? boardsForViewer(id, u.id) : Promise.resolve([]);
  const board = u ? boardForViewer(id, u.id) : Promise.resolve(null);
  const vis = u && data.isMe ? getBoardVisibility(u.id) : Promise.resolve(null);
  const sectionsFor = business ? pageSections(id, viewerId) : Promise.resolve([]);
  // Your own private boards aren't on your profile: it shows what others can see.
  const shown = async () => (await others).filter((b) => b.visibility !== "private");
  const tabFor = async () => sp.tab === "videos" ? "videos" : sp.tab === "archive" && data.isMe ? "archive" : sp.tab === "board" && ((await board) || (await shown()).length) ? "board" : sp.tab === "tagged" && u ? "tagged" : "posts";
  const openFor = async () => (sp.section && (await sectionsFor).some((s) => s.id === sp.section) ? sp.section : undefined);
  // Visitors who aren't signed in see posts and links only: boards and plans stay for members.
  const [look, tiles, plans, visibility, allBoards, shownBoards, sections, tab, openSection, posts, officialFor, earning, guides, highlights, storyRing, access] = await Promise.all([
    // While your board is private, your profile shows you what you'd be sharing.
    u ? designedBoard(id, u.id).then(async (d) => d ?? (data.isMe && (await vis)?.visibility === "private" ? designedBoard(u.id, u.id, { plans: false }) : null)) : null,
    board, u ? visiblePlansOf(id, u.id) : [], vis, others, shown(), sectionsFor, tabFor(), openFor(),
    Promise.all([tabFor(), openFor()]).then(([t, open]) => (t === "board" || open ? [] : t === "tagged" ? taggedPosts(id, viewerId) : profilePosts(name, viewerId, t))),
    officialPlacesOf(id),
    creator ? getEarningIds(id) : null,
    creator ? guidesBy(id, u?.id ?? null) : [],
    highlightsFor(id, viewerId),
    u ? storyRingOf(u.id, name) : null,
    u && data.isMe ? tabFor().then((t) => (t === "board" ? boardAccess(u.id) : null)) : null,
  ]);
  const myBoards = data.isMe ? allBoards.filter((b) => !b.style.album).map((b) => ({ id: b.id, name: b.name, visibility: b.visibility })) : [];
  const keptPhotos = Object.fromEntries((access?.boards ?? []).filter((b) => b.photos > 0 && !b.pics && b.visibility !== "private").map((b) => [b.id ?? "", b.photos]));
  if (tab === "posts") afterPage(() => recordPageVisit("profile", id, id, u?.id ?? null));
  const disclosure = earning ? creatorDisclosure(name, links.map((l) => l.url), earning) : [];
  const today = cityToday();
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <ProfileView {...data} officialFor={officialFor} tab={tab} sections={sections} openSection={openSection} nextUp={nextDates(sections, 1)[0]}
        posts={posts}
        board={tiles} designed={look} myBoards={myBoards} keptPhotos={keptPhotos} boardVisibility={visibility?.visibility} otherBoards={shownBoards} openBoard={sp.board} plans={plans.map((p) => ({ ...p, when: nightLabel(p.night, today) }))}
        links={links} disclosure={disclosure} guest={!u}
        guides={guides.map((g) => ({ id: g.id, title: g.title, photo: g.stops.find((s) => s.photo)?.photo, stops: g.stops.length, kind: g.kind, draft: g.status !== "published" }))}
        highlights={highlights} storyRing={storyRing} uploads={storageMode() !== "off"} admin={u?.role === "admin"} />
    </main>
  );
}
