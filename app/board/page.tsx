import Board from "@/components/Board";
import Nav from "@/components/Nav";
import { requirePageUser } from "@/lib/session";
import { boardPlacesOn, listBoard, getActivity, listReflections, getFeed } from "@/lib/services";
import { postCovers } from "@/lib/social";
import type { PostView } from "@/lib/types";
import LifeDesign from "@/components/LifeDesign";
import { LIFE_AREAS, listGoals } from "@/lib/plans";
import { getBoardStyle } from "@/lib/boardStyle";
import { storageMode } from "@/lib/storage";
import { listJourneyPhotos } from "@/lib/journey";
import { currentCityId } from "@/lib/city";
import Journey from "@/components/Journey";
import BoardStarter from "@/components/BoardStarter";
import { myShareLink } from "@/lib/growth";
import { listBoards, othersOnBoard } from "@/lib/boards";
import { listPieces } from "@/lib/boardBlocks";
import { journalPeeks } from "@/lib/journalStore";
import { trainedDays } from "@/lib/workoutStore";
import { cityToday } from "@/lib/dates";
import { albumPeeks, listPhotos } from "@/lib/boardPhotos";
import { listNotes } from "@/lib/photoNotes";
import { REELS_KEY, sectionKey } from "@/lib/boardTheme";
import { slidesOf } from "@/lib/postMedia";
import { myYear } from "@/lib/yearBoards";
import { getBoardVisibility } from "@/lib/sharing";
import { helperLink } from "@/lib/helper";
import BoardSwitcher, { ShareBoardPromo } from "@/components/board/BoardSwitcher";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 60; // kept a while after a visit: lib/keptPages.ts

const coverOf = (p?: PostView) => (p ? { kind: p.mediaKind, url: p.mediaUrl, still: slidesOf(p)[0].poster, href: `/p/${p.id}` } : null);

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string; tab?: string; welcome?: string; b?: string; invite?: string; design?: string; who?: string; journal?: string; book?: string; share?: string; save?: string }> }) {
  const sp = await searchParams;
  // A link to one board (an invite, a notification) still opens that board after logging in.
  const asked = new URLSearchParams(Object.entries(sp).filter((x): x is [string, string] => typeof x[1] === "string")).toString();
  const u = await requirePageUser({ next: `/board${asked ? `?${asked}` : ""}` });
  // Asked for all at once: one after another, each trip to the database made the page wait again.
  const boardsFor = listBoards(u.id);
  // Another of your boards, if you picked one; otherwise your personal board.
  const picked = async () => (sp.b ? (await boardsFor).boards.find((b) => b.id === sp.b) ?? null : null);
  const [items, goals, style, reflections, journey, shareLink, other, vis, year, current, plan, album, books, trained, peeks, placesOn, helper] = await Promise.all([
    listBoard(u.id).then(async (saved) => {
      const covers = postCovers(saved.flatMap((b) => b.postId ?? []), u.id).catch(() => new Map<string, PostView>());
      return Promise.all(saved.map(async (b) => {
        const activity = b.activityId ? await getActivity(b.activityId, u.id).catch(() => null) : null;
        return { ...b, activity, cover: coverOf(b.postId ? (await covers).get(b.postId) : undefined) };
      }));
    }),
    listGoals(u.id), getBoardStyle(u.id), listReflections(u.id), listJourneyPhotos(u.id), myShareLink(u.id, "board", sp.b || undefined), boardsFor, getBoardVisibility(u.id), myYear(u.id),
    picked(), picked().then((b) => listPieces(u.id, b?.id ?? null)), picked().then((b) => listPhotos(u.id, b?.id ?? null)), journalPeeks(u.id), trainedDays(u.id),
    boardsFor.then((o) => albumPeeks(u.id, o.boards.filter((b) => b.style.album).map((b) => b.id))), boardPlacesOn(), helperLink(u),
  ]);
  const section = sp.s === REELS_KEY ? REELS_KEY : typeof sp.s === "string" ? sectionKey(sp.s) || null : null;
  // On a board you share with friends, their saves on it too: titles, photos and the idea only.
  const theirs = current ? await othersOnBoard(u.id, current) : [];
  // Notes on photos, for the pieces this person can see here.
  const look = current ? current.style : style.style;
  const notes = await listNotes(u.id, current?.id ?? null, [...(current ? current.itemIds : items.map((b) => b.id)), ...look.cards.map((c) => c.id), ...album.photos.map((p) => p.id)]);
  const theirCovers = await postCovers(theirs.flatMap((r) => r.post_id ?? []), u.id).catch(() => new Map<string, PostView>());
  const others = await Promise.all(theirs.map(async (r) => {
    const activity = r.activity_id ? await getActivity(r.activity_id, u.id).catch(() => null) : null;
    return {
      id: r.id as string, userId: r.user_id as string, title: r.title as string, theme: r.theme as string, state: r.state, activityId: r.activity_id ?? undefined, postId: r.post_id ?? undefined,
      notes: "", links: [] as string[], isPrivate: true as const,
      createdAt: new Date(r.created_at).toISOString(), updatedAt: new Date(r.updated_at).toISOString(), addedBy: r.added_by as string,
      activity, cover: coverOf(theirCovers.get(r.post_id)),
    };
  }));
  // Journey: everything you've tried, with your notes and your own photos.
  const byId = new Map(items.map((b) => [b.id, b]));
  const journeyRows = await Promise.all(reflections.map(async (r) => {
    const b = r.boardItemId ? byId.get(r.boardItemId) : undefined;
    const a = b?.activity ?? (r.activityId ? await getActivity(r.activityId, u.id).catch(() => null) : null);
    const [lead, ...rest] = r.text.split(": ");
    const custom = !b && !a && rest.length > 0;
    return { ...r, title: b?.title ?? a?.title ?? (custom ? lead : "An experience"), text: custom ? rest.join(": ") : r.text, media: a?.media };
  }));
  // What you tried and what you'd planned, by day, so a journal page can offer it to write about.
  const did = [
    ...journeyRows.map((r) => ({ day: cityToday(new Date(r.createdAt)), title: r.title, tried: true })),
    ...items.filter((b) => b.planDate && b.planDate <= cityToday() && b.state !== "tried" && b.state !== "ongoing").map((b) => ({ day: b.planDate!, title: b.title, tried: false })),
  ];
  // A nearly empty board gets picks to save right here, so a new member starts on the board.
  // First picks are what a new board is built from, so show ones with a real photo (not a map tile).
  const realPhoto = (m: { kind: string; mapTile?: boolean; url?: string; site?: unknown }) => m.kind !== "placeholder" && !m.mapTile && !!(m.url || m.site);
  const starter = items.length < 3 ? (await getFeed(u.id, await currentCityId()).catch(() => [])).filter((r) => realPhoto(r.activity.media)).slice(0, 6) : [];
  const tab = sp.tab === "journey" || sp.tab === "design" || sp.tab === "plan" ? sp.tab : "board";
  return (
    <main className="page board-page">
      <Nav admin={u.role === "admin"} name={u.name} />
      {other.available && <BoardSwitcher boards={other.boards.map((b) => ({ id: b.id, name: b.name, visibility: b.visibility, ownerName: b.role === "editor" ? b.owner.name : null, editors: b.editors.length, album: !!b.style.album }))} albumsOn={album.available} year={year.available ? year : null} current={current?.id ?? null} main={vis.visibility} mainName={style.style.title} username={u.username} />}
      <Board
        key={current?.id ?? "personal"}
        boards={other.boards.map((b) => ({ id: b.id, name: b.name, visibility: b.visibility, itemIds: b.itemIds, role: b.role, owner: b.owner, editors: b.editors, album: !!b.style.album, peek: peeks[b.id] ?? null }))}
        others={others}
        pieces={plan.pieces}
        journals={plan.available && books.available ? books.peeks : null}
        did={did}
        askJournal={typeof sp.journal === "string" ? sp.journal : null}
        trained={plan.available ? trained : null}
        askBook={typeof sp.book === "string" ? sp.book : null}
        piecesOn={plan.available}
        placesOn={placesOn}
        helper={helper}
        album={album.photos}
        photoNotes={notes}
        albumOn={album.available}
        askInvite={sp.invite === "1" && current?.role === "owner"}
        askDesign={sp.design === "1" && !!current}
        askWho={sp.who === "1" || sp.who === "look" || sp.who === "pics"}
        askPics={sp.who === "pics"}
        askLook={sp.who === "look"}
        initialSection={section}
        me={u.id}
        current={current?.id ?? null}
        boardsOn={other.available}
        personalVisibility={vis.visibility}
        username={u.username}
        initial={items}
        name={u.name}
        style={look}
        styleSaved={style.available}
        reflections={reflections}
        journeyPhotos={journey.photos}
        uploads={storageMode() !== "off"}
        initialTab={(current || section) && tab !== "plan" ? "board" : tab}
        journey={<Journey embedded reflections={journeyRows} photos={journey.photos} photosOn={journey.available && storageMode() !== "off"} />}
        starter={starter.length ? <BoardStarter recs={starter} have={items.length} welcome={sp.welcome === "1"} photosOn={album.available} /> : undefined}
        share={other.available && other.boards.length === 0 ? <div className="board-share"><ShareBoardPromo /></div> : undefined}
        shareToken={shareLink?.token}
        askShare={sp.share === "1"}
        askSave={sp.save === "1"}
        design={<LifeDesign initial={goals.goals} available={goals.available} areas={LIFE_AREAS.map((a) => ({ ...a }))} />}
      />
    </main>
  );
}
