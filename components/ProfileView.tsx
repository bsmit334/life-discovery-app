"use client";
import { shortName } from "@/lib/shortName";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import SendTo from "./messages/SendTo";
import { shareLink, shareMessage } from "@/lib/share";
import type { PostView, Profile, ProfileLink } from "@/lib/types";
import { AccountName } from "./AccountSwitcher";
import Avatar from "./Avatar";
import CreatorGuideCards, { type GuideCard } from "./CreatorGuideCards";
import ArrangeGrid from "./ArrangeGrid";
import { PostThumb } from "./PostThumb";
import Highlights from "./Highlights";
import StoryViewer, { firstUnseen } from "./stories/StoryViewer";
import type { StoryRing } from "@/lib/stories";
import { BannerArt, BannerEditor } from "./ProfileBanner";
import type { Highlight } from "@/lib/highlights";
import type { PageItem, PageSection } from "@/lib/pageKinds";
import SectionView, { AddSection, NextUp } from "./PageSections";
import Icon from "./Icon";
import type { SharedTile } from "@/lib/sharing";
import type { SharedBoard } from "@/lib/boards";
import { BoardAccessList } from "./board/BoardAccess";
import SharedBoardView from "./board/SharedBoardView";
import VideoStill from "./VideoStill";
import Img from "./Img";
import DesignBar from "./profile/DesignBar";
import DesignedPosts from "./profile/DesignedPosts";
import BarTint from "./BarTint";
import { coloursOf, fontOf, plainDesign, type ProfileDesign } from "@/lib/profileDesign";
import { REPORT_KINDS } from "@/lib/reportKinds";

type Tab = "posts" | "videos" | "archive" | "board" | "tagged";
const STATE = { curious: "Curious", want_to_try: "Want to try", planning: "Planning", tried: "Tried", ongoing: "Ongoing" } as const;
type Stats = { posts: number; followers: number; following: number };

/** Instagram-style profile: header with counts, bio and buttons, then a 3-column grid. */
export default function ProfileView({ profile, stats, isMe, isFollowing, followsMe = false, posts, tab, board = null, designed = null, myBoards = [], keptPhotos = {}, boardVisibility, otherBoards = [], openBoard, plans = [], blockedByMe = false, links = [], disclosure = [], guest, officialFor = [], highlights = [], uploads = false, admin = false, sections = [], openSection, nextUp, storyRing = null, guides = [], design: savedDesign = null }: {
  profile: Profile; stats: Stats; isMe: boolean; isFollowing: boolean; /** They follow you: following back makes you friends. */ followsMe?: boolean; posts: PostView[]; tab: Tab;
  /** Their Life Board the way they designed it, when they chose to show it like that. */ designed?: SharedBoard | null; /** On your own profile: every board you could show here. */ myBoards?: MyBoard[]; /** On your own profile: how many of your photos on each shared board others can't see ("": your Life Board). */ keptPhotos?: Record<string, number>;
  board?: SharedTile[] | null; boardVisibility?: "private" | "friends" | "public"; otherBoards?: SharedBoard[]; openBoard?: string; plans?: { title: string; href: string; when: string }[]; blockedByMe?: boolean;
  /** Link in bio (creator and business pages). */ links?: ProfileLink[]; disclosure?: string[];
  /** Locations this is the verified account for. */ officialFor?: { id: string; title: string }[];
  /** Their own layout and colours. Null: the standard grid. */ design?: ProfileDesign | null;
  /** Not signed in: follow and message ask them to sign up, and follower lists stay closed. */ guest?: boolean;
  /** A creator's guides, shown above the grid. */ guides?: GuideCard[];
  /** Their stories right now, if you may see them. */ storyRing?: StoryRing | null;
  /** A business page's own sections: schedule, events, products, featured. */ sections?: PageSection[]; openSection?: string; nextUp?: PageItem;
  highlights?: Highlight[]; /** Photo uploads are switched on. */ uploads?: boolean; admin?: boolean;
}) {
  const router = useRouter();
  const [menu, setMenu] = useState<null | "menu" | "report">(null);
  const [blocked, setBlocked] = useState(blockedByMe);
  const [reportKind, setReportKind] = useState("other");
  const [reportText, setReportText] = useState("");
  async function toggleBlock() {
    const next = !blocked;
    if (next && !confirmBlock) { setConfirmBlock(true); return; }
    try {
      await call(`/api/users/${profile.username}/block`, { block: next });
      setBlocked(next);
      if (next) { setFollowing(false); }
      setMenu(null);
      setConfirmBlock(false);
      setToast(next ? "Blocked. They can't see your profile, plans or board." : "Unblocked");
      setTimeout(() => setToast(""), 2400);
    } catch (e) {
      flash((e as Error).message);
    }
  }
  const [confirmBlock, setConfirmBlock] = useState(false);
  async function sendReport() {
    try {
      await call(`/api/users/${profile.username}/report`, { kind: reportKind, reason: reportText });
      setMenu(null);
      setReportText("");
      setToast("Thanks. Our team will look at it.");
      setTimeout(() => setToast(""), 2400);
    } catch (e) {
      flash((e as Error).message);
    }
  }
  const [following, setFollowing] = useState(isFollowing);
  const [followers, setFollowers] = useState(stats.followers);
  const [list, setList] = useState<null | { title: string; people: Profile[] | null }>(null);
  const [toast, setToast] = useState("");
  const [banner, setBanner] = useState(profile.banner);
  const [editBanner, setEditBanner] = useState(false);
  const [watching, setWatching] = useState(false);
  const [arranging, setArranging] = useState(false);
  /** The design being worked on. Only its owner sees it until it's saved. */
  const [draft, setDraft] = useState<ProfileDesign | null>(null);
  const [design, setDesign] = useState(savedDesign);
  const shown = draft ?? design;
  const colours = shown && coloursOf(shown), font = shown && fontOf(shown);
  const panel = colours ? "pd-panel" : undefined;
  const [adding, setAdding] = useState(false);
  const section = sections.find((s) => s.id === openSection);
  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2400); };
  async function takeDown(what: "banner" | "avatar" | "design") {
    try {
      await call("/api/admin/profile-picture", { username: profile.username, what });
      if (what === "banner") setBanner(undefined);
      if (what === "design") setDesign(null);
      setMenu(null);
      flash(what === "design" ? "Layout reset. They've been told." : "Taken down. They've been told.");
      router.refresh();
    } catch (e) {
      flash((e as Error).message);
    }
  }

  async function toggleFollow() {
    const next = !following;
    setFollowing(next);
    setFollowers((n) => n + (next ? 1 : -1));
    try {
      const r = await call<{ followers: number; notice?: string }>(`/api/users/${profile.username}/follow`, { follow: next });
      setFollowers(r.followers);
      if (r.notice) flash(r.notice);
      router.refresh(); // so going back to Reels doesn't show the old button
    } catch (e) {
      setFollowing(!next);
      setFollowers((n) => n + (next ? -1 : 1));
      flash((e as Error).message);
    }
  }
  async function openList(type: "followers" | "following") {
    if (guest) return;
    setList({ title: type === "followers" ? "Followers" : "Following", people: null });
    const people = await fetch(`/api/users/${profile.username}/follows?type=${type}`).then((r) => r.json()).catch(() => null);
    if (!people) { setList(null); return flash("Couldn't load that. Check your connection and try again."); }
    setList({ title: type === "followers" ? "Followers" : "Following", people: Array.isArray(people) ? people : [] });
  }
  const [sending, setSending] = useState(false);
  async function share() {
    if (!guest) {
      setMenu(null);
      return setSending(true);
    }
    const url = `${location.origin}/u/${profile.username}`;
    const result = await shareLink(url, `@${profile.username}`);
    const msg = result === "copied" ? "Profile link copied" : shareMessage(result, url);
    if (!msg) return;
    setToast(msg);
    setTimeout(() => setToast(""), result === "failed" ? 8000 : 1800);
  }

  const spots = profile.accountType === "person" ? [] : [...new Map(posts.filter((p) => p.activityId && p.activityTitle).map((p) => [p.activityId!, { id: p.activityId!, title: p.activityTitle! }])).values()].slice(0, 12);

  const tabs: { id: Tab; icon: string; label: string }[] = [
    { id: "posts", icon: "grid", label: "Posts" },
    { id: "videos", icon: "reels", label: "Reels" },
    ...(board || otherBoards.length ? [{ id: "board" as Tab, icon: "board", label: "Life Board" }] : []),
    ...(guest ? [] : [{ id: "tagged" as Tab, icon: "user", label: "Tagged" }]),
    ...(isMe ? [{ id: "archive" as Tab, icon: "archive", label: "Archive" }] : []),
  ];

  /** Your own photos stay yours until you say so, which can leave a board looking bare to others. Say why, and how to change it. */
  const hiddenPhotos = (id: string | null) => {
    const n = isMe ? keptPhotos[id ?? ""] ?? 0 : 0;
    return n > 0 && (
      <div className="shared-nudge">
        <p><b>{n === 1 ? "Your own photo on this board is" : `Your own ${n} photos on this board are`} hidden from others.</b> This is how it looks to them without {n === 1 ? "it" : "them"}.</p>
        <Link prefetch={false} href={`/board?${id ? `b=${id}&` : ""}who=pics`} className="btn primary sm">Show my photos too</Link>
      </div>
    );
  };
  return (
    <div className={`profile ${colours ? "pd-themed" : ""} ${font ? "pd-font" : ""}`}
      style={{ ...(colours && { "--pd-bg": colours.bg, "--pd-ink": colours.ink, "--pd-sub": colours.sub, "--pd-accent": colours.accent, "--pd-on-accent": colours.onAccent, "--pd-soft": colours.soft }), ...(font && { "--pd-font": font }) } as React.CSSProperties}>
      {colours && <><BarTint bg={colours.bg} /><div className="pd-back" aria-hidden /></>}
      {watching && storyRing && <StoryViewer rings={[storyRing]} start={{ ring: 0, story: firstUnseen(storyRing) }} onClose={() => { setWatching(false); router.refresh(); }} />}
      {(banner || isMe) && (
        <div className={`pbanner ${banner ? "" : "empty"}`}>
          {banner
            ? <BannerArt banner={banner} />
            : <button className="pbanner-add" onClick={() => setEditBanner(true)}><Icon name="image" size={20} /><span><b>Add a banner</b><small>Only you see this space until you do</small></span></button>}
          {isMe && banner && <button className="pbanner-edit" onClick={() => setEditBanner(true)} aria-label="Change banner"><Icon name="camera" size={18} /></button>}
        </div>
      )}
      <header className={`profile-head ${banner || isMe ? "on-banner" : ""}`}>
        {storyRing
          ? <button className={`avatar-story ${storyRing.seen && !isMe ? "seen" : ""}`} aria-label={isMe ? "Watch your story" : `Watch ${profile.username}'s story`} onClick={() => setWatching(true)}><Avatar p={profile} size={88} /></button>
          : <Avatar p={profile} size={88} />}
        <div className="profile-main">
          <div className="profile-userrow">
            {isMe ? <AccountName username={profile.username} /> : <h1>{profile.username}</h1>}
            {isMe && <Link prefetch={false} href="/new" className="icon-btn" aria-label="New post, reel or story"><Icon name="plus" size={24} /></Link>}
            {isMe && <Link prefetch={false} href="/settings" className="icon-btn" aria-label="Settings"><Icon name="gear" size={22} /></Link>}
            {!isMe && !guest && <button className="icon-btn" aria-label="More" onClick={() => setMenu("menu")}><Icon name="dots" size={22} /></button>}
          </div>
          <div className="profile-stats">
            <span><b>{stats.posts}</b> {stats.posts === 1 ? "post" : "posts"}</span>
            <button onClick={() => openList("followers")}><b>{followers}</b> {followers === 1 ? "follower" : "followers"}</button>
            <button onClick={() => openList("following")}><b>{stats.following}</b> following</button>
          </div>
        </div>
      </header>
      <div className="profile-bio">
        <b>{profile.name}</b>{profile.pronouns && <span className="muted small"> {profile.pronouns}</span>}
        {profile.accountType !== "person" && <div className="muted small">{profile.category ? `${profile.category} · ` : ""}{profile.accountType === "business" ? "Business" : "Creator"}</div>}
        {officialFor.length > 0 && (
          <div className="official-for small"><Icon name="check" size={14} /> Official account for {officialFor.slice(0, 3).map((o, i) => <span key={o.id}>{i > 0 && ", "}<Link prefetch={false} href={`/activity/${o.id}`}>{o.title}</Link></span>)}{officialFor.length > 3 && ` and ${officialFor.length - 3} more`}</div>
        )}
        {profile.isDemo && <div className="muted small">Demo account (fictional)</div>}
        {profile.bio && <p>{profile.bio}</p>}
        {profile.website && <a href={profile.website} target="_blank" rel="noopener noreferrer nofollow" className="link">{profile.website.replace(/^https:\/\//, "")}</a>}
      </div>
      {links.length > 0 && (
        <div className="bio-links">
          {links.map((l, i) => (
            <a key={i} href={`/l/${profile.username}/${i}`} target="_blank" rel="noopener noreferrer nofollow sponsored" className="bio-link">{l.label}</a>
          ))}
          {disclosure.map((d) => <p key={d} className="muted small" style={{ margin: 0 }}>{d}</p>)}
        </div>
      )}
      {spots.length > 0 && tab === "posts" && (
        <div className="bio-spots">
          <span className="muted small">Spots</span>
          <div className="row" style={{ flexWrap: "nowrap", overflowX: "auto", gap: 6 }}>
            {spots.map((s) => <Link prefetch={false} key={s.id} href={`/activity/${s.id}`} className="chip">{s.title}</Link>)}
          </div>
        </div>
      )}
      {plans.length > 0 && (
        <div className="profile-plans">
          <span className="muted small">Going out</span>
          {plans.map((p) => <Link prefetch={false} key={p.href + p.when} href={p.href} className="quick-chip">{p.title} · {p.when}</Link>)}
        </div>
      )}
      <div className="profile-buttons">
        {isMe ? (
          <>
            <Link prefetch={false} href="/settings#profile" className="btn sm">Edit profile</Link>
            <button className="btn sm" onClick={share}>Share profile</button>
            <Link prefetch={false} href="/board" className="btn sm">Life Board</Link>
            <Link prefetch={false} href="/people" className="btn sm find-btn" aria-label="Find friends" title="Find friends"><Icon name="adduser" size={18} /></Link>
          </>
        ) : (
          guest ? (
            <>
              <Link prefetch={false} href={`/signup?next=${encodeURIComponent(`/u/${profile.username}`)}`} className="btn sm primary">Follow</Link>
              <button className="btn sm" onClick={share}>Share profile</button>
            </>
          ) : blocked ? (
            <button className="btn sm" onClick={toggleBlock}>Unblock</button>
          ) : (
            <>
              <button className={`btn sm ${following ? "" : "primary"}`} onClick={toggleFollow}>{following ? (followsMe ? "Friends" : "Following") : followsMe ? "Follow back" : "Follow"}</button>
              <Link prefetch={false} href={`/messages/${profile.username}`} className="btn sm">Message</Link>
              <button className="btn sm" onClick={share}>Share profile</button>
            </>
          )
        )}
      </div>

      <Highlights initial={highlights} isMe={isMe} admin={admin} uploads={uploads} onMessage={flash} />
      {guides.length > 0 && tab === "posts" && <CreatorGuideCards guides={guides} />}

      {nextUp && !section && tab === "posts" && <NextUp item={nextUp} owner={profile} />}

      {sections.length > 0 ? (
        <nav className="profile-tabs words" aria-label="On this page">
          <Link prefetch={false} href={`/u/${profile.username}`} className={!section && tab === "posts" ? "on" : ""} replace scroll={false}>Posts</Link>
          {sections.map((s) => <Link prefetch={false} key={s.id} href={`/u/${profile.username}?section=${s.id}`} className={section?.id === s.id ? "on" : ""} replace scroll={false}>{s.title}</Link>)}
          {tabs.slice(1).map((t) => <Link prefetch={false} key={t.id} href={`/u/${profile.username}?tab=${t.id}`} className={!section && tab === t.id ? "on" : ""} replace scroll={false}>{t.label}</Link>)}
        </nav>
      ) : <nav className="profile-tabs">
        {tabs.map((t) => (
          <Link prefetch={false} key={t.id} href={t.id === "posts" ? `/u/${profile.username}` : `/u/${profile.username}?tab=${t.id}`} className={tab === t.id ? "on" : ""} aria-label={t.label} replace>
            <Icon name={t.icon} size={22} /><span>{t.label}</span>
          </Link>
        ))}
      </nav>}
      {isMe && profile.accountType === "business" && (section || tab === "posts") && (
        <div className="psec-add">
          {sections.length === 0 && <span className="muted small">Give your page its own schedule, events, products or featured items.</span>}
          <button className="btn sm" onClick={() => setAdding(true)}><Icon name="plus" size={14} /> Add a section</button>
        </div>
      )}
      {isMe && !section && tab === "posts" && posts.length > 0 && !arranging && !draft && (
        <div className="grid-tools">
          {posts.length > 1 && <button className="linkish" onClick={() => setArranging(true)}>Arrange posts</button>}
          <button className="linkish" onClick={() => setDraft(design ?? plainDesign())}>Design your profile</button>
        </div>
      )}
      {tab === "archive" && <p className="muted small center" style={{ margin: "10px 0" }}>Only you can see archived posts. <Link prefetch={false} href="/stories/archive" className="linkish">See your past stories</Link></p>}

      {section ? (
        <div className={panel}><SectionView key={section.id} section={section} owner={profile} isMe={isMe} guest={!!guest} uploads={uploads} first={sections[0].id === section.id} last={sections[sections.length - 1].id === section.id} onMessage={flash} /></div>
      ) : tab === "board" && (otherBoards.length > 0 && (!board || otherBoards.some((b) => b.id === openBoard))) ? (
        <>
          {(board || otherBoards.length > 1) && <BoardTabs base={`/u/${profile.username}`} board={!!board} others={otherBoards} open={openBoard ?? otherBoards[0].id} />}
          {isMe && <MyBoards boards={myBoards} main={boardVisibility ?? "private"} username={profile.username} />}
          {isMe && <p className="muted small center" style={{ margin: "10px 0" }}>{(otherBoards.find((b) => b.id === openBoard) ?? otherBoards[0]).visibility === "public" ? "Everyone on Lively can see this board." : "Your friends can see this board."} <Link prefetch={false} href={`/board?b=${(otherBoards.find((b) => b.id === openBoard) ?? otherBoards[0]).id}&who=1`} className="linkish">Change who sees it</Link></p>}
          {hiddenPhotos((otherBoards.find((b) => b.id === openBoard) ?? otherBoards[0]).id)}
          <SharedBoardView board={otherBoards.find((b) => b.id === openBoard) ?? otherBoards[0]} mayReport={!isMe && !guest} />
        </>
      ) : tab === "board" && board ? (
        <>
          {otherBoards.length > 0 && <BoardTabs base={`/u/${profile.username}`} board others={otherBoards} open={null} />}
          {isMe && <MyBoards boards={myBoards} main={boardVisibility ?? "private"} username={profile.username} />}
          {isMe && (
            <p className="muted small center" style={{ margin: "10px 0" }}>
              {boardVisibility === "public" ? "Everyone on Lively can see this." : boardVisibility === "friends" ? "Your friends can see this." : "Only you can see this for now."}{" "}
              <Link prefetch={false} href="/board?who=1" className="linkish">{boardVisibility === "private" ? "Share it" : "Change who sees it"}</Link>
            </p>
          )}
          {isMe && !designed && board.length > 0 && (
            <div className="shared-nudge">
              <p><b>People see a simple grid, not your Life Board.</b> You can show it the way you designed it instead.</p>
              <Link prefetch={false} href="/board?who=look" className="btn primary sm">Show my real board</Link>
            </div>
          )}
          {designed && boardVisibility !== "private" && hiddenPhotos(null)}
          {designed ? <SharedBoardView board={designed} mayReport={!isMe && !guest} /> : board.length === 0 ? (
            <p className="muted center" style={{ padding: "40px 16px" }}>Nothing on this board yet.</p>
          ) : (
            <div className="shared-collage">
              {board.map((b) => {
                const inside = (
                  <>
                    {b.cover ? (b.cover.kind === "video" ? <VideoStill s={{ kind: "video", url: b.cover.url, poster: b.cover.still }} /> : <img src={b.cover.url} alt="" loading="lazy" />) : b.activity ? <Img media={b.activity.media} alt={b.title} /> : <div className="fallback tile-text"><span>{b.title}</span></div>}
                    <span className="shared-cap">{(b.activity || b.cover) && <b>{shortName(b.title)}</b>}<span>{STATE[b.state]}</span></span>
                  </>
                );
                // Something they wrote themselves has no page of its own to open.
                return b.activity ? <Link prefetch={false} key={b.id} href={`/activity/${b.activity.id}`} className={`shared-tile ${b.activity || b.cover ? "" : "words"}`}>{inside}</Link> : <div key={b.id} className={`shared-tile ${b.activity || b.cover ? "" : "words"}`}>{inside}</div>;
              })}
            </div>
          )}
        </>
      ) : posts.length === 0 ? (
        <div className="center" style={{ padding: "48px 16px" }}>
          <div className="empty-ring"><Icon name={tab === "archive" ? "archive" : "camera"} size={34} /></div>
          <h2>{tab === "archive" ? "Nothing archived" : tab === "tagged" ? "No tagged posts yet" : isMe ? "Share your first post" : "No posts yet"}</h2>
          {isMe && tab !== "archive" && tab !== "tagged" && <Link prefetch={false} href="/new" className="btn primary">New post</Link>}
        </div>
      ) : arranging && tab === "posts" ? (
        <ArrangeGrid posts={posts} onClose={() => setArranging(false)} onSaved={(m) => { setArranging(false); flash(m); router.refresh(); }} />
      ) : draft && tab === "posts" ? (
        <DesignBar draft={draft} setDraft={setDraft} posts={posts} onClose={() => setDraft(null)} onSaved={(d) => { setDesign(d); setDraft(null); flash("Profile saved"); router.refresh(); }} />
      ) : design && tab === "posts" ? (
        <DesignedPosts design={design} posts={posts} />
      ) : (
        <div className="grid3">
          {posts.map((p) => (
            <Link prefetch={false} key={p.id} href={`/p/${p.id}`} className="tile" aria-label={p.caption.slice(0, 60) || "Post"}>
              <PostThumb p={p} />
              {p.pinned && <span className="tile-pin" title="Pinned"><Icon name="tack" size={18} /></span>}
              {p.mediaKind === "video" && <span className="tile-badge"><Icon name="reels" size={18} /></span>}
              {(p.slides?.length ?? 0) > 1 && <span className="tile-badge"><Icon name="stack" size={18} /></span>}
              {p.status === "hidden" && <span className="tile-hidden">Hidden</span>}
            </Link>
          ))}
        </div>
      )}

      {list && (
        <div className="modal-back" onClick={() => setList(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2>{list.title}</h2><button className="icon-btn" onClick={() => setList(null)} aria-label="Close"><Icon name="x" size={18} /></button></div>
            {!list.people && <p className="muted">Loading…</p>}
            {list.people?.length === 0 && <p className="muted">Nobody yet.</p>}
            {list.people?.map((x) => <AccountRow key={x.id} p={x} />)}
          </div>
        </div>
      )}
      {menu && (
        <div className="modal-back" onClick={() => { setMenu(null); setConfirmBlock(false); }}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            {menu === "menu" ? (
              <div className="sheet-list">
                {confirmBlock ? (
                  <>
                    <p className="muted small center" style={{ margin: "4px 12px 8px" }}>Block {profile.username}? You'll stop following each other, and neither of you will see the other's profile, posts, plans or board.</p>
                    <button className="bad" onClick={toggleBlock}>Block</button>
                  </>
                ) : (
                  <button className="bad" onClick={toggleBlock}>{blocked ? "Unblock" : "Block"}</button>
                )}
                <button className="bad" onClick={() => setMenu("report")}>Report</button>
                {admin && banner && <button className="bad" onClick={() => takeDown("banner")}>Take down banner</button>}
                {admin && profile.avatarUrl && <button className="bad" onClick={() => takeDown("avatar")}>Take down profile photo</button>}
                {admin && design && <button className="bad" onClick={() => takeDown("design")}>Reset profile layout</button>}
                <button onClick={share}>Share profile</button>
                <button onClick={() => { setMenu(null); setConfirmBlock(false); }}>Cancel</button>
              </div>
            ) : (
              <div className="stack">
                <h2>Report {profile.username}</h2>
                <div className="stack" style={{ gap: 6 }}>
                  {Object.entries(REPORT_KINDS).filter(([k]) => k !== "wrong").map(([k, label]) => (
                    <label key={k} className="row" style={{ gap: 8, fontWeight: 500 }}>
                      <input type="radio" name="rk" checked={reportKind === k} onChange={() => setReportKind(k)} style={{ width: "auto" }} /> {label}
                    </label>
                  ))}
                </div>
                <textarea placeholder="Anything else we should know? (optional)" value={reportText} onChange={(e) => setReportText(e.target.value)} rows={3} />
                <div className="row">
                  <button className="btn danger" onClick={sendReport}>Send report</button>
                  <button className="btn" onClick={() => setMenu(null)}>Cancel</button>
                </div>
                <p className="muted small" style={{ margin: 0 }}>They won't know who reported them. If you feel unsafe, you can also block them.</p>
              </div>
            )}
          </div>
        </div>
      )}
      {adding && <AddSection username={profile.username} onClose={() => setAdding(false)} />}
      {editBanner && <BannerEditor banner={banner} uploads={uploads} onClose={() => setEditBanner(false)} onSaved={(p) => { setBanner(p.banner); setEditBanner(false); flash(p.banner ? "Banner saved" : "Banner removed"); router.refresh(); }} />}
      {sending && <SendTo share={{ kind: "profile", id: profile.username }} link={`/u/${profile.username}`} text={`@${profile.username} on Lively`} onClose={() => setSending(false)} onDone={flash} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

export function AccountRow({ p, extra }: { p: Profile; extra?: React.ReactNode }) {
  return (
    <Link prefetch={false} href={`/u/${p.username}`} className="list-row account-row">
      <Avatar p={p} size={44} />
      <div style={{ minWidth: 0 }}>
        <b>{p.username}</b>
        <div className="muted small ellipsis">{p.name}{p.accountType === "business" ? " · Business" : p.accountType === "creator" ? " · Creator" : ""}{extra}</div>
      </div>
    </Link>
  );
}

/** Pick which of someone's boards to look at. */
type MyBoard = { id: string; name: string; visibility: "private" | "friends" | "public" };
/** Which of your boards show on your profile, and who sees each one. */
function MyBoards({ boards, main, username }: { boards: MyBoard[]; main: MyBoard["visibility"]; username: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <p className="center" style={{ margin: "10px 0 0" }}><button className="bswitch-chip" onClick={() => setOpen(true)}><Icon name="board" size={16} /> Choose boards to show</button></p>
      {open && (
        <div className="modal-back" onClick={() => setOpen(false)}>
          <div className="modal stack" role="dialog" aria-modal="true" aria-label="Boards on your profile" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2 style={{ margin: 0 }}>Boards on your profile</h2><button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close"><Icon name="x" size={18} /></button></div>
            <p className="muted small" style={{ margin: 0 }}>Show as many as you like. A board shows here once friends or everyone can see it. Tap one to change that.</p>
            <BoardAccessList boards={[{ id: null, name: "Life Board", visibility: main }, ...boards]} username={username} />
            <Link prefetch={false} className="btn block" href="/board">Go to my boards</Link>
          </div>
        </div>
      )}
    </>
  );
}
function BoardTabs({ base, board, others, open }: { base: string; board: boolean; others: SharedBoard[]; open: string | null }) {
  return (
    <nav className="bswitch center-row" aria-label="Boards">
      {board && <Link prefetch={false} href={`${base}?tab=board`} className={`bswitch-chip ${!open ? "on" : ""}`}>Life Board</Link>}
      {others.map((b) => <Link prefetch={false} key={b.id} href={`${base}?tab=board&board=${b.id}`} className={`bswitch-chip ${open === b.id ? "on" : ""}`}>{b.name}</Link>)}
    </nav>
  );
}
