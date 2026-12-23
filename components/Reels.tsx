"use client";
import "./reels.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { call } from "@/lib/client";
import { announceSaved, chooseBoards, useSaveChanged } from "@/components/SaveSheet";
import type { BoardItem, PostView } from "@/lib/types";
import type { ReelItem } from "@/lib/reels";
import { filterLabels, filtersToString, forTab, NO_FILTERS, REELS_COOKIE, type ReelFilters, type ReelsTab } from "@/lib/reelFilters";
import Avatar from "./Avatar";
import Comments from "./Comments";
import PlanIt from "./board/PlanIt";
import { OfficialPlayer } from "./home/MediaCard";
import Icon from "./Icon";
import { say } from "./live";
import Img from "./Img";
import PostMedia, { SlideMedia, TrimmedVideo } from "./PostMedia";
import PostMenu from "./PostMenu";
import PullRefresh from "./PullRefresh";
import ReelFilterSheet from "./ReelFilterSheet";
import { sendEvent } from "./track";
import { fillsScreen, pictureOf, slidesOf } from "@/lib/postMedia";
import MoreSheet from "./more/MoreSheet";
import EditMore from "./more/EditMore";
import SendTo from "./messages/SendTo";

type FriendItem = Extract<ReelItem, { kind: "going" | "board" }>;
type LivelyItem = Extract<ReelItem, { kind: "lively" }>;
type OfficialItem = Extract<ReelItem, { kind: "official" }>;
const isFriend = (it: ReelItem): it is FriendItem => it.kind === "going" || it.kind === "board";
/** What a screen reader calls each one. */
const nameOf = (it: ReelItem) => (it.kind === "post" ? `Post by ${it.post.author.username}` : it.kind === "lively" ? `${it.label}: ${it.idea.title}` : it.kind === "official" ? `${it.video.title}: ${it.video.what}` : `${it.user.username} ${it.line}: ${it.idea.title}`);
const TAB_HREF: Record<ReelsTab, string> = { reels: "/reels", friends: "/reels?tab=friends" };

/** Full-screen vertical feed: swipe/scroll one card at a time; videos autoplay muted. After the posts come things to do in the city, until those run out. */
export default function Reels({ items: first, tab, filters, city, friends, boardCount, meId, skill, more = false }: {
  items: ReelItem[]; tab: ReelsTab; filters: ReelFilters; city: string; friends: number; boardCount: number; meId: string; /** Watching one skill's videos. */ skill?: { id: string; name: string }; /** More can be asked for near the end. */ more?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(first);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  // Phones in low power mode refuse to start a video by themselves.
  const [blocked, setBlocked] = useState(false);
  const [toast, setToast] = useState("");
  const [sending, setSending] = useState<PostView | null>(null);
  const [menu, setMenu] = useState<PostView | null>(null);
  const [opened, setOpened] = useState<PostView | null>(null); // "See more"
  const [editing, setEditing] = useState<PostView | null>(null);
  const [talk, setTalk] = useState<PostView | null>(null);
  const [planning, setPlanning] = useState<ReelItem | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [loading, startLoading] = useTransition();
  const on = skill ? [] : filterLabels(filters, tab, city);
  const root = useRef<HTMLDivElement>(null);
  // The next few things to do, asked for a few cards before the end so nobody waits.
  const [done, setDone] = useState(!more);
  const [failed, setFailed] = useState(false);
  const asking = useRef(false);
  const load = async () => {
    if (asking.current) return;
    asking.current = true;
    setFailed(false);
    try {
      const seen = items.flatMap((x) => (x.kind === "official" ? [x.key, x.covers] : [x.key]));
      const next = await call<{ items: ReelItem[]; done: boolean }>("/api/reels/more", { seen });
      setItems((xs) => { const have = new Set(xs.map((x) => x.key)); return [...xs, ...next.items.filter((x) => !have.has(x.key))]; });
      setDone(next.done);
    } catch { setFailed(true); }
    asking.current = false;
  };
  useEffect(() => { if (!done && !failed && active >= items.length - 4) load(); }, [active, items.length, done, failed]);
  // Official videos only start by themselves for people who haven't asked for less motion or less data.
  const [auto, setAuto] = useState(false);
  useEffect(() => { setAuto(!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData && !matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  const seenFeatured = useRef(new Set<string>());
  // Featured (paid) reels: count one impression per visit, for the business's totals.
  useEffect(() => {
    const f = postOf(items[active])?.featured;
    if (f && !seenFeatured.current.has(f.placementId)) {
      seenFeatured.current.add(f.placementId);
      sendEvent({ type: "featured_impression", placementId: f.placementId, surface: "reels" });
    }
  }, [active, items]);
  const featuredClick = (p: PostView) => p.featured && sendEvent({ type: "featured_click", placementId: p.featured.placementId, surface: "reels" });

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.i))),
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll("[data-i]").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [items.length]);

  useEffect(() => {
    root.current?.querySelectorAll("video").forEach((v) => {
      const i = Number(v.closest<HTMLElement>("[data-i]")?.dataset.i);
      if (i === active) v.play().then(() => setBlocked(false), (e: Error) => e.name === "NotAllowedError" && setBlocked(true));
      else v.pause();
    });
  }, [active, items.length]);

  // Count a view once a post has been on screen for 2 seconds (totals only, for the creator).
  const viewed = useRef(new Set<string>());
  // Ideas count as seen the way they do on Home, so they step back next time.
  useEffect(() => {
    const it = items[active];
    if (it?.kind !== "lively" || !it.idea.plan || viewed.current.has(it.key)) return;
    const t = setTimeout(() => { viewed.current.add(it.key); sendEvent({ type: "impression", activityId: it.idea.id }); }, 1000);
    return () => clearTimeout(t);
  }, [active, items]);
  useEffect(() => {
    const p = postOf(items[active]);
    if (!p || p.author.id === meId || viewed.current.has(p.id)) return;
    const t = setTimeout(() => {
      viewed.current.add(p.id);
      fetch(`/api/posts/${p.id}/view`, { method: "POST" }).catch(() => {});
    }, 2000);
    return () => clearTimeout(t);
  }, [active, items, meId]);

  useEffect(() => {
    // Arrow keys on desktop.
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea, .modal")) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const next = Math.max(0, Math.min(items.length, active + (e.key === "ArrowDown" ? 1 : -1)));
      root.current?.querySelector(`[data-i="${next}"]`)?.scrollIntoView({ behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, items.length]);

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), m.startsWith("Copy this link") ? 8000 : 1800);
  };
  const openMore = (p: PostView) => { featuredClick(p); setOpened(p); };
  const patchPost = (id: string, p: Partial<PostView>) => setItems((xs) => xs.map((x) => (x.kind === "post" && x.key === id ? { ...x, post: { ...x.post, ...p } } : x)));
  /** Every post by the same person changes together. */
  const setFollowing = (authorId: string, following: boolean) => setItems((xs) => xs.map((x) => (x.kind === "post" && x.post.author.id === authorId ? { ...x, following } : x)));
  const change = (key: string, p: Partial<ReelItem>) => setItems((xs) => xs.map((x) => (x.key === key ? ({ ...x, ...p } as ReelItem) : x)));

  async function like(p: PostView, value = !p.liked) {
    patchPost(p.id, { liked: value, likes: p.likes + (value === p.liked ? 0 : value ? 1 : -1) });
    try {
      const r = await call<{ liked: boolean; likes: number }>(`/api/posts/${p.id}/like`, { like: value });
      patchPost(p.id, r);
    } catch (e) {
      flash((e as Error).message);
    }
  }
  const targetOf = (it: ReelItem) => (it.kind === "post" ? { postId: it.key } : { activityId: it.idea?.id });
  useSaveChanged((t, saved) => setItems((xs) => xs.map((x) => (t.postId ? x.key === t.postId : x.kind !== "post" && x.idea?.id === t.activityId) ? { ...x, saved } : x)));
  const putOnBoard = (it: ReelItem) =>
    it.kind === "post" ? call<BoardItem>(`/api/posts/${it.key}/save`) : call<BoardItem>("/api/board", { activityId: it.idea?.id, state: "curious" });
  async function save(it: ReelItem) {
    if (it.saved) return chooseBoards(targetOf(it));
    change(it.key, { saved: true });
    try {
      await putOnBoard(it);
      announceSaved(targetOf(it));
    } catch (e) {
      change(it.key, { saved: false });
      flash((e as Error).message);
    }
  }
  /** Picking a day puts it on your board as a plan, with a countdown. */
  async function plan(it: ReelItem, date: string) {
    const item = await putOnBoard(it);
    await call(`/api/board/${item.id}`, { planDate: date, state: "planning" }, "PATCH");
    change(it.key, { saved: true });
  }
  async function imIn(it: FriendItem) {
    if (!it.react) return;
    const { id, mine } = it.react;
    const next = mine === "in" ? undefined : "in";
    change(it.key, { react: { id, mine: next } });
    try {
      await call("/api/reactions", { kind: it.kind, id, reaction: next ?? null });
      if (next) flash(`${it.user.username} will see you're in`);
    } catch (e) {
      change(it.key, { react: { id, mine } });
      flash((e as Error).message);
    }
  }
  function apply(f: ReelFilters) {
    if (filtersToString(f) === filtersToString(filters)) return setChoosing(false);
    document.cookie = `${REELS_COOKIE}=${encodeURIComponent(filtersToString(f))}; path=/; max-age=31536000; samesite=lax`;
    startLoading(() => {
      router.replace(TAB_HREF[tab]);
      router.refresh();
    });
  }
  // Clearing here leaves the choices that only matter on the other tab.
  const clear = () => {
    const here = forTab(filters, tab);
    apply({ ...NO_FILTERS, kinds: here.kinds.length ? [] : filters.kinds, following: here.following ? false : filters.following });
  };
  return (
    <>
      <h1 className="sr-only">{tab === "friends" ? "Friends" : "Reels"}</h1>
      <div className="reels-bar">
        <div className="reels-bar-row">
          <Link href="/new" className="reel-icon" aria-label="New post"><Icon name="camera" size={26} /></Link>
          <nav className="reels-tabs" aria-label="Feed">
            {(["reels", "friends"] as const).map((t) => (
              <Link key={t} href={TAB_HREF[t]} replace className={tab === t ? "on" : ""} aria-current={tab === t ? "page" : undefined}>{t === "reels" ? "Reels" : "Friends"}</Link>
            ))}
          </nav>
          <button className="reel-icon" onClick={() => setChoosing(true)} aria-label={on.length ? `Filter your feed, ${on.length} on` : "Filter your feed"}>
            <Icon name="filter" size={26} />{on.length > 0 && <span className="reels-count">{on.length}</span>}
          </button>
        </div>
        {skill && (
          <div className="reels-on">
            <Link href={`/skills/${skill.id}`} className="ellipsis">{skill.name} videos</Link>
            <Link href="/reels" replace aria-label="Back to all Reels"><Icon name="x" size={14} /></Link>
          </div>
        )}
        {on.length > 0 && (
          <div className="reels-on">
            <button className="ellipsis" onClick={() => setChoosing(true)}>{on.join(" · ")}</button>
            <button onClick={clear} disabled={loading} aria-label="Clear filters"><Icon name="x" size={14} /></button>
          </div>
        )}
      </div>
      {!skill && <PullRefresh scroller={root} href={TAB_HREF[tab]} />}
      <div className="reels" ref={root}>
        {items.map((it, i) => (
          <section className="reel" data-i={i} key={it.key} aria-label={nameOf(it)}>
            <div className={`reel-frame ${it.kind === "post" ? "" : "is-pick"}`}>
              {it.kind === "post" ? (
                <Media p={it.post} active={i === active} next={i === active + 1} near={Math.abs(i - active) <= 2} muted={muted} blocked={blocked} onPlay={() => setBlocked(false)} onTap={() => setMuted((m) => !m)} onDoubleTap={() => !it.post.liked && like(it.post, true)} />
              ) : it.kind === "official" ? <OfficialReel it={it} active={i === active} auto={auto} near={Math.abs(i - active) <= 2} /> : <PickMedia it={it} near={Math.abs(i - active) <= 2} />}
              {it.kind === "post" && it.post.mediaKind === "video" && (
                <button className="reel-mute" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Unmute" : "Mute"}><Icon name={muted ? "muted" : "sound"} size={18} /></button>
              )}
              <div className="reel-rail">
                {it.kind === "post" && it.post.more && (
                  <button className="rail-more" onClick={() => openMore(it.post)} aria-label={`See more: ${it.post.more}`}><span className="more-dot"><Icon name="note" size={22} /></span><span>See more</span></button>
                )}
                {it.kind === "post" ? (
                  <>
                    <button onClick={() => like(it.post)} aria-label={it.post.liked ? "Unlike" : "Like"} className={it.post.liked ? "liked" : ""}>
                      <Icon name={it.post.liked ? "heart" : "heartline"} size={30} /><span>{it.post.likes || ""}</span>
                    </button>
                    <button onClick={() => setTalk(it.post)} aria-label="Comments"><Icon name="chat" size={28} /><span>Comment</span></button>
                  </>
                ) : isFriend(it) && it.react && (
                  <button onClick={() => imIn(it)} aria-pressed={it.react.mine === "in"} className={it.react.mine === "in" ? "kept" : ""}><Icon name="people" size={30} /><span>I&apos;m in</span></button>
                )}
                {(it.kind === "post" || it.idea?.plan) && (
                  <button onClick={() => save(it)} aria-label={it.saved ? "Saved. Choose boards" : "Save to Life Board"} className={it.saved ? "kept" : ""}>
                    <Icon name={it.saved ? "bookmarked" : "bookmark"} size={28} /><span>{it.saved ? "Saved" : "Save"}</span>
                  </button>
                )}
                {it.kind === "post" && (
                  <>
                    <button onClick={() => setSending(it.post)} aria-label="Share"><Icon name="share" size={28} /><span>Share</span></button>
                    <button onClick={() => setMenu(it.post)} aria-label="More"><Icon name="dots" size={26} /></button>
                  </>
                )}
              </div>
              <div className="reel-info">
                {it.kind === "post" ? (
                  <>
                    <div className="row" style={{ flexWrap: "nowrap" }}>
                      <Link prefetch={false} href={`/u/${it.post.author.username}`} className="row" style={{ flexWrap: "nowrap", gap: 10 }} onClick={() => featuredClick(it.post)}>
                        <Avatar p={it.post.author} size={34} ring />
                        <b>{it.post.author.username}</b>
                      </Link>
                      {tab === "reels" && it.post.author.id !== meId && <FollowChip username={it.post.author.username} following={it.following} onChange={(v) => setFollowing(it.post.author.id, v)} />}
                    </div>
                    {it.post.featured ? <span className="paid-tag">{it.post.featured.label}</span> : it.post.sponsored && <span className="paid-tag">Paid partnership</span>}
                    <Caption text={it.post.caption} />
                    {it.post.more && <button className="reel-more" onClick={() => openMore(it.post)}><Icon name="note" size={15} /><span className="ellipsis">{it.post.more}</span></button>}
                    {it.skills.length > 0 && <div className="reel-skills">{it.skills.map((s) => <Link key={s.id} prefetch={false} href={`/skills/${s.id}`}>{s.name}</Link>)}</div>}
                  </>
                ) : isFriend(it) && (
                  <div className="row" style={{ flexWrap: "nowrap", gap: 10 }}>
                    <Link prefetch={false} href={`/u/${it.user.username}`} aria-label={`${it.user.username}'s profile`}><Avatar p={it.user} size={34} ring /></Link>
                    <span className="pick-who">
                      <Link prefetch={false} href={`/u/${it.user.username}`}><b>{it.user.username}</b></Link>
                      {it.also.length === 0 ? ` ${it.line}` : ` and ${it.also.length === 1 ? it.also[0] : `${it.also.length} other friends`} ${it.kind === "going" ? "are going" : "picked this too"}`}
                    </span>
                  </div>
                )}
                {it.kind === "official" && (
                  <>
                    <p className="ro-from">{it.video.what} from <a href={`https://www.youtube.com/watch?v=${it.video.yt}`} target="_blank" rel="noopener">{it.video.by} on YouTube</a></p>
                    <div className="reel-do">
                      <Link prefetch={false} href={it.video.href}><b className="ellipsis">{it.video.title}</b><span className="ellipsis">{it.video.facts}</span></Link>
                      <Link prefetch={false} href={it.video.href} className="go">{it.video.go}</Link>
                    </div>
                  </>
                )}
                {it.idea && (
                  <div className="reel-do">
                    <Link href={it.idea.href} onClick={() => it.kind === "post" && featuredClick(it.post)}>
                      {/* A friend's pick already has its name on the card. */}
                      <b className="ellipsis">{it.kind === "post" ? it.idea.title : [it.idea.cost, it.idea.time].filter(Boolean).join(" · ") || "See details"}</b>
                      <span className="ellipsis">{(it.kind === "post" ? [it.idea.cost, it.idea.time, it.idea.where].filter(Boolean).join(" · ") : it.idea.where) || "See details"}</span>
                    </Link>
                    {it.idea.plan
                      ? <button onClick={() => setPlanning(it)} aria-label={`Plan it: ${it.idea.title}`}>Plan it</button>
                      : <Link href={it.idea.href} className="go">See event</Link>}
                  </div>
                )}
              </div>
            </div>
          </section>
        ))}
        <section className="reel" data-i={items.length} aria-label="End of the feed">
          {!done ? (
            <div className="reel-frame reel-end"><div>{failed ? <><h2>More didn&apos;t load</h2><p>Check your connection.</p><button className="btn end-go" onClick={load}>Try again</button></> : <span className="ro-wait" role="status" aria-label="Loading more" />}</div></div>
          ) : <div className="reel-frame reel-end"><EndCard skill={skill} tab={tab} empty={items.length === 0} thin={items.length < 8} filtered={on.length > 0} friends={friends} onClear={clear} onFilter={() => setChoosing(true)} /></div>}
        </section>
      </div>
      {choosing && <ReelFilterSheet value={filters} tab={tab} city={city} boardCount={boardCount} busy={loading} onApply={apply} onClose={() => setChoosing(false)} />}
      {planning?.idea && (
        <PlanIt
          item={{ title: planning.idea.title, activityId: planning.idea.id }}
          backLabel={tab === "friends" ? "Back to Friends" : "Back to Reels"}
          onPlanned={(date) => plan(planning, date)}
          onClose={() => setPlanning(null)}
        />
      )}
      {talk && (
        <div className="modal-back" onClick={() => setTalk(null)}>
          <div className="modal comments-sheet" role="dialog" aria-label="Comments" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2>Comments</h2><button className="icon-btn" aria-label="Close" onClick={() => setTalk(null)}><Icon name="x" size={18} /></button></div>
            <Comments key={talk.id} postId={talk.id} meId={meId} sheet />
          </div>
        </div>
      )}
      {sending && <SendTo share={{ kind: "post", id: sending.id }} link={`/p/${sending.id}`} text={`@${sending.author.username} on Lively`} onClose={() => setSending(null)} onDone={flash} />}
      {opened && <MoreSheet post={opened} mine={opened.author.id === meId} onClose={() => setOpened(null)} onEdit={() => { setEditing(opened); setOpened(null); }} />}
      {editing && <EditMore postId={editing.id} onClose={() => setEditing(null)} onSaved={(m, teaser) => { patchPost(editing.id, { more: teaser }); setEditing(null); flash(m); }} />}
      {menu && (
        <PostMenu
          onMore={() => { setEditing(menu); setMenu(null); }}
          post={menu}
          mine={menu.author.id === meId}
          onClose={() => setMenu(null)}
          onDone={(m, removed, patch) => {
            flash(m);
            if (patch?.pinned !== undefined) patchPost(menu.id, { pinned: patch.pinned });
            if (removed) setItems((xs) => xs.filter((x) => x.key !== menu.id));
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}

const postOf = (it: ReelItem | undefined) => (it?.kind === "post" ? it.post : undefined);

/** An official video, in YouTube's own player with nothing on top of it. The words go underneath. */
function OfficialReel({ it, active, auto, near }: { it: OfficialItem; active: boolean; auto: boolean; near: boolean }) {
  return <div className="ro"><div className={`ro-frame ${it.video.tall ? "tall" : ""}`}>{near && <OfficialPlayer v={it.video} active={active} auto={auto} />}</div></div>;
}

/** A friend's pick isn't a video, so it looks like what it is: a photo pinned to a board, or a night with a date on it. Lively's own suggestions look the same and say they're from Lively. */
function PickMedia({ it, near }: { it: FriendItem | LivelyItem; near: boolean }) {
  if (!near) return <div className="pick" />;
  const photo = isFriend(it) && it.media ? <Img media={it.media} large /> : it.image ? <img src={it.image} alt="" referrerPolicy="no-referrer" /> : <div className="fallback" />;
  return (
    <div className="pick">
      <Link href={it.idea.href} className={`pick-card ${it.kind === "lively" ? (it.idea.plan ? "board" : "going") : it.kind}`} aria-label={it.idea.title}>
        {(it.kind === "board" || (it.kind === "lively" && it.idea.plan)) && <span className="pick-pin" aria-hidden />}
        {it.when && <span className="pick-when">{it.when}</span>}
        <span className="pick-photo">{photo}</span>
        <span className="pick-title">{it.idea.title}</span>
        <span className="pick-from">{it.kind === "lively" ? `${it.label} · From Lively${it.credit ? ` · Photo: ${it.credit}` : ""}` : it.kind === "going" ? "Night out" : `From ${it.user.username}'s Life Board`}</span>
      </Link>
    </div>
  );
}

function EndCard({ skill, tab, empty, thin, filtered, friends, onClear, onFilter }: { skill?: { id: string; name: string }; tab: ReelsTab; empty: boolean; thin: boolean; filtered: boolean; friends: number; onClear: () => void; onFilter: () => void }) {
  if (skill) return (
    <div>
      <h2>{empty ? `No ${skill.name.toLowerCase()} videos yet` : "That's all of them so far"}</h2>
      <p>{empty ? "Be the first to share one." : "Now go try it. Filmed yours? Share it so the next person can learn from it."}</p>
      <Link className="btn end-go" href={`/skills/${skill.id}`}>Back to {skill.name}</Link>
      <Link className="btn end-alt" href={`/new?skill=${skill.id}`}>Share a video</Link>
    </div>
  );
  if (filtered && (tab === "reels" || friends > 0)) return (
    <div>
      <h2>{empty ? "Nothing matches yet" : "That's everything that matches"}</h2>
      <p>{empty ? "Try fewer filters. New posts come in as people get out and do things." : "Pick one and put a day on it, or change what you see."}</p>
      <button className="btn end-go" onClick={onClear}>Clear filters</button>
      <button className="btn end-alt" onClick={onFilter}>Change filters</button>
    </div>
  );
  if (tab === "friends" && friends === 0) return (
    <div>
      <h2>See what your friends are up to</h2>
      <p>Their posts, nights out and Life Board picks show up here. Friends are people you follow who follow you back.</p>
      <Link className="btn end-go" href="/people">Find friends</Link>
      <Link className="btn end-alt" href="/invite">Invite friends</Link>
    </div>
  );
  if (tab === "friends" && empty) return (
    <div>
      <h2>Quiet week</h2>
      <p>Nothing new from your friends. Start something: say where you&apos;re going, or share your Life Board so they see what you want to try.</p>
      <Link className="btn end-go" href="/friends">Make a plan</Link>
      <Link className="btn end-alt" href="/settings#sharing">Share my Life Board</Link>
    </div>
  );
  // Early days: every post here is from a real person, so there are only a few. An invitation, not an apology.
  if (tab === "reels" && (empty || thin)) return (
    <div>
      <h2>{empty ? "Be the first to post" : "You're early, so go first"}</h2>
      <p>Everything here comes from real people. Share a photo or video of something you tried and you&apos;ll be what others see next.</p>
      <Link className="btn end-go" href="/new">Post something</Link>
      <Link className="btn end-alt" href="/swipe">Swipe things to do</Link>
    </div>
  );
  return (
    <div>
      <h2>You&apos;re all caught up</h2>
      <p>Now the fun part. Pick one thing you saved and put a day on it.</p>
      <Link className="btn end-go" href="/board">Open my Life Board</Link>
      {tab === "reels" ? <Link className="btn end-alt" href={TAB_HREF.friends} replace>See what friends are doing</Link> : <Link className="btn end-alt" href={TAB_HREF.reels} replace>Back to Reels</Link>}
    </div>
  );
}

function Media({ p, active, next, near, muted, blocked, onPlay, onTap, onDoubleTap }: { p: PostView; active: boolean; next: boolean; near: boolean; muted: boolean; blocked: boolean; onPlay: () => void; onTap: () => void; onDoubleTap: () => void }) {
  const [burst, setBurst] = useState(0);
  const last = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const box = useRef<HTMLDivElement>(null);
  const fits = fillsScreen(p.aspect), glow = pictureOf(p);
  const tap = () => {
    if (blocked && active && p.mediaKind === "video") return void box.current?.querySelector("video")?.play().then(onPlay, () => {});
    const t = Date.now();
    if (t - last.current < 300) {
      clearTimeout(timer.current);
      onDoubleTap();
      setBurst((b) => b + 1);
    } else if (p.mediaKind === "video") timer.current = setTimeout(onTap, 300);
    last.current = t;
  };
  return (
    <div className={`reel-media ${fits ? "" : "whole"}`} ref={box} onClick={tap}>
      {!fits ? near && (
        // A wide, square or portrait post keeps the shape its owner chose, over a soft copy of itself.
        <>
          {glow && <img className="reel-glow" src={glow} alt="" aria-hidden />}
          <PostMedia post={p} video={{ muted, loop: true, playsInline: true, preload: active || next ? "auto" : "metadata" }} imgProps={{ loading: "eager" }} />
        </>
      ) : p.mediaKind === "video" ? (
        near ? <TrimmedVideo s={slidesOf(p)[0]} muted={muted} loop playsInline preload={active || next ? "auto" : "metadata"} /> : null
      ) : slidesOf(p).length > 1 ? (
        <PostMedia post={{ ...p, aspect: undefined }} fit="cover" imgProps={{ loading: near ? "eager" : "lazy" }} />
      ) : (
        <SlideMedia s={slidesOf(p)[0]} imgProps={{ className: active ? "kb" : "", loading: near ? "eager" : "lazy" }} />
      )}
      {blocked && active && p.mediaKind === "video" && <button className="reel-play" aria-label="Play video"><Icon name="play" size={34} /></button>}
      {burst > 0 && <span key={burst} className="burst"><Icon name="heart" size={96} /></span>}
    </div>
  );
}

function Caption({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <p className={`reel-caption ${open ? "open" : ""}`} onClick={() => setOpen((o) => !o)}>
      {text}
    </p>
  );
}

function FollowChip({ username, following, onChange }: { username: string; following: boolean; onChange: (following: boolean) => void }) {
  if (following) return <span className="follow-chip done">Following</span>;
  return (
    <button
      className="follow-chip"
      onClick={async () => {
        onChange(true);
        const r = await call<{ notice?: string }>(`/api/users/${username}/follow`, { follow: true }).catch(() => onChange(false));
        if (r?.notice) say(r.notice);
      }}
    >
      Follow
    </button>
  );
}
